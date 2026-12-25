import { getStoreSettings, getStoreSummary, listCars, listParts } from "@/lib/catalog";
import { StorefrontClient } from "@/components/StorefrontClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function HomePage() {
  const cars = listCars(false);
  const parts = listParts({ sort: "bestseller" });
  const stats = getStoreSummary();
  const settings = getStoreSettings();

  return (
    <StorefrontClient
      initialCars={cars}
      initialParts={parts}
      initialStats={stats}
      settings={settings}
    />
  );
}
