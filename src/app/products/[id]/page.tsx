import { notFound } from "next/navigation";
import { getPartById, getStoreSettings, listCars, listParts } from "@/lib/catalog";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const part = getPartById(id, false);
  if (!part) notFound();

  const cars = listCars(false);
  const compatibleCars = cars.filter((c) => part.compatibleCarIds.includes(c.id));
  const related = listParts({ category: part.category, sort: "bestseller" })
    .filter((p) => p.id !== part.id)
    .slice(0, 4);
  const settings = getStoreSettings();

  return (
    <ProductDetailClient
      part={part}
      compatibleCars={compatibleCars}
      related={related}
      settings={settings}
    />
  );
}
