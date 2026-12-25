import { notFound } from "next/navigation";
import { getCarBySlug, listParts } from "@/lib/catalog";
import { CarPageClient } from "@/components/CarPageClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function CarDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const car = getCarBySlug(slug);
  if (!car) notFound();

  const parts = listParts({ carSlug: slug, sort: "bestseller" });
  return <CarPageClient initialCar={car} initialParts={parts} />;
}
