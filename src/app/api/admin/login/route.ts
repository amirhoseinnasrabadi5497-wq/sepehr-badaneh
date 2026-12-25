import { NextResponse, type NextRequest } from "next/server";
import {
  attachSessionCookie,
  checkLoginRateLimit,
  createSession,
  deleteSessionByToken,
  recordLoginAttempt,
  SESSION_COOKIE_NAME,
  writeAuditLog,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  decryptSecret,
  getClientIp,
  isSameOrigin,
  verifyPassword,
} from "@/lib/security";
import {
  consumeRecoveryCode,
  consumeTotpStep,
  verifyTotpCodeWithStep,
} from "@/lib/totp";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";

interface AdminRow {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  role: string;
  totp_secret: string | null;
  totp_enabled: number;
  recovery_codes_json: string;
  last_totp_step: number;
}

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

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json(
      { error: "درخواست نامعتبر" },
      { status: 403, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "ورودی نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "نام کاربری یا رمز عبور را صحیح وارد کنید" },
      { status: 400, headers: NO_STORE }
    );
  }

  const ip = getClientIp(req);
  const username = parsed.data.username.trim().toLowerCase();
  const password = parsed.data.password;
  const totpCode = (parsed.data.totpCode ?? "").trim();

  const rate = checkLoginRateLimit(ip, username);
  if (!rate.allowed) {
    const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        error: `به دلیل تلاش‌های ناموفق متوالی، ورود از این نشانی موقتاً محدود شده است. حدود ${minutes} دقیقه دیگر دوباره تلاش کنید.`,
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

  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, username, display_name, password_hash, role,
              totp_secret, totp_enabled, recovery_codes_json, last_totp_step
       FROM admin_users
       WHERE LOWER(username) = ?`
    )
    .get(username) as AdminRow | undefined;

  // Fixed dummy hash equalizes timing when username does not exist
  const DUMMY_HASH =
    "scrypt$00000000000000000000000000000000$" + "0".repeat(128);
  const passwordValid = user
    ? verifyPassword(password, user.password_hash)
    : verifyPassword(password, DUMMY_HASH) && false;

  if (!user || !passwordValid) {
    recordLoginAttempt(ip, username, false);
    writeAuditLog({
      actorUsername: username,
      action: "LOGIN_FAILED",
      targetType: "auth",
      targetId: "-",
      summary: "تلاش ورود ناموفق (نام کاربری یا رمز اشتباه)",
      ipAddress: ip,
    });
    return NextResponse.json(
      { error: "نام کاربری یا رمز عبور نادرست است" },
      { status: 401, headers: NO_STORE }
    );
  }

  let usedRecoveryCode = false;
  if (user.totp_enabled === 1 && user.totp_secret) {
    if (!totpCode) {
      return NextResponse.json(
        {
          error: "کد تأیید دو مرحله‌ای (۶ رقمی یا کد بازیابی) را وارد کنید",
          requiresTotp: true,
        },
        { status: 401, headers: NO_STORE }
      );
    }

    let totpOk = false;
    if (/^\d{6}$/.test(totpCode)) {
      let secret: string;
      try {
        secret = decryptSecret(user.totp_secret);
      } catch {
        writeAuditLog({
          actorUsername: user.username,
          action: "LOGIN_2FA_ERROR",
          targetType: "auth",
          targetId: String(user.id),
          summary: "خطا در رمزگشایی تنظیمات تأیید دو مرحله‌ای",
          ipAddress: ip,
        });
        return NextResponse.json(
          { error: "امکان بررسی تأیید دو مرحله‌ای وجود ندارد. با مدیر سیستم تماس بگیرید." },
          { status: 500, headers: NO_STORE }
        );
      }

      const verifyRes = verifyTotpCodeWithStep(secret, totpCode);
      if (verifyRes.valid && verifyRes.step !== null) {
        const consumed = consumeTotpStep(db, user.id, verifyRes.step);
        if (!consumed) {
          recordLoginAttempt(ip, username, false);
          writeAuditLog({
            actorUsername: user.username,
            action: "LOGIN_2FA_REPLAY",
            targetType: "auth",
            targetId: String(user.id),
            summary: "رد تلاش استفاده مجدد از کد TOTP (Replay)",
            ipAddress: ip,
          });
          return NextResponse.json(
            {
              error: "این کد تأیید قبلاً استفاده شده است. منتظر تولید کد جدید بمانید.",
              requiresTotp: true,
            },
            { status: 401, headers: NO_STORE }
          );
        }
        totpOk = true;
      }
    } else {
      totpOk = consumeRecoveryCode(db, user.id, totpCode);
      usedRecoveryCode = totpOk;
    }

    if (!totpOk) {
      recordLoginAttempt(ip, username, false);
      writeAuditLog({
        actorUsername: user.username,
        action: "LOGIN_2FA_FAILED",
        targetType: "auth",
        targetId: String(user.id),
        summary: "کد تأیید دو مرحله‌ای یا کد بازیابی نامعتبر بود",
        ipAddress: ip,
      });
      return NextResponse.json(
        {
          error: "کد تأیید دو مرحله‌ای یا کد بازیابی نادرست است",
          requiresTotp: true,
        },
        { status: 401, headers: NO_STORE }
      );
    }
  }

  // Rotate any existing session bound to the incoming cookie before issuing a new session
  const existingToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (existingToken) {
    deleteSessionByToken(existingToken);
  }

  recordLoginAttempt(ip, username, true);
  const { rawToken, csrfToken, expiresAt } = createSession({
    userId: user.id,
    ipAddress: ip,
    userAgent: req.headers.get("user-agent") ?? "",
  });

  if (usedRecoveryCode) {
    writeAuditLog({
      actorUsername: user.username,
      action: "LOGIN_RECOVERY_CODE_USED",
      targetType: "auth",
      targetId: String(user.id),
      summary: "ورود با استفاده از یک کد بازیابی یک‌بارمصرف",
      ipAddress: ip,
    });
  }

  writeAuditLog({
    actorUsername: user.username,
    action: "LOGIN_SUCCESS",
    targetType: "auth",
    targetId: String(user.id),
    summary: "ورود موفق به پنل مدیریت",
    ipAddress: ip,
  });

  const freshRecoveryRow = db
    .prepare(`SELECT recovery_codes_json FROM admin_users WHERE id = ?`)
    .get(user.id) as { recovery_codes_json: string } | undefined;

  const res = NextResponse.json(
    {
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        role: user.role,
        totpEnabled: user.totp_enabled === 1,
        remainingRecoveryCodesCount: parseRecoveryCount(
          freshRecoveryRow?.recovery_codes_json
        ),
      },
      csrfToken,
    },
    { headers: NO_STORE }
  );
  attachSessionCookie(res, rawToken, expiresAt, req);
  return res;
}
