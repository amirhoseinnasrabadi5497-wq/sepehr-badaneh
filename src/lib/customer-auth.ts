import { NextResponse, type NextRequest } from "next/server";
import { listOrdersForCustomer } from "./catalog";
import { getDb } from "./db";
import {
  generateOpaqueToken,
  getClientIp,
  hashToken,
  isHttpsRequest,
  isSameOrigin,
  timingSafeEqualString,
} from "./security";
import type { CustomerAddress, Order } from "./types";

export const CUSTOMER_SESSION_COOKIE_NAME = "sb_cust_session";
const CUSTOMER_SESSION_TTL_HOURS = 12;

export interface CustomerRow {
  id: number;
  full_name: string;
  phone: string;
  phone_normalized: string | null;
  phone_verified_at: string | null;
  email: string;
  password_hash: string;
  status: string;
  addresses_json: string;
  session_version: number;
  created_at: string;
  updated_at: string;
}

export interface CustomerPublic {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  status: string;
  phoneVerified: boolean;
  phoneVerifiedAt: string | null;
  addresses: CustomerAddress[];
  orders: Order[];
  createdAt: string;
}

export interface ActiveCustomerSession {
  sessionId: number;
  csrfToken: string;
  customer: CustomerPublic;
  row: CustomerRow;
}

interface CustomerSessionJoinRow {
  session_id: number;
  csrf_token: string;
  sess_version: number;
  expires_at: string;
  id: number;
  full_name: string;
  phone: string;
  phone_normalized: string | null;
  phone_verified_at: string | null;
  email: string;
  password_hash: string;
  status: string;
  addresses_json: string;
  session_version: number;
  created_at: string;
  updated_at: string;
}

export function toPublicCustomer(row: CustomerRow): CustomerPublic {
  let addresses: CustomerAddress[] = [];
  try {
    const parsed = JSON.parse(row.addresses_json || "[]");
    if (Array.isArray(parsed)) addresses = parsed as CustomerAddress[];
  } catch {
    addresses = [];
  }

  const canonicalPhone = row.phone_normalized || row.phone;
  const phoneVerified = Boolean(row.phone_verified_at);
  // Historical orders matching phone are only exposed after phone ownership is OTP-verified.
  const orders = phoneVerified
    ? listOrdersForCustomer(row.id, canonicalPhone, 200)
    : [];

  return {
    id: row.id,
    fullName: row.full_name,
    phone: canonicalPhone,
    email: row.email,
    status: row.status,
    phoneVerified,
    phoneVerifiedAt: row.phone_verified_at ?? null,
    addresses,
    orders,
    createdAt: row.created_at,
  };
}

