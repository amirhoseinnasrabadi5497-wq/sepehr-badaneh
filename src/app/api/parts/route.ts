import { NextResponse, type NextRequest } from "next/server";
import { listParts } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const sortRaw = sp.get("sort");
  const sort =
    sortRaw === "price_asc" ||
    sortRaw === "price_desc" ||
    sortRaw === "discount" ||
    sortRaw === "newest"
      ? sortRaw
      : "bestseller";

  const availabilityRaw = sp.get("availability");
  const availability =
    availabilityRaw === "available" || availabilityRaw === "unavailable"
      ? availabilityRaw
      : "all";

  const minPriceRaw = sp.get("minPrice");
  const maxPriceRaw = sp.get("maxPrice");
  const limitRaw = sp.get("limit");

  const parseNonNeg = (raw: string | null): number | undefined => {
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
  };
  const limitNum = parseNonNeg(limitRaw);

  const parts = listParts({
    carSlug: sp.get("car") || undefined,
    manufacturer: sp.get("manufacturer") || undefined,
    category: sp.get("category") || undefined,
    side: sp.get("side") || undefined,
    q: sp.get("q") || undefined,
    discountedOnly: sp.get("discounted") === "1",
    inStockOnly: sp.get("inStock") === "1",
    availability,
    minPrice: parseNonNeg(minPriceRaw),
    maxPrice: parseNonNeg(maxPriceRaw),
    bestSeller: sp.get("bestSeller") === "1",
    sort,
    limit: limitNum !== undefined ? Math.min(200, Math.max(1, limitNum)) : undefined,
  });

  return NextResponse.json({ parts });
}
