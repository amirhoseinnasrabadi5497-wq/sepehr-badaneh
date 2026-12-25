import { NextResponse, type NextRequest } from "next/server";
import {
  clearSessionCookie,
  deleteSessionByToken,
  requireAdmin,
  SESSION_COOKIE_NAME,
  writeAuditLog,
} from "@/lib/auth";
import { getClientIp } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  deleteSessionByToken(rawToken);
  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "LOGOUT",
    targetType: "auth",
    targetId: String(auth.session.user.id),
    summary: "خروج امن از پنل مدیریت",
    ipAddress: getClientIp(req),
  });

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
