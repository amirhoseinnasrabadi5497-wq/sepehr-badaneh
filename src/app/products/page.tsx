import { getStoreSettings, listCars, listParts } from "@/lib/catalog";
import { ProductsCatalogClient } from "@/components/ProductsCatalogClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const cars = listCars(false);
  const parts = listParts({ sort: "bestseller" });
  const settings = getStoreSettings();

  return (
    <ProductsCatalogClient
      cars={cars}
      parts={parts}
      settings={settings}
      initialFilters={{
        q: pick("q"),
        manufacturer: pick("manufacturer") || "all",
        car: pick("car") || "all",
        category: pick("category") || "all",
        side: pick("side") || "all",
        availability: pick("availability") || "all",
        discounted: pick("discounted") === "1",
        sort: pick("sort") || "bestseller",
      }}
    />
  );
}
