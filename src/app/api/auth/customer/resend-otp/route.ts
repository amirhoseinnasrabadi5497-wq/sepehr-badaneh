import { NextResponse, type NextRequest } from "next/server";
import { getCustomerClientIp } from "@/lib/customer-auth";
import { issueOtpChallenge } from "@/lib/customer-otp";
import { normalizeIranianMobile } from "@/lib/phone";
import { isSameOrigin } from "@/lib/security";
import { customerResendOtpSchema } from "@/lib/validation";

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

  const parsed = customerResendOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "اطلاعات درخواست مجدد نامعتبر است" },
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

  const result = await issueOtpChallenge({
    phoneNormalized,
    purpose: parsed.data.purpose,
    ipAddress: getCustomerClientIp(req),
    resendOfChallengeId: parsed.data.challengeId,
  });

  if (!result.ok) {
    const headers: Record<string, string> = { ...NO_STORE };
    if (result.retryAfterSeconds) {
      headers["Retry-After"] = String(result.retryAfterSeconds);
    }
    return NextResponse.json(
      { error: result.error, errorCode: result.errorCode },
      { status: result.status, headers }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      challengeId: result.challengeId,
      expiresInSeconds: result.expiresInSeconds,
      resendAfterSeconds: result.resendAfterSeconds,
      deliveryState: result.deliveryState,
      message: "درخواست ارسال مجدد کد توسط سرویس‌دهنده پیامک پذیرفته شد.",
    },
    { status: 200, headers: NO_STORE }
  );
}
