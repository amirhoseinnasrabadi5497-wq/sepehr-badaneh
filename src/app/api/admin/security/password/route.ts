import { NextResponse, type NextRequest } from "next/server";
import {
  attachSessionCookie,
  checkReauthRateLimit,
  createSession,
  deleteAllUserSessions,
  recordReauthAttempt,
  requireAdmin,
  writeAuditLog,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getClientIp, hashPassword, verifyPassword } from "@/lib/security";
import { changePasswordSchema } from "@/lib/validation";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const ip = getClientIp(req);
  const username = auth.session.user.username;

  const rate = checkReauthRateLimit(ip, username);
  if (!rate.allowed) {
    const minutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        error: `تلاش‌های ناموفق تأیید رمز فعلی بیش از حد مجاز بوده است. حدود ${minutes} دقیقه دیگر دوباره تلاش کنید.`,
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "ورودی نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "اطلاعات نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const db = getDb();
  const row = db
    .prepare(`SELECT password_hash FROM admin_users WHERE id = ?`)
    .get(auth.session.user.id) as { password_hash: string } | undefined;

  if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    recordReauthAttempt(ip, username, false);
    writeAuditLog({
      actorUsername: username,
      action: "PASSWORD_CHANGE_FAILED",
      targetType: "auth",
      targetId: String(auth.session.user.id),
      summary: "رمز عبور فعلی در درخواست تغییر رمز نادرست بود",
      ipAddress: ip,
    });
    return NextResponse.json(
      { error: "رمز عبور فعلی اشتباه است" },
      { status: 401, headers: NO_STORE }
    );
  }

  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return NextResponse.json(
      { error: "رمز عبور جدید باید با رمز عبور فعلی متفاوت باشد" },
      { status: 400, headers: NO_STORE }
    );
  }

  recordReauthAttempt(ip, username, true);

  const newHash = hashPassword(parsed.data.newPassword);
  db.prepare(
    `UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?`
  ).run(newHash, new Date().toISOString(), auth.session.user.id);

  // Invalidate ALL prior sessions (including the previous current token) and rotate into a fresh session
  deleteAllUserSessions(auth.session.user.id);
  const { rawToken, csrfToken, expiresAt } = createSession({
    userId: auth.session.user.id,
    ipAddress: ip,
    userAgent: req.headers.get("user-agent") ?? "",
  });

  writeAuditLog({
    actorUsername: username,
    action: "PASSWORD_CHANGE",
    targetType: "auth",
    targetId: String(auth.session.user.id),
    summary: "تغییر رمز عبور ادمین، ابطال نشست‌های قبلی و صدور نشست جدید",
    ipAddress: ip,
  });

  const res = NextResponse.json({ ok: true, csrfToken }, { headers: NO_STORE });
  attachSessionCookie(res, rawToken, expiresAt, req);
  return res;
}
