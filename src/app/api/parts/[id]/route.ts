import { NextResponse, type NextRequest } from "next/server";
import { getPartById, listParts } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "شناسه محصول نامعتبر است" }, { status: 400 });
  }
  const part = getPartById(id, false);
  if (!part) {
    return NextResponse.json({ error: "محصول یافت نشد" }, { status: 404 });
  }
  const related = listParts({ category: part.category, limit: 8 }).filter(
    (p) => p.id !== part.id
  );
  return NextResponse.json({ part, related: related.slice(0, 4) });
}
