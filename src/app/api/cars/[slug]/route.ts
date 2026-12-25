import { NextResponse, type NextRequest } from "next/server";
import { getCarBySlug, listParts } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json({ error: "شناسه خودرو نامعتبر است" }, { status: 400 });
  }
  const car = getCarBySlug(slug);
  if (!car) {
    return NextResponse.json({ error: "خودرو پیدا نشد" }, { status: 404 });
  }
  const category = req.nextUrl.searchParams.get("category") || undefined;
  const q = req.nextUrl.searchParams.get("q") || undefined;
  const discountedOnly = req.nextUrl.searchParams.get("discount") === "1";
  const inStockOnly = req.nextUrl.searchParams.get("inStock") === "1";
  const sortParam = req.nextUrl.searchParams.get("sort");
  const sort =
    sortParam === "price_asc" ||
    sortParam === "price_desc" ||
    sortParam === "discount" ||
    sortParam === "newest"
      ? sortParam
      : "bestseller";

  const parts = listParts({
    carSlug: slug,
    category,
    q,
    discountedOnly,
    inStockOnly,
    sort,
  });

  return NextResponse.json({ car, parts });
}
