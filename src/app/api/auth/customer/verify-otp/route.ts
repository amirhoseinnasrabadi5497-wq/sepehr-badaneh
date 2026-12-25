import { NextResponse, type NextRequest } from "next/server";
import {
  attachCustomerSessionCookie,
  createCustomerSession,
  CUSTOMER_SESSION_COOKIE_NAME,
  deleteCustomerSessionByToken,
  getCustomerClientIp,
  toPublicCustomer,
  type CustomerRow,
} from "@/lib/customer-auth";
import { verifyAndConsumeOtpChallenge } from "@/lib/customer-otp";
import { getDb } from "@/lib/db";
import { normalizeIranianMobile } from "@/lib/phone";
import { isSameOrigin, normalizePersianDigitsToAscii } from "@/lib/security";
import { customerVerifyOtpSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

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
      { error: "بدنه درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = customerVerifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "اطلاعات واردشده نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const phoneNormalized = normalizeIranianMobile(parsed.data.phone);
  if (!phoneNormalized) {
    return NextResponse.json(
      { error: "شماره موبایل ایرانی معتبر وارد کنید" },
      { status: 400, headers: NO_STORE }
    );
  }

  const asciiCode = normalizePersianDigitsToAscii(parsed.data.code).replace(/\s+/g, "");
  if (!/^\d{6}$/.test(asciiCode)) {
    return NextResponse.json(
      { error: "کد تأیید باید دقیقاً ۶ رقم باشد" },
      { status: 400, headers: NO_STORE }
    );
  }

  const ip = getCustomerClientIp(req);
  const verification = verifyAndConsumeOtpChallenge({
    challengeId: parsed.data.challengeId,
    phoneNormalized,
    purpose: parsed.data.purpose,
    code: asciiCode,
    ipAddress: ip,
  });

  if (!verification.ok) {
    const headers: Record<string, string> = { ...NO_STORE };
    if (verification.retryAfterSeconds) {
      headers["Retry-After"] = String(verification.retryAfterSeconds);
    }
    return NextResponse.json(
      { error: verification.error, errorCode: verification.errorCode },
      { status: verification.status, headers }
    );
  }

  const db = getDb();
  const nowIso = new Date().toISOString();

  // Check both canonical phone_normalized and legacy phone columns; refuse auto-link if duplicates exist.
  const matchedRows = db
    .prepare(
      `SELECT * FROM customers WHERE phone_normalized = ? OR phone = ? ORDER BY id ASC`
    )
    .all(phoneNormalized, phoneNormalized) as unknown as CustomerRow[];

  if (matchedRows.length > 1) {
    return NextResponse.json(
      {
        error:
          "برای این شماره بیش از یک حساب شناسایی شد. لطفاً برای بررسی دستی با پشتیبانی تماس بگیرید.",
      },
      { status: 409, headers: NO_STORE }
    );
  }

  let customerRow: CustomerRow;

  if (parsed.data.purpose === "login") {
    if (matchedRows.length === 0) {
      return NextResponse.json(
        { error: "حساب فعالی برای این شماره یافت نشد. از بخش ثبت‌نام جدید اقدام کنید." },
        { status: 401, headers: NO_STORE }
      );
    }
    const existing = matchedRows[0];
    if (existing.status !== "active") {
      return NextResponse.json(
        { error: "این حساب کاربری در حال حاضر غیرفعال است." },
        { status: 403, headers: NO_STORE }
      );
    }

    db.prepare(
      `UPDATE customers
       SET phone_normalized = ?,
           phone_verified_at = COALESCE(phone_verified_at, ?),
           updated_at = ?
       WHERE id = ?`
    ).run(phoneNormalized, nowIso, nowIso, existing.id);

    customerRow = db
      .prepare(`SELECT * FROM customers WHERE id = ?`)
      .get(existing.id) as unknown as CustomerRow;
  } else {
    // Registration is strictly separated from existing account recovery.
    if (matchedRows.length > 0) {
      return NextResponse.json(
        { error: "این شماره قبلاً ثبت شده است. لطفاً از بخش ورود به حساب استفاده کنید." },
        { status: 409, headers: NO_STORE }
      );
    }

    const finalName = (
      parsed.data.fullName.trim() ||
      verification.fullNamePending.trim()
    ).slice(0, 80);
    const finalEmail = (
      parsed.data.email?.trim() ||
      verification.emailPending.trim()
    ).slice(0, 120);

    if (finalName.length < 2) {
      return NextResponse.json(
        { error: "نام و نام خانوادگی (حداقل ۲ حرف) برای تکمیل ثبت‌نام الزامی است." },
        { status: 400, headers: NO_STORE }
      );
    }

    try {
      const insertRes = db
        .prepare(
          `INSERT INTO customers
            (full_name, phone, phone_normalized, phone_verified_at, email, password_hash, status, addresses_json, session_version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'otp-only', 'active', '[]', 1, ?, ?)`
        )
        .run(finalName, phoneNormalized, phoneNormalized, nowIso, finalEmail, nowIso, nowIso);

      customerRow = db
        .prepare(`SELECT * FROM customers WHERE id = ?`)
        .get(Number(insertRes.lastInsertRowid)) as unknown as CustomerRow;
    } catch (err) {
      if (err instanceof Error && /UNIQUE/i.test(err.message)) {
        return NextResponse.json(
          { error: "این شماره قبلاً ثبت شده است. لطفاً از بخش ورود استفاده کنید." },
          { status: 409, headers: NO_STORE }
        );
      }
      throw err;
    }
  }

  // Rotate any previous customer session cookie on successful OTP verification
  const prevToken = req.cookies.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
  if (prevToken) {
    deleteCustomerSessionByToken(prevToken);
  }

  const { rawToken, csrfToken, expiresAt } = createCustomerSession({
    customerId: customerRow.id,
    sessionVersion: customerRow.session_version,
    ipAddress: ip,
    userAgent: req.headers.get("user-agent") ?? "",
  });

  const res = NextResponse.json(
    {
      customer: toPublicCustomer(customerRow),
      csrfToken,
    },
    { status: parsed.data.purpose === "register" ? 201 : 200, headers: NO_STORE }
  );
  attachCustomerSessionCookie(res, rawToken, expiresAt, req);
  return res;
}
