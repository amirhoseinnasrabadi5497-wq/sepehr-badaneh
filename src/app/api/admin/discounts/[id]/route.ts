import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { listDiscounts } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { discountPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "شناسه تخفیف نامعتبر است" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است" }, { status: 400 });
  }

  const parsed = discountPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "مقادیر نامعتبر است" }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare(`SELECT id, type, value, starts_at, expires_at FROM discounts WHERE id = ?`)
    .get(id) as
    | { id: number; type: string; value: number; starts_at: string | null; expires_at: string | null }
    | undefined;
  if (!existing) {
    return NextResponse.json({ error: "کمپین تخفیف یافت نشد" }, { status: 404 });
  }

  const d = parsed.data;
  const effectiveType = d.type ?? existing.type;
  const effectiveValue = d.value ?? existing.value;
  if (effectiveType === "percent" && effectiveValue > 95) {
    return NextResponse.json({ error: "حداکثر تخفیف درصدی ۹۵٪ است" }, { status: 400 });
  }
  if (effectiveType === "fixed" && effectiveValue < 1_000) {
    return NextResponse.json({ error: "تخفیف مبلغی باید حداقل ۱٬۰۰۰ تومان باشد" }, { status: 400 });
  }

  const effectiveStart = d.startsAt !== undefined ? d.startsAt : existing.starts_at;
  const effectiveEnd = d.expiresAt !== undefined ? d.expiresAt : existing.expires_at;
  if (effectiveStart && effectiveEnd && new Date(effectiveEnd) <= new Date(effectiveStart)) {
    return NextResponse.json({ error: "تاریخ پایان باید بعد از تاریخ شروع باشد" }, { status: 400 });
  }

  const updates: string[] = [];
  const args: (string | number | null)[] = [];

  if (d.title !== undefined) {
    updates.push("title = ?");
    args.push(d.title);
  }
  if (d.type !== undefined) {
    updates.push("type = ?");
    args.push(d.type);
  }
  if (d.value !== undefined) {
    updates.push("value = ?");
    args.push(d.value);
  }
  if (d.scope !== undefined) {
    updates.push("scope = ?");
    args.push(d.scope);
  }
  if (d.targetCategory !== undefined) {
    updates.push("target_category = ?");
    args.push(d.targetCategory);
  }
  if (d.targetPartIds !== undefined) {
    updates.push("target_part_ids = ?");
    args.push(JSON.stringify(d.targetPartIds));
  }
  if (d.startsAt !== undefined) {
    updates.push("starts_at = ?");
    args.push(d.startsAt || null);
  }
  if (d.expiresAt !== undefined) {
    updates.push("expires_at = ?");
    args.push(d.expiresAt || null);
  }
  if (d.isActive !== undefined) {
    updates.push("is_active = ?");
    args.push(d.isActive ? 1 : 0);
  }

  if (updates.length > 0) {
    updates.push("updated_at = ?");
    args.push(new Date().toISOString(), id);
    db.prepare(`UPDATE discounts SET ${updates.join(", ")} WHERE id = ?`).run(...args);

    writeAuditLog({
      actorUsername: auth.session.user.username,
      action: "DISCOUNT_UPDATE",
      targetType: "discount",
      targetId: String(id),
      summary: `ویرایش کمپین تخفیف #${id}`,
      ipAddress: getClientIp(req),
    });
  }

  return NextResponse.json({ discounts: listDiscounts() });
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

  const db = getDb();
  const res = db.prepare(`DELETE FROM discounts WHERE id = ?`).run(id);
  if (Number(res.changes) === 0) {
    return NextResponse.json({ error: "تخفیف یافت نشد" }, { status: 404 });
  }

  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "DISCOUNT_DELETE",
    targetType: "discount",
    targetId: String(id),
    summary: `حذف کمپین تخفیف #${id}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, discounts: listDiscounts() });
}
