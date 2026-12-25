import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getPartEffectivePricing } from "@/lib/catalog";
import { requireVerifiedCustomer } from "@/lib/customer-auth";
import { getDb } from "@/lib/db";
import { normalizePersianDigitsToAscii } from "@/lib/security";
import { orderCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_ORDERS_PER_10_MIN = 5;

export async function POST(req: NextRequest) {
  // Require verified customer session + same-origin + CSRF token before order creation.
  const auth = requireVerifiedCustomer(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const customerId = auth.session.customer.id;
  // Always bind ownership to the verified session's canonical phone; ignore any client-supplied phone/customerId claim.
  const verifiedPhone = auth.session.customer.phone;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "بدنه درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = orderCreateSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "اطلاعات سفارش ناقص است";
    return NextResponse.json({ error: msg }, { status: 400, headers: NO_STORE });
  }

  const data = parsed.data;
  const postalCode = normalizePersianDigitsToAscii(data.postalCode ?? "");
  const db = getDb();

  const qtyByPartId = new Map<number, number>();
  for (const item of data.items) {
    qtyByPartId.set(
      item.partId,
      Math.min(20, (qtyByPartId.get(item.partId) ?? 0) + item.quantity)
    );
  }

  try {
    db.exec("BEGIN IMMEDIATE");

    const windowStart = new Date(Date.now() - 10 * 60_000).toISOString();
    const recentOrderCnt = db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM orders WHERE customer_id = ? AND created_at >= ?`
      )
      .get(customerId, windowStart) as { cnt: number };

    if ((recentOrderCnt?.cnt ?? 0) >= MAX_ORDERS_PER_10_MIN) {
      db.exec("ROLLBACK");
      return NextResponse.json(
        { error: "تعداد سفارش‌های ثبت‌شده در دقایق اخیر زیاد است. کمی بعد دوباره تلاش کنید." },
        { status: 429, headers: NO_STORE }
      );
    }

    const allOutRow = db
      .prepare(`SELECT value FROM store_settings WHERE key = 'all_out_of_stock'`)
      .get() as { value: string } | undefined;
    if (allOutRow?.value === "1") {
      db.exec("ROLLBACK");
      return NextResponse.json(
        { error: "در حال حاضر همه محصولات توسط مدیر ناموجود شده‌اند و ثبت سفارش ممکن نیست" },
        { status: 409, headers: NO_STORE }
      );
    }

    let subtotal = 0;
    let totalDiscount = 0;
    let total = 0;

    const preparedLines: {
      partId: number;
      partName: string;
      carName: string;
      sku: string;
      unitPrice: number;
      discountPercent: number;
      finalUnitPrice: number;
      quantity: number;
      lineTotal: number;
    }[] = [];

    const updateStock = db.prepare(
      `UPDATE parts
       SET stock_count = stock_count - ?,
           sold_count = sold_count + ?,
           updated_at = ?
       WHERE id = ? AND stock_count >= ? AND is_available = 1`
    );

    const now = new Date().toISOString();

    for (const [partId, qty] of qtyByPartId.entries()) {
      const part = getPartEffectivePricing(partId);
      if (!part || !part.isActive) {
        db.exec("ROLLBACK");
        return NextResponse.json(
          { error: "یکی از قطعات انتخابی در کاتالوگ فعال نیست" },
          { status: 400, headers: NO_STORE }
        );
      }

      if (!part.isAvailable) {
        db.exec("ROLLBACK");
        return NextResponse.json(
          { error: `قطعه «${part.nameFa}» در حال حاضر ناموجود شده و قابل خرید نیست` },
          { status: 409, headers: NO_STORE }
        );
      }

      if (part.stockCount < qty) {
        db.exec("ROLLBACK");
        return NextResponse.json(
          {
            error: `موجودی «${part.nameFa}» کافی نیست (موجودی فعلی: ${part.stockCount})`,
          },
          { status: 409, headers: NO_STORE }
        );
      }

      const lineSub = part.unitPriceToman * qty;
      const lineTotal = part.finalUnitPriceToman * qty;
      subtotal += lineSub;
      totalDiscount += Math.max(0, lineSub - lineTotal);
      total += lineTotal;

      const updated = updateStock.run(qty, qty, now, partId, qty);
      if (Number(updated.changes) !== 1) {
        db.exec("ROLLBACK");
        return NextResponse.json(
          { error: `امکان کسر موجودی «${part.nameFa}» وجود ندارد` },
          { status: 409, headers: NO_STORE }
        );
      }

      preparedLines.push({
        partId,
        partName: part.nameFa,
        carName: part.carNameFa,
        sku: part.sku,
        unitPrice: part.unitPriceToman,
        discountPercent: part.discountPercent,
        finalUnitPrice: part.finalUnitPriceToman,
        quantity: qty,
        lineTotal,
      });
    }

    let orderStatus = "registered";
    let paymentStatus = "pending";
    if (data.paymentMethod === "online_demo") {
      if (data.simulatePaid) {
        orderStatus = "reviewing";
        paymentStatus = "simulated_paid";
      } else {
        orderStatus = "pending_payment";
        paymentStatus = "pending";
      }
    } else if (data.paymentMethod === "card_to_card") {
      if (data.receiptImageUrl) {
        orderStatus = "reviewing";
        paymentStatus = "receipt_uploaded";
      } else {
        orderStatus = "pending_payment";
        paymentStatus = "pending";
      }
    } else {
      orderStatus = "registered";
      paymentStatus = "awaiting_call";
    }

    const trackingCode = `SB-${crypto.randomBytes(3).toString("hex").toUpperCase()}-${Date.now()
      .toString()
      .slice(-4)}`;

    const orderInsert = db
      .prepare(
        `INSERT INTO orders
          (customer_id, tracking_code, customer_name, customer_phone, province, city, address,
           postal_code, note, shipping_method, shipping_status, payment_method,
           payment_status, receipt_image_url, subtotal_toman, discount_toman,
           total_toman, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        customerId,
        trackingCode,
        data.customerName,
        verifiedPhone,
        data.province ?? "",
        data.city,
        data.address,
        postalCode,
        data.note ?? "",
        data.shippingMethod,
        data.paymentMethod,
        paymentStatus,
        data.receiptImageUrl ?? "",
        subtotal,
        totalDiscount,
        total,
        orderStatus,
        now
      );

    const orderId = Number(orderInsert.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items
        (order_id, part_id, part_name, car_name, sku, unit_price_toman,
         discount_percent, final_unit_price_toman, quantity, line_total_toman)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const line of preparedLines) {
      insertItem.run(
        orderId,
        line.partId,
        line.partName,
        line.carName,
        line.sku,
        line.unitPrice,
        line.discountPercent,
        line.finalUnitPrice,
        line.quantity,
        line.lineTotal
      );
    }

    db.exec("COMMIT");

    return NextResponse.json(
      {
        order: {
          trackingCode,
          subtotalToman: subtotal,
          discountToman: totalDiscount,
          totalToman: total,
          status: orderStatus,
          paymentMethod: data.paymentMethod,
          paymentStatus,
          shippingMethod: data.shippingMethod,
        },
      },
      { status: 201, headers: NO_STORE }
    );
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore if already ended
    }
    console.error("Order creation failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json(
      { error: "ثبت سفارش انجام نشد. دوباره تلاش کنید." },
      { status: 500, headers: NO_STORE }
    );
  }
}