export function createCustomerSession(params: {
  customerId: number;
  sessionVersion: number;
  ipAddress: string;
  userAgent: string;
}): { rawToken: string; csrfToken: string; expiresAt: Date } {
  const db = getDb();
  const rawToken = generateOpaqueToken(32);
  const csrfToken = generateOpaqueToken(24);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + CUSTOMER_SESSION_TTL_HOURS * 3600_000
  );

  db.prepare(`DELETE FROM customer_sessions WHERE expires_at < ?`).run(
    now.toISOString()
  );

  db.prepare(
    `INSERT INTO customer_sessions
      (token_hash, customer_id, session_version, csrf_token, ip_address, user_agent, created_at, expires_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    hashToken(rawToken),
    params.customerId,
    params.sessionVersion,
    csrfToken,
    params.ipAddress.slice(0, 64),
    params.userAgent.slice(0, 240),
    now.toISOString(),
    expiresAt.toISOString(),
    now.toISOString()
  );

  return { rawToken, csrfToken, expiresAt };
}

function getCustomerSessionByRawToken(
  rawToken: string | undefined
): ActiveCustomerSession | null {
  // Reject old stateless signed cookies (format: id.exp.sig) and short values.
  if (!rawToken || rawToken.length < 32 || rawToken.includes(".")) return null;

  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const joined = db
    .prepare(
      `SELECT
         s.id AS session_id,
         s.csrf_token,
         s.session_version AS sess_version,
         s.expires_at,
         c.id,
         c.full_name,
         c.phone,
         c.phone_normalized,
         c.phone_verified_at,
         c.email,
         c.password_hash,
         c.status,
         c.addresses_json,
         c.session_version,
         c.created_at,
         c.updated_at
       FROM customer_sessions s
       JOIN customers c ON c.id = s.customer_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as CustomerSessionJoinRow | undefined;

  if (!joined) return null;

  if (
    new Date(joined.expires_at).getTime() <= Date.now() ||
    joined.sess_version !== joined.session_version ||
    joined.status !== "active" ||
    !joined.phone_verified_at
  ) {
    db.prepare(`DELETE FROM customer_sessions WHERE id = ?`).run(
      joined.session_id
    );
    return null;
  }

  db.prepare(`UPDATE customer_sessions SET last_seen_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    joined.session_id
  );

  const row: CustomerRow = {
    id: joined.id,
    full_name: joined.full_name,
    phone: joined.phone,
    phone_normalized: joined.phone_normalized,
    phone_verified_at: joined.phone_verified_at,
    email: joined.email,
    password_hash: joined.password_hash,
    status: joined.status,
    addresses_json: joined.addresses_json,
    session_version: joined.session_version,
    created_at: joined.created_at,
    updated_at: joined.updated_at,
  };

  return {
    sessionId: joined.session_id,
    csrfToken: joined.csrf_token,
    customer: toPublicCustomer(row),
    row,
  };
}

export function getCustomerSessionFromRequest(
  req: NextRequest
): ActiveCustomerSession | null {
  const rawToken = req.cookies.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
  return getCustomerSessionByRawToken(rawToken);
}

export function deleteCustomerSessionByToken(
  rawToken: string | undefined
): void {
  if (!rawToken) return;
  const db = getDb();
  db.prepare(`DELETE FROM customer_sessions WHERE token_hash = ?`).run(
    hashToken(rawToken)
  );
}

export function invalidateAllCustomerSessions(customerId: number): number {
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `UPDATE customers SET session_version = session_version + 1, updated_at = ? WHERE id = ?`
    ).run(now, customerId);
    db.prepare(`DELETE FROM customer_sessions WHERE customer_id = ?`).run(
      customerId
    );
    const updated = db
      .prepare(`SELECT session_version FROM customers WHERE id = ?`)
      .get(customerId) as { session_version: number } | undefined;
    db.exec("COMMIT");
    return updated?.session_version ?? 1;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

export function attachCustomerSessionCookie(
  res: NextResponse,
  rawToken: string,
  expiresAt: Date,
  req: NextRequest
): void {
  const secure = process.env.NODE_ENV === "production" && isHttpsRequest(req);
  res.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    expires: expiresAt,
  });
}

export function clearCustomerSessionCookie(
  res: NextResponse,
  req?: NextRequest
): void {
  const secure =
    req != null && process.env.NODE_ENV === "production" && isHttpsRequest(req);
  res.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: 0,
  });
}

const NO_STORE = { "Cache-Control": "no-store" };

export function requireVerifiedCustomer(
  req: NextRequest,
  options?: { csrf?: boolean }
): { session: ActiveCustomerSession } | { error: NextResponse } {
  if (options?.csrf && !isSameOrigin(req)) {
    return {
      error: NextResponse.json(
        { error: "درخواست نامعتبر (Origin)" },
        { status: 403, headers: NO_STORE }
      ),
    };
  }

  const session = getCustomerSessionFromRequest(req);
  if (!session) {
    return {
      error: NextResponse.json(
        { error: "برای ادامه لطفاً شماره موبایل خود را تأیید و وارد حساب شوید." },
        { status: 401, headers: NO_STORE }
      ),
    };
  }

  if (options?.csrf) {
    const headerCsrf = req.headers.get("x-csrf-token") ?? "";
    if (!headerCsrf || !timingSafeEqualString(headerCsrf, session.csrfToken)) {
      return {
        error: NextResponse.json(
          { error: "توکن امنیتی نشست نامعتبر است. صفحه را تازه‌سازی کنید." },
          { status: 403, headers: NO_STORE }
        ),
      };
    }
  }

  return { session };
}

export function getCustomerClientIp(req: NextRequest): string {
  return getClientIp(req);
}
