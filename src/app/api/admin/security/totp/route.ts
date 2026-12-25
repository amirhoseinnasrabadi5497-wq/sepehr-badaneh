import { NextResponse, type NextRequest } from "next/server";
import {
  checkReauthRateLimit,
  recordReauthAttempt,
  requireAdmin,
  writeAuditLog,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  decryptSecret,
  encryptSecret,
  getClientIp,
  verifyPassword,
} from "@/lib/security";
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  renderTotpQrDataUrl,
  TOTP_PERIOD_SECONDS,
  TOTP_SKEW_WINDOW,
  verifyTotpCodeWithStep,
} from "@/lib/totp";
import { totpDisableSchema, totpVerifySchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

function parseRecoveryCount(raw: string | null | undefined): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === "string").length
      : 0;
  } catch {
    return 0;
  }
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ("error" in auth) return auth.error;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT totp_enabled, totp_pending_secret, recovery_codes_json
       FROM admin_users
       WHERE id = ?`
    )
    .get(auth.session.user.id) as
    | {
        totp_enabled: number;
        totp_pending_secret: string | null;
        recovery_codes_json: string;
      }
    | undefined;

  if (!row) {
    return NextResponse.json(
      { error: "حساب مدیریت یافت نشد" },
      { status: 404, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      totpEnabled: row.totp_enabled === 1,
      hasPendingSetup: Boolean(row.totp_pending_secret),
      remainingRecoveryCodesCount: parseRecoveryCount(row.recovery_codes_json),
      periodSeconds: TOTP_PERIOD_SECONDS,
      skewWindowSteps: TOTP_SKEW_WINDOW,
    },
    { headers: NO_STORE }
  );
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  let body: { action?: string; code?: string; currentPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "ورودی نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const db = getDb();
  const userId = auth.session.user.id;
  const username = auth.session.user.username;
  const ip = getClientIp(req);

  if (body.action === "setup") {
    const current = db
      .prepare(`SELECT totp_enabled FROM admin_users WHERE id = ?`)
      .get(userId) as { totp_enabled: number } | undefined;

    if (!current) {
      return NextResponse.json(
        { error: "حساب مدیریت یافت نشد" },
        { status: 404, headers: NO_STORE }
      );
    }
    if (current.totp_enabled === 1) {
      return NextResponse.json(
        {
          error:
            "ورود دو مرحله‌ای هم‌اکنون فعال است. برای جایگزینی، ابتدا با رمز عبور آن را غیرفعال کنید.",
        },
        { status: 409, headers: NO_STORE }
      );
    }

    const secret = generateTotpSecret();
    const enc = encryptSecret(secret);
    db.prepare(
      `UPDATE admin_users SET totp_pending_secret = ?, updated_at = ? WHERE id = ? AND totp_enabled = 0`
    ).run(enc, new Date().toISOString(), userId);

    const otpauthUri = buildOtpAuthUri(username, secret);
    const qrDataUrl = await renderTotpQrDataUrl(otpauthUri);

    writeAuditLog({
      actorUsername: username,
      action: "TOTP_SETUP_STARTED",
      targetType: "auth",
      targetId: String(userId),
      summary: "آغاز فرآیند راه‌اندازی ورود دو مرحله‌ای (TOTP)",
      ipAddress: ip,
    });

    return NextResponse.json(
      { secret, otpauthUri, qrDataUrl },
      { headers: NO_STORE }
    );
  }

  if (body.action === "cancel_setup") {
    db.prepare(
      `UPDATE admin_users SET totp_pending_secret = NULL, updated_at = ? WHERE id = ?`
    ).run(new Date().toISOString(), userId);

    return NextResponse.json({ cancelled: true }, { headers: NO_STORE });
  }

  if (body.action === "enable") {
    const parsed = totpVerifySchema.safeParse({ code: body.code });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "کد ۶ رقمی نامعتبر است" },
        { status: 400, headers: NO_STORE }
      );
    }

    const row = db
      .prepare(
        `SELECT totp_pending_secret, totp_enabled FROM admin_users WHERE id = ?`
      )
      .get(userId) as
      | { totp_pending_secret: string | null; totp_enabled: number }
      | undefined;

    if (!row || row.totp_enabled === 1) {
      return NextResponse.json(
        { error: "ورود دو مرحله‌ای هم‌اکنون فعال است" },
        { status: 409, headers: NO_STORE }
      );
    }

    if (!row.totp_pending_secret) {
      return NextResponse.json(
        { error: "ابتدا راه‌اندازی دو مرحله‌ای را شروع کنید" },
        { status: 400, headers: NO_STORE }
      );
    }

    let pendingSecret: string;
    try {
      pendingSecret = decryptSecret(row.totp_pending_secret);
    } catch {
      return NextResponse.json(
        { error: "خطا در خواندن کلید موقت راه‌اندازی. دوباره تلاش کنید." },
        { status: 500, headers: NO_STORE }
      );
    }

    const verifyRes = verifyTotpCodeWithStep(pendingSecret, parsed.data.code);
    if (!verifyRes.valid || verifyRes.step === null) {
      return NextResponse.json(
        { error: "کد وارد شده با کلید مطابقت ندارد یا منقضی است" },
        { status: 400, headers: NO_STORE }
      );
    }

    const recoveryCodes = generateRecoveryCodes(8);
    const hashedCodes = recoveryCodes.map(hashRecoveryCode);

    // Record the accepted enrollment step so the same code cannot immediately be replayed at login
    const updateRes = db
      .prepare(
        `UPDATE admin_users
         SET totp_secret = ?,
             totp_pending_secret = NULL,
             totp_enabled = 1,
             last_totp_step = ?,
             recovery_codes_json = ?,
             updated_at = ?
         WHERE id = ? AND totp_pending_secret = ? AND totp_enabled = 0`
      )
      .run(
        row.totp_pending_secret,
        verifyRes.step,
        JSON.stringify(hashedCodes),
        new Date().toISOString(),
        userId,
        row.totp_pending_secret
      );

    if (Number(updateRes.changes) !== 1) {
      return NextResponse.json(
        { error: "وضعیت حساب در حین فعال‌سازی تغییر کرد. صفحه را تازه‌سازی کنید." },
        { status: 409, headers: NO_STORE }
      );
    }

    writeAuditLog({
      actorUsername: username,
      action: "TOTP_ENABLE",
      targetType: "auth",
      targetId: String(userId),
      summary: "فعال‌سازی ورود دو مرحله‌ای (TOTP) و تولید ۸ کد بازیابی",
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        enabled: true,
        recoveryCodes,
        remainingRecoveryCodesCount: recoveryCodes.length,
      },
      { headers: NO_STORE }
    );
  }

  if (body.action === "regenerate_recovery_codes") {
    const rate = checkReauthRateLimit(ip, username);
    if (!rate.allowed) {
      const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `تلاش‌های ناموفق تأیید هویت بیش از حد مجاز بوده است. حدود ${minutes} دقیقه دیگر دوباره تلاش کنید.`,
        },
        {
          status: 429,
          headers: {
            ...NO_STORE,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const parsed = totpDisableSchema.safeParse({
      currentPassword: body.currentPassword,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "رمز عبور فعلی برای تولید مجدد کدهای بازیابی الزامی است" },
        { status: 400, headers: NO_STORE }
      );
    }

    const row = db
      .prepare(
        `SELECT password_hash, totp_enabled FROM admin_users WHERE id = ?`
      )
      .get(userId) as
      | { password_hash: string; totp_enabled: number }
      | undefined;

    if (!row || row.totp_enabled !== 1) {
      return NextResponse.json(
        { error: "ابتدا ورود دو مرحله‌ای را فعال کنید" },
        { status: 400, headers: NO_STORE }
      );
    }

    if (!verifyPassword(parsed.data.currentPassword, row.password_hash)) {
      recordReauthAttempt(ip, username, false);
      writeAuditLog({
        actorUsername: username,
        action: "RECOVERY_CODES_REGEN_FAILED",
        targetType: "auth",
        targetId: String(userId),
        summary: "رمز عبور نادرست در درخواست تولید مجدد کدهای بازیابی",
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "رمز عبور فعلی اشتباه است" },
        { status: 401, headers: NO_STORE }
      );
    }

    recordReauthAttempt(ip, username, true);
    const recoveryCodes = generateRecoveryCodes(8);
    const hashedCodes = recoveryCodes.map(hashRecoveryCode);

    const updateRes = db
      .prepare(
        `UPDATE admin_users
         SET recovery_codes_json = ?, updated_at = ?
         WHERE id = ? AND totp_enabled = 1`
      )
      .run(JSON.stringify(hashedCodes), new Date().toISOString(), userId);

    if (Number(updateRes.changes) !== 1) {
      return NextResponse.json(
        { error: "تولید کدهای بازیابی انجام نشد" },
        { status: 409, headers: NO_STORE }
      );
    }

    writeAuditLog({
      actorUsername: username,
      action: "RECOVERY_CODES_REGENERATE",
      targetType: "auth",
      targetId: String(userId),
      summary: "تولید مجدد ۸ کد بازیابی یک‌بارمصرف و ابطال کدهای قبلی",
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        recoveryCodes,
        remainingRecoveryCodesCount: recoveryCodes.length,
      },
      { headers: NO_STORE }
    );
  }

  if (body.action === "disable") {
    const rate = checkReauthRateLimit(ip, username);
    if (!rate.allowed) {
      const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `تلاش‌های ناموفق تأیید هویت بیش از حد مجاز بوده است. حدود ${minutes} دقیقه دیگر دوباره تلاش کنید.`,
        },
        {
          status: 429,
          headers: {
            ...NO_STORE,
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const parsed = totpDisableSchema.safeParse({
      currentPassword: body.currentPassword,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "رمز عبور فعلی برای غیرفعال‌سازی الزامی است" },
        { status: 400, headers: NO_STORE }
      );
    }

    const row = db
      .prepare(`SELECT password_hash FROM admin_users WHERE id = ?`)
      .get(userId) as { password_hash: string } | undefined;

    if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
      recordReauthAttempt(ip, username, false);
      writeAuditLog({
        actorUsername: username,
        action: "TOTP_DISABLE_FAILED",
        targetType: "auth",
        targetId: String(userId),
        summary: "رمز عبور نادرست در درخواست غیرفعال‌سازی TOTP",
        ipAddress: ip,
      });
      return NextResponse.json(
        { error: "رمز عبور اشتباه است" },
        { status: 401, headers: NO_STORE }
      );
    }

    recordReauthAttempt(ip, username, true);
    db.prepare(
      `UPDATE admin_users
       SET totp_secret = NULL,
           totp_pending_secret = NULL,
           totp_enabled = 0,
           last_totp_step = -1,
           recovery_codes_json = '[]',
           updated_at = ?
       WHERE id = ?`
    ).run(new Date().toISOString(), userId);

    writeAuditLog({
      actorUsername: username,
      action: "TOTP_DISABLE",
      targetType: "auth",
      targetId: String(userId),
      summary: "غیرفعال‌سازی ورود دو مرحله‌ای (TOTP) و پاک‌سازی کدهای بازیابی",
      ipAddress: ip,
    });

    return NextResponse.json(
      { enabled: false, remainingRecoveryCodesCount: 0 },
      { headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { error: "عملیات نامعتبر" },
    { status: 400, headers: NO_STORE }
  );
}
