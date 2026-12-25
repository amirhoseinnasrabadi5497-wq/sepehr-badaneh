import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getPartById, listParts } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { partCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ("error" in auth) return auth.error;

  const sp = req.nextUrl.searchParams;
  const carIdRaw = sp.get("carId");
  const carId = carIdRaw ? Number(carIdRaw) : undefined;
  const category = sp.get("category") || undefined;
  const q = sp.get("q") || undefined;

  const parts = listParts({
    carId: carId && Number.isFinite(carId) ? carId : undefined,
    category,
    q,
    includeInactive: true,
    sort: "newest",
  });

  return NextResponse.json({ parts });
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است" }, { status: 400 });
  }

  const parsed = partCreateSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "اطلاعات قطعه معتبر نیست";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const d = parsed.data;
  const db = getDb();

  const carExists = db
    .prepare(`SELECT id, name_fa FROM cars WHERE id = ?`)
    .get(d.carId) as { id: number; name_fa: string } | undefined;
  if (!carExists) {
    return NextResponse.json({ error: "خودروی انتخاب‌شده یافت نشد" }, { status: 400 });
  }

  const compatSet = new Set<number>([d.carId, ...(d.compatibleCarIds ?? [])]);
  const gallery =
    d.galleryUrls && d.galleryUrls.length > 0 ? d.galleryUrls : [d.imageUrl];
  const now = new Date().toISOString();

  try {
    const result = db
      .prepare(
        `INSERT INTO parts
          (sku, car_id, category, name_fa, brand_origin, material_note, color_status, side,
           price_toman, discount_percent, stock_count, is_available, sold_count, image_url,
           compatible_car_ids, gallery_json, weight_kg, description, is_featured, is_active,
           created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        d.sku.toUpperCase(),
        d.carId,
        d.category,
        d.nameFa,
        d.brandOrigin,
        d.materialNote,
        d.colorStatus,
        d.side,
        d.priceToman,
        d.discountPercent,
        d.stockCount,
        d.isAvailable ? 1 : 0,
        d.soldCount,
        d.imageUrl,
        Array.from(compatSet).join(","),
        JSON.stringify(gallery),
        d.weightKg ?? 0,
        d.description,
        d.isFeatured ? 1 : 0,
        d.isActive ? 1 : 0,
        now,
        now
      );

    const newId = Number(result.lastInsertRowid);
    writeAuditLog({
      actorUsername: auth.session.user.username,
      action: "PART_CREATE",
      targetType: "part",
      targetId: String(newId),
      summary: `افزودن «${d.nameFa}» (${d.sku.toUpperCase()}) برای ${carExists.name_fa} | قیمت: ${d.priceToman}`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ part: getPartById(newId, true) }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("UNIQUE")) {
      return NextResponse.json({ error: "کد فنی (SKU) تکراری است" }, { status: 409 });
    }
    console.error("Create part failed:", err);
    return NextResponse.json({ error: "خطا در ثبت قطعه" }, { status: 500 });
  }
}
