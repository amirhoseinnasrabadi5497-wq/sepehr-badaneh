import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ("error" in auth) return auth.error;

  return NextResponse.json(
    {
      user: auth.session.user,
      csrfToken: auth.session.csrfToken,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
