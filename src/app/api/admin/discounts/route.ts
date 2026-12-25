import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { listDiscounts } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { discountCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ("error" in auth) return auth.error;
  return NextResponse.json({ discounts: listDiscounts() });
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

  const parsed = discountCreateSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "اطلاعات تخفیف نامعتبر است";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const d = parsed.data;
  const db = getDb();

  // Safety guard: fixed discounts cannot exceed the lowest targeted part price
  if (d.type === "fixed") {
    let minRow: { min_price: number | null } | undefined;
    if ((d.scope === "product" || d.scope === "group") && d.targetPartIds.length > 0) {
      const placeholders = d.targetPartIds.map(() => "?").join(",");
      minRow = db
        .prepare(`SELECT MIN(price_toman) AS min_price FROM parts WHERE id IN (${placeholders})`)
        .get(...d.targetPartIds) as { min_price: number | null };
    } else if (d.scope === "category" && d.targetCategory) {
      minRow = db
        .prepare(`SELECT MIN(price_toman) AS min_price FROM parts WHERE category = ?`)
        .get(d.targetCategory) as { min_price: number | null };
    } else if (d.scope === "all") {
      minRow = db
        .prepare(`SELECT MIN(price_toman) AS min_price FROM parts`)
        .get() as { min_price: number | null };
    }
    if (minRow?.min_price !== null && minRow?.min_price !== undefined && d.value >= minRow.min_price) {
      return NextResponse.json(
        { error: "مبلغ تخفیف نمی‌تواند مساوی یا بیشتر از قیمت اصلی کمترین محصول هدف باشد" },
        { status: 400 }
      );
    }
  }

  const now = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO discounts
        (title, type, value, scope, target_category, target_part_ids, starts_at, expires_at, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.title,
      d.type,
      d.value,
      d.scope,
      d.scope === "category" ? d.targetCategory ?? null : null,
      JSON.stringify(d.targetPartIds ?? []),
      d.startsAt || null,
      d.expiresAt || null,
      d.isActive ? 1 : 0,
      now,
      now
    );

  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "DISCOUNT_CREATE",
    targetType: "discount",
    targetId: String(res.lastInsertRowid),
    summary: `ایجاد تخفیف «${d.title}» (${d.type === "percent" ? `${d.value}%` : `${d.value} تومان`})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ discounts: listDiscounts() }, { status: 201 });
}
