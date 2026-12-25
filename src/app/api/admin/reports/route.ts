import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getFinancialReport } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ("error" in auth) return auth.error;

  const raw = req.nextUrl.searchParams.get("range") ?? "monthly";
  const range =
    raw === "daily" || raw === "weekly" || raw === "monthly" || raw === "all"
      ? raw
      : "monthly";
  return NextResponse.json({ report: getFinancialReport(range) });
}
