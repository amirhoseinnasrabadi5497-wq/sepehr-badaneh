import { NextResponse, type NextRequest } from "next/server";
import { getCustomerSessionFromRequest } from "@/lib/customer-auth";
import { getSmsStatus } from "@/lib/sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

// Strictly derives customer identity from the verified server-side session cookie only.
export async function GET(req: NextRequest) {
  const sms = getSmsStatus();
  const session = getCustomerSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      {
        customer: null,
        csrfToken: null,
        smsConfigured: sms.configured,
        smsProvider: sms.provider,
      },
      { status: 200, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      customer: session.customer,
      csrfToken: session.csrfToken,
      smsConfigured: sms.configured,
      smsProvider: sms.provider,
    },
    { status: 200, headers: NO_STORE }
  );
}
