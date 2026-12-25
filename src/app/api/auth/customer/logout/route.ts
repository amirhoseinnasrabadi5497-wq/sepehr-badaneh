import { NextResponse, type NextRequest } from "next/server";
import {
  clearCustomerSessionCookie,
  CUSTOMER_SESSION_COOKIE_NAME,
  deleteCustomerSessionByToken,
  requireVerifiedCustomer,
} from "@/lib/customer-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest) {
  const auth = requireVerifiedCustomer(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const rawToken = req.cookies.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
  deleteCustomerSessionByToken(rawToken);

  const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
  clearCustomerSessionCookie(res, req);
  return res;
}
