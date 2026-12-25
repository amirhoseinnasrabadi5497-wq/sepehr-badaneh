import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getPartById } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { partPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "شناسه قطعه نامعتبر است" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است" }, { status: 400 });
  }

  const parsed = partPatchSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "مقادیر نامعتبر هستند";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const existing = getPartById(id, true);
  if (!existing) {
    return NextResponse.json({ error: "قطعه یافت نشد" }, { status: 404 });
  }

  const d = parsed.data;
  const updates: string[] = [];
  const args: (string | number)[] = [];
  const changes: string[] = [];

  if (d.sku !== undefined) {
    updates.push("sku = ?");
    args.push(d.sku.toUpperCase());
    changes.push(`SKU:${d.sku.toUpperCase()}`);
  }
  const db = getDb();
  if (d.carId !== undefined) {
    const carOk = db.prepare(`SELECT id FROM cars WHERE id = ?`).get(d.carId);
    if (!carOk) {
      return NextResponse.json({ error: "خودروی انتخاب‌شده یافت نشد" }, { status: 400 });
    }
    updates.push("car_id = ?");
    args.push(d.carId);
  }
  if (d.compatibleCarIds !== undefined) {
    const set = new Set<number>([d.carId ?? existing.carId, ...d.compatibleCarIds]);
    updates.push("compatible_car_ids = ?");
    args.push(Array.from(set).join(","));
  }
  if (d.category !== undefined) {
    updates.push("category = ?");
    args.push(d.category);
  }
  if (d.nameFa !== undefined) {
    updates.push("name_fa = ?");
    args.push(d.nameFa);
  }
  if (d.brandOrigin !== undefined) {
    updates.push("brand_origin = ?");
    args.push(d.brandOrigin);
  }
  if (d.materialNote !== undefined) {
    updates.push("material_note = ?");
    args.push(d.materialNote);
  }
  if (d.colorStatus !== undefined) {
    updates.push("color_status = ?");
    args.push(d.colorStatus);
  }
  if (d.side !== undefined) {
    updates.push("side = ?");
    args.push(d.side);
  }
  if (d.priceToman !== undefined) {
    updates.push("price_toman = ?");
    args.push(d.priceToman);
    changes.push(`قیمت:${existing.priceToman}->${d.priceToman}`);
  }
  if (d.discountPercent !== undefined) {
    updates.push("discount_percent = ?");
    args.push(d.discountPercent);
    changes.push(`تخفیف:${d.discountPercent}%`);
  }
  if (d.stockCount !== undefined) {
    updates.push("stock_count = ?");
    args.push(d.stockCount);
    changes.push(`انبار:${existing.stockCount}->${d.stockCount}`);
  }
  if (d.isAvailable !== undefined) {
    updates.push("is_available = ?");
    args.push(d.isAvailable ? 1 : 0);
    changes.push(d.isAvailable ? "موجود" : "ناموجود");
  }
  if (d.soldCount !== undefined) {
    updates.push("sold_count = ?");
    args.push(d.soldCount);
  }
  if (d.imageUrl !== undefined) {
    updates.push("image_url = ?");
    args.push(d.imageUrl);
  }
  if (d.galleryUrls !== undefined) {
    updates.push("gallery_json = ?");
    args.push(JSON.stringify(d.galleryUrls));
  }
  if (d.weightKg !== undefined) {
    updates.push("weight_kg = ?");
    args.push(d.weightKg);
  }
  if (d.description !== undefined) {
    updates.push("description = ?");
    args.push(d.description);
  }
  if (d.isFeatured !== undefined) {
    updates.push("is_featured = ?");
    args.push(d.isFeatured ? 1 : 0);
  }
  if (d.isActive !== undefined) {
    updates.push("is_active = ?");
    args.push(d.isActive ? 1 : 0);
    changes.push(d.isActive ? "منتشر" : "پیش‌نویس");
  }

  if (updates.length === 0) {
    return NextResponse.json({ part: existing });
  }

  updates.push("updated_at = ?");
  args.push(new Date().toISOString(), id);

  try {
    db.prepare(`UPDATE parts SET ${updates.join(", ")} WHERE id = ?`).run(...args);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("UNIQUE")) {
      return NextResponse.json({ error: "کد فنی تکراری است" }, { status: 409 });
    }
    return NextResponse.json({ error: "ویرایش انجام نشد" }, { status: 500 });
  }

  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "PART_UPDATE",
    targetType: "part",
    targetId: String(id),
    summary: `ویرایش «${existing.nameFa}» | ${changes.join("، ") || "بروزرسانی مشخصات"}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ part: getPartById(id, true) });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "شناسه نامعتبر است" }, { status: 400 });
  }

  const existing = getPartById(id, true);
  if (!existing) {
    return NextResponse.json({ error: "قطعه یافت نشد" }, { status: 404 });
  }

  const db = getDb();
  db.prepare(`DELETE FROM parts WHERE id = ?`).run(id);

  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "PART_DELETE",
    targetType: "part",
    targetId: String(id),
    summary: `حذف قطعه «${existing.nameFa}» (${existing.sku})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
