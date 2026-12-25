import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { orderStatusPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "شناسه نامعتبر است" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است" }, { status: 400 });
  }

  const parsed = orderStatusPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "وضعیت نامعتبر است" }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const updates: string[] = [];
  const args: (string | number)[] = [];
  const summaryParts: string[] = [];

  try {
    db.exec("BEGIN IMMEDIATE");
    const existing = db
      .prepare(`SELECT id, status FROM orders WHERE id = ?`)
      .get(id) as { id: number; status: string } | undefined;
    if (!existing) {
      db.exec("ROLLBACK");
      return NextResponse.json({ error: "سفارش یافت نشد" }, { status: 404 });
    }

    if (parsed.data.status !== undefined) {
      const nextStatus = parsed.data.status;
      const wasCancelled = existing.status === "cancelled";
      const willCancel = nextStatus === "cancelled";

      if (!wasCancelled && willCancel) {
        // Restore stock atomically and roll back sold_count when cancelling
        const items = db
          .prepare(`SELECT part_id, quantity FROM order_items WHERE order_id = ?`)
          .all(id) as { part_id: number | null; quantity: number }[];
        const restore = db.prepare(
          `UPDATE parts
           SET stock_count = stock_count + ?,
               sold_count = MAX(0, sold_count - ?),
               updated_at = ?
           WHERE id = ?`
        );
        for (const it of items) {
          if (it.part_id) restore.run(it.quantity, it.quantity, now, it.part_id);
        }
        summaryParts.push("موجودی بازگردانده شد");
      } else if (wasCancelled && !willCancel) {
        const items = db
          .prepare(`SELECT part_id, part_name, quantity FROM order_items WHERE order_id = ?`)
          .all(id) as { part_id: number | null; part_name: string; quantity: number }[];
        const deduct = db.prepare(
          `UPDATE parts
           SET stock_count = stock_count - ?,
               sold_count = sold_count + ?,
               updated_at = ?
           WHERE id = ? AND stock_count >= ?`
        );
        for (const it of items) {
          if (!it.part_id) continue;
          const r = deduct.run(it.quantity, it.quantity, now, it.part_id, it.quantity);
          if (Number(r.changes) !== 1) {
            db.exec("ROLLBACK");
            return NextResponse.json(
              { error: `موجودی «${it.part_name}» برای فعال‌سازی مجدد سفارش کافی نیست` },
              { status: 409 }
            );
          }
        }
      }

      updates.push("status = ?");
      args.push(nextStatus);
      summaryParts.push(`وضعیت:${existing.status}->${nextStatus}`);
    }
    if (parsed.data.paymentStatus !== undefined) {
      updates.push("payment_status = ?");
      args.push(parsed.data.paymentStatus);
      summaryParts.push(`پرداخت:${parsed.data.paymentStatus}`);
    }
    if (parsed.data.shippingStatus !== undefined) {
      updates.push("shipping_status = ?");
      args.push(parsed.data.shippingStatus);
      summaryParts.push(`ارسال:${parsed.data.shippingStatus}`);
    }

    if (updates.length > 0) {
      args.push(id);
      db.prepare(`UPDATE orders SET ${updates.join(", ")} WHERE id = ?`).run(...args);
    }
    db.exec("COMMIT");
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore
    }
    console.error("Order status update failed:", err);
    return NextResponse.json({ error: "خطا در بروزرسانی سفارش" }, { status: 500 });
  }

  if (updates.length > 0) {
    writeAuditLog({
      actorUsername: auth.session.user.username,
      action: "ORDER_STATUS",
      targetType: "order",
      targetId: String(id),
      summary: `بروزرسانی سفارش #${id} | ${summaryParts.join("، ")}`,
      ipAddress: getClientIp(req),
    });
  }

  return NextResponse.json({ ok: true });
}
