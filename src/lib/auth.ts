import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "./db";
import {
  generateOpaqueToken,
  hashToken,
  isHttpsRequest,
  isSameOrigin,
  timingSafeEqualString,
} from "./security";
import type { AdminUserPublic } from "./types";

export const SESSION_COOKIE_NAME = "sb_session";
const SESSION_TTL_HOURS = 12;
const LOCK_WINDOW_MINUTES = 15;
const PAIR_SOFT_THRESHOLD = 5;
const IP_SOFT_THRESHOLD = 15;
const USER_SPRAY_THRESHOLD = 12;
const MAX_COOLDOWN_SECONDS = 15 * 60;
const FAILED_ATTEMPT_RETENTION_HOURS = 24;
const SUCCESS_ATTEMPT_RETENTION_DAYS = 30;

export interface ActiveSession {
  sessionId: number;
  csrfToken: string;
  user: AdminUserPublic;
}

interface SessionRow {
  session_id: number;
  csrf_token: string;
  expires_at: string;
  user_id: number;
  username: string;
  display_name: string;
  role: string;
  totp_enabled: number;
  recovery_codes_json: string;
}

function parseRecoveryCount(jsonStr: string | null | undefined): number {
  if (!jsonStr) return 0;
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === "string").length
      : 0;
  } catch {
    return 0;
  }
}

function computeProgressiveCooldown(
  failedCount: number,
  threshold: number,
  lastFailedIso: string | null
): number {
  if (failedCount < threshold) return 0;
  const step = Math.max(0, failedCount - threshold);
  // Bounded exponential backoff: 60s -> 120s -> 240s -> 480s -> capped at 900s (never permanent lockout)
  const cooldownSec = Math.min(MAX_COOLDOWN_SECONDS, 60 * 2 ** Math.min(step, 5));
  if (!lastFailedIso) return cooldownSec;
  const elapsedSec = Math.max(0, (Date.now() - new Date(lastFailedIso).getTime()) / 1000);
  return Math.max(0, Math.ceil(cooldownSec - elapsedSec));
}

function pruneOldAttempts(): void {
  const db = getDb();
  const failCutoff = new Date(
    Date.now() - FAILED_ATTEMPT_RETENTION_HOURS * 3600_000
  ).toISOString();
  const successCutoff = new Date(
    Date.now() - SUCCESS_ATTEMPT_RETENTION_DAYS * 24 * 3600_000
  ).toISOString();
  db.prepare(`DELETE FROM login_attempts WHERE succeeded = 0 AND created_at < ?`).run(
    failCutoff
  );
  db.prepare(`DELETE FROM login_attempts WHERE succeeded = 1 AND created_at < ?`).run(
    successCutoff
  );
}

