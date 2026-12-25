import { NextResponse, type NextRequest } from "next/server";
import {
  clearCustomerSessionCookie,
  CUSTOMER_SESSION_COOKIE_NAME,
  deleteCustomerSessionByToken,
  getCustomerSessionFromRequest,
  invalidateAllCustomerSessions,
  requireVerifiedCustomer,
  toPublicCustomer,
  type CustomerRow,
} from "@/lib/customer-auth";
import { getDb } from "@/lib/db";
import { normalizePersianDigitsToAscii } from "@/lib/security";
import { getSmsStatus } from "@/lib/sms";
import {
  customerAddressesUpdateSchema,
  customerProfileUpdateSchema,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

// Strict server-side session check: ignores any ?phone= or ?customerId= query params.
export async function GET(req: NextRequest) {
  const sms = getSmsStatus();
  const session = getCustomerSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { customer: null, csrfToken: null, smsConfigured: sms.configured },
      { status: 200, headers: NO_STORE }
    );
  }
  return NextResponse.json(
    {
      customer: session.customer,
      csrfToken: session.csrfToken,
      smsConfigured: sms.configured,
    },
    { status: 200, headers: NO_STORE }
  );
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "بدنه درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const mode = String(body.mode ?? "");

  // Legacy password-based auth modes are disabled in favor of verified SMS OTP endpoints.
  if (mode === "login" || mode === "register" || mode === "change_password") {
    return NextResponse.json(
      {
        error:
          "ورود و ثبت‌نام با رمز عبور غیرفعال شده است. لطفاً از تأیید شماره موبایل (OTP) استفاده کنید.",
      },
      { status: 410, headers: NO_STORE }
    );
  }

  // All customer account actions strictly require a verified server-side session + Origin + CSRF.
  const auth = requireVerifiedCustomer(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const customerId = auth.session.customer.id;
  const db = getDb();
  const now = new Date().toISOString();

  if (mode === "logout") {
    const rawToken = req.cookies.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
    deleteCustomerSessionByToken(rawToken);
    const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
    clearCustomerSessionCookie(res, req);
    return res;
  }

  if (mode === "logout_all") {
    invalidateAllCustomerSessions(customerId);
    const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
    clearCustomerSessionCookie(res, req);
    return res;
  }

  if (mode === "update_profile") {
    const parsed = customerProfileUpdateSchema.safeParse({
      fullName: body.fullName,
      email: body.email ?? "",
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "اطلاعات پروفایل نامعتبر است" },
        { status: 400, headers: NO_STORE }
      );
    }

    db.prepare(
      `UPDATE customers SET full_name = ?, email = ?, updated_at = ? WHERE id = ?`
    ).run(parsed.data.fullName, parsed.data.email ?? "", now, customerId);

    const row = db
      .prepare(`SELECT * FROM customers WHERE id = ?`)
      .get(customerId) as unknown as CustomerRow | undefined;

    return NextResponse.json(
      { customer: row ? toPublicCustomer(row) : null },
      { headers: NO_STORE }
    );
  }

  if (mode === "update_addresses") {
    const parsed = customerAddressesUpdateSchema.safeParse({
      addresses: body.addresses,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "اطلاعات نشانی نامعتبر است" },
        { status: 400, headers: NO_STORE }
      );
    }

    const sanitized = parsed.data.addresses.map((addr) => ({
      ...addr,
      postalCode: normalizePersianDigitsToAscii(addr.postalCode ?? ""),
    }));

    db.prepare(
      `UPDATE customers SET addresses_json = ?, updated_at = ? WHERE id = ?`
    ).run(JSON.stringify(sanitized), now, customerId);

    const row = db
      .prepare(`SELECT * FROM customers WHERE id = ?`)
      .get(customerId) as unknown as CustomerRow | undefined;

    return NextResponse.json(
      { customer: row ? toPublicCustomer(row) : null },
      { headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { error: "عملیات ناشناخته" },
    { status: 400, headers: NO_STORE }
  );
}