export function writeAuditLog(params: {
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  ipAddress: string;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs
      (actor_username, action, target_type, target_id, summary, ip_address, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.actorUsername,
    params.action,
    params.targetType,
    params.targetId,
    params.summary.slice(0, 500),
    params.ipAddress.slice(0, 64),
    new Date().toISOString()
  );
}

export function checkLoginRateLimit(
  ipAddress: string,
  username: string
): { allowed: boolean; retryAfterSeconds: number } {
  const db = getDb();
  const normalizedUser = username.trim().toLowerCase();
  const windowStart = new Date(
    Date.now() - LOCK_WINDOW_MINUTES * 60_000
  ).toISOString();

  // Tier 1: Per (ip, username) progressive cooldown
  const byPair = db
    .prepare(
      `SELECT COUNT(*) AS cnt, MAX(created_at) AS newest
       FROM login_attempts
       WHERE ip_address = ? AND username = ? AND succeeded = 0 AND created_at >= ?`
    )
    .get(ipAddress, normalizedUser, windowStart) as {
    cnt: number;
    newest: string | null;
  };
  const pairWait = computeProgressiveCooldown(
    byPair?.cnt ?? 0,
    PAIR_SOFT_THRESHOLD,
    byPair?.newest ?? null
  );

  // Tier 2: Per IP across all usernames (guards against spraying usernames from one source)
  const byIp = db
    .prepare(
      `SELECT COUNT(*) AS cnt, MAX(created_at) AS newest
       FROM login_attempts
       WHERE ip_address = ? AND succeeded = 0 AND created_at >= ?`
    )
    .get(ipAddress, windowStart) as { cnt: number; newest: string | null };
  const ipWait = computeProgressiveCooldown(
    byIp?.cnt ?? 0,
    IP_SOFT_THRESHOLD,
    byIp?.newest ?? null
  );

  // Tier 3: Account-wide spray throttle only for untrusted/new IPs (only active behind TRUST_PROXY=1)
  // Known-good IPs with a prior successful login are never locked out by external attacker spray.
  let sprayWait = 0;
  if (ipAddress !== "direct" && !normalizedUser.startsWith("reauth:")) {
    const knownGood = db
      .prepare(
        `SELECT 1 AS ok
         FROM login_attempts
         WHERE ip_address = ? AND username = ? AND succeeded = 1
         LIMIT 1`
      )
      .get(ipAddress, normalizedUser) as { ok: number } | undefined;

    if (!knownGood) {
      const byUser = db
        .prepare(
          `SELECT COUNT(*) AS cnt, MAX(created_at) AS newest
           FROM login_attempts
           WHERE username = ? AND succeeded = 0 AND created_at >= ?`
        )
        .get(normalizedUser, windowStart) as {
        cnt: number;
        newest: string | null;
      };
      sprayWait = computeProgressiveCooldown(
        byUser?.cnt ?? 0,
        USER_SPRAY_THRESHOLD,
        byUser?.newest ?? null
      );
    }
  }

  const retryAfterSeconds = Math.max(pairWait, ipWait, sprayWait);
  if (retryAfterSeconds > 0) {
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginAttempt(
  ipAddress: string,
  username: string,
  succeeded: boolean
): void {
  const db = getDb();
  const normalizedUser = username.trim().toLowerCase();
  db.prepare(
    `INSERT INTO login_attempts (ip_address, username, succeeded, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(ipAddress, normalizedUser, succeeded ? 1 : 0, new Date().toISOString());

  if (succeeded) {
    db.prepare(
      `DELETE FROM login_attempts WHERE ip_address = ? AND username = ? AND succeeded = 0`
    ).run(ipAddress, normalizedUser);
  }
  pruneOldAttempts();
}

export function checkReauthRateLimit(
  ipAddress: string,
  username: string
): { allowed: boolean; retryAfterSeconds: number } {
  const db = getDb();
  const scopedUser = `reauth:${username.trim().toLowerCase()}`;
  const windowStart = new Date(
    Date.now() - LOCK_WINDOW_MINUTES * 60_000
  ).toISOString();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS cnt, MAX(created_at) AS newest
       FROM login_attempts
       WHERE ip_address = ? AND username = ? AND succeeded = 0 AND created_at >= ?`
    )
    .get(ipAddress, scopedUser, windowStart) as {
    cnt: number;
    newest: string | null;
  };
  const retryAfterSeconds = computeProgressiveCooldown(
    row?.cnt ?? 0,
    PAIR_SOFT_THRESHOLD,
    row?.newest ?? null
  );
  return {
    allowed: retryAfterSeconds === 0,
    retryAfterSeconds,
  };
}

export function recordReauthAttempt(
  ipAddress: string,
  username: string,
  succeeded: boolean
): void {
  recordLoginAttempt(ipAddress, `reauth:${username.trim().toLowerCase()}`, succeeded);
}

export function createSession(params: {
  userId: number;
  ipAddress: string;
  userAgent: string;
}): { rawToken: string; csrfToken: string; expiresAt: Date } {
  const db = getDb();
  const rawToken = generateOpaqueToken(32);
  const csrfToken = generateOpaqueToken(24);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_HOURS * 3600_000);

  db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(now.toISOString());

  db.prepare(
    `INSERT INTO sessions
      (token_hash, user_id, csrf_token, ip_address, user_agent, created_at, expires_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    hashToken(rawToken),
    params.userId,
    csrfToken,
    params.ipAddress.slice(0, 64),
    params.userAgent.slice(0, 240),
    now.toISOString(),
    expiresAt.toISOString(),
    now.toISOString()
  );

  return { rawToken, csrfToken, expiresAt };
}

function getSessionByRawToken(rawToken: string | undefined): ActiveSession | null {
  if (!rawToken || rawToken.length < 20) return null;
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT
         s.id AS session_id,
         s.csrf_token,
         s.expires_at,
         u.id AS user_id,
         u.username,
         u.display_name,
         u.role,
         u.totp_enabled,
         u.recovery_codes_json
       FROM sessions s
       JOIN admin_users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as SessionRow | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(row.session_id);
    return null;
  }

  db.prepare(`UPDATE sessions SET last_seen_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    row.session_id
  );

  return {
    sessionId: row.session_id,
    csrfToken: row.csrf_token,
    user: {
      id: row.user_id,
      username: row.username,
      displayName: row.display_name,
      role: row.role,
      totpEnabled: row.totp_enabled === 1,
      remainingRecoveryCodesCount: parseRecoveryCount(row.recovery_codes_json),
    },
  };
}

export async function getServerAdminSession(): Promise<ActiveSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getSessionByRawToken(rawToken);
}

export function getAdminSessionFromRequest(req: NextRequest): ActiveSession | null {
  const rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return getSessionByRawToken(rawToken);
}

export function deleteSessionByToken(rawToken: string | undefined): void {
  if (!rawToken) return;
  const db = getDb();
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashToken(rawToken));
}

export function deleteAllUserSessions(userId: number, exceptSessionId?: number): void {
  const db = getDb();
  if (exceptSessionId) {
    db.prepare(`DELETE FROM sessions WHERE user_id = ? AND id != ?`).run(
      userId,
      exceptSessionId
    );
  } else {
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
  }
}

export function attachSessionCookie(
  res: NextResponse,
  rawToken: string,
  expiresAt: Date,
  req: NextRequest
): void {
  const secure = process.env.NODE_ENV === "production" && isHttpsRequest(req);
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest): void {
  const secure =
    req != null && process.env.NODE_ENV === "production" && isHttpsRequest(req);
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: 0,
  });
}

export function requireAdmin(
  req: NextRequest,
  options?: { csrf?: boolean }
): { session: ActiveSession } | { error: NextResponse } {
  const session = getAdminSessionFromRequest(req);
  if (!session || session.user.role !== "admin") {
    return {
      error: NextResponse.json(
        { error: "برای دسترسی باید وارد پنل مدیریت شوید" },
        { status: 401 }
      ),
    };
  }

  if (options?.csrf) {
    if (!isSameOrigin(req)) {
      return {
        error: NextResponse.json(
          { error: "درخواست نامعتبر (Origin)" },
          { status: 403 }
        ),
      };
    }
    const headerCsrf = req.headers.get("x-csrf-token") ?? "";
    if (!headerCsrf || !timingSafeEqualString(headerCsrf, session.csrfToken)) {
      return {
        error: NextResponse.json(
          { error: "توکن امنیتی CSRF نامعتبر است. صفحه را تازه‌سازی کنید." },
          { status: 403 }
        ),
      };
    }
  }

  return { session };
}
