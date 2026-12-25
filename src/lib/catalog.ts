import { getDb } from "./db";
import { calcFinalPrice } from "./format";
import type {
  AuditLog,
  Car,
  CustomerSummary,
  DiscountCampaign,
  DiscountScope,
  DiscountType,
  Order,
  OrderItem,
  OrderStatus,
  Part,
  PartCategory,
  PaymentMethod,
  PaymentStatus,
  ShippingMethod,
  ShippingStatus,
  StoreSettings,
} from "./types";

interface CarDbRow {
  id: number;
  slug: string;
  name_fa: string;
  name_en: string;
  manufacturer: string;
  body_style: string;
  years: string;
  tagline: string;
  image_url: string;
  accent_color: string;
  sort_order: number;
  is_active: number;
  part_count?: number;
  in_stock_count?: number;
}

interface PartDbRow {
  id: number;
  sku: string;
  car_id: number;
  car_slug?: string;
  car_name_fa?: string;
  car_manufacturer?: string;
  compatible_car_ids?: string;
  category: string;
  name_fa: string;
  brand_origin: string;
  material_note: string;
  color_status: string;
  side: string;
  price_toman: number;
  discount_percent: number;
  stock_count: number;
  is_available?: number;
  sold_count: number;
  image_url: string;
  gallery_json?: string;
  weight_kg?: number;
  description: string;
  is_featured: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface DiscountDbRow {
  id: number;
  title: string;
  type: string;
  value: number;
  scope: string;
  target_category: string | null;
  target_part_ids: string;
  starts_at: string | null;
  expires_at: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

function parseJsonArray<T>(raw: string | undefined | null, fallback: T[] = []): T[] {
  if (!raw) return fallback;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function parseCarIds(raw: string | undefined | null, primaryCarId: number): number[] {
  const set = new Set<number>([primaryCarId]);
  if (raw) {
    for (const piece of raw.split(",")) {
      const n = Number(piece.trim());
      if (Number.isInteger(n) && n > 0) set.add(n);
    }
  }
  return Array.from(set);
}

function mapCar(row: CarDbRow): Car {
  return {
    id: row.id,
    slug: row.slug,
    nameFa: row.name_fa,
    nameEn: row.name_en,
    manufacturer: row.manufacturer,
    bodyStyle: row.body_style,
    years: row.years,
    tagline: row.tagline,
    imageUrl: row.image_url,
    accentColor: row.accent_color,
    sortOrder: row.sort_order,
    isActive: row.is_active === 1,
    partCount: row.part_count ?? 0,
    inStockCount: row.in_stock_count ?? 0,
  };
}

function mapDiscount(row: DiscountDbRow): DiscountCampaign {
  return {
    id: row.id,
    title: row.title,
    type: (row.type === "fixed" ? "fixed" : "percent") as DiscountType,
    value: row.value,
    scope: row.scope as DiscountScope,
    targetCategory: row.target_category as PartCategory | null,
    targetPartIds: parseJsonArray<number>(row.target_part_ids, []).filter(
      (n) => Number.isInteger(n) && n > 0
    ),
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listDiscounts(): DiscountCampaign[] {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM discounts ORDER BY is_active DESC, id DESC`)
    .all() as unknown as DiscountDbRow[];
  return rows.map(mapDiscount);
}

function isCampaignLive(d: DiscountCampaign, nowMs: number): boolean {
  if (!d.isActive) return false;
  if (d.startsAt) {
    const startMs = Date.parse(d.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (d.expiresAt) {
    const endMs = Date.parse(d.expiresAt);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

function campaignAppliesToPart(d: DiscountCampaign, partId: number, category: string): boolean {
  if (d.scope === "all") return true;
  if (d.scope === "category") return d.targetCategory === category;
  if (d.scope === "product" || d.scope === "group") {
    return d.targetPartIds.includes(partId);
  }
  return false;
}

function computeDiscountForPart(
  priceToman: number,
  basePercent: number,
  partId: number,
  category: string,
  liveCampaigns: DiscountCampaign[]
): {
  discountPercent: number;
  discountAmountToman: number;
  finalPriceToman: number;
  discountExpiresAt: string | null;
  discountCampaignTitle: string | null;
} {
  let bestFinal = calcFinalPrice(priceToman, basePercent);
  let bestAmount = Math.max(0, priceToman - bestFinal);
  let bestPercent = basePercent;
  let expiresAt: string | null = null;
  let campaignTitle: string | null = null;

  for (const camp of liveCampaigns) {
    if (!campaignAppliesToPart(camp, partId, category)) continue;
    let candAmount = 0;
    if (camp.type === "percent") {
      candAmount = Math.round((priceToman * Math.min(95, Math.max(0, camp.value))) / 100);
    } else {
      // Never allow discount greater than or equal to original price
      candAmount = Math.min(Math.max(0, priceToman - 1_000), Math.max(0, camp.value));
    }
    if (candAmount >= priceToman) continue;
    if (candAmount > bestAmount) {
      bestAmount = candAmount;
      bestFinal = Math.max(1_000, priceToman - candAmount);
      bestPercent = Math.round((bestAmount / Math.max(1, priceToman)) * 100);
      expiresAt = camp.expiresAt;
      campaignTitle = camp.title;
    }
  }

  return {
    discountPercent: bestPercent,
    discountAmountToman: bestAmount,
    finalPriceToman: bestFinal,
    discountExpiresAt: expiresAt,
    discountCampaignTitle: campaignTitle,
  };
}

function getCarsMetaMap(): Map<number, { nameFa: string; slug: string }> {
  const db = getDb();
  const rows = db
    .prepare(`SELECT id, name_fa, slug FROM cars`)
    .all() as unknown as { id: number; name_fa: string; slug: string }[];
  const map = new Map<number, { nameFa: string; slug: string }>();
  for (const r of rows) {
    map.set(r.id, { nameFa: r.name_fa, slug: r.slug });
  }
  return map;
}

export function mapPart(
  row: PartDbRow,
  liveCampaigns: DiscountCampaign[] = [],
  carMap?: Map<number, { nameFa: string; slug: string }>,
  allOut = false
): Part {
  const compatIds = parseCarIds(row.compatible_car_ids, row.car_id);
  const compatibleCarNames = carMap
    ? compatIds.map((id) => carMap.get(id)?.nameFa).filter((v): v is string => Boolean(v))
    : row.car_name_fa
    ? [row.car_name_fa]
    : [];
  const compatibleCarSlugs = carMap
    ? compatIds.map((id) => carMap.get(id)?.slug).filter((v): v is string => Boolean(v))
    : row.car_slug
    ? [row.car_slug]
    : [];

  const pricing = computeDiscountForPart(
    row.price_toman,
    row.discount_percent,
    row.id,
    row.category,
    liveCampaigns
  );

  const rowAvailable = row.is_available === undefined ? true : row.is_available === 1;
  const gallery = parseJsonArray<string>(row.gallery_json, []).filter(
    (u) => typeof u === "string" && u.trim().length > 0
  );

  return {
    id: row.id,
    sku: row.sku,
    carId: row.car_id,
    carSlug: row.car_slug,
    carNameFa: row.car_name_fa,
    carManufacturer: row.car_manufacturer,
    compatibleCarIds: compatIds,
    compatibleCarNames,
    compatibleCarSlugs,
    category: row.category as PartCategory,
    nameFa: row.name_fa,
    brandOrigin: row.brand_origin,
    materialNote: row.material_note,
    colorStatus: row.color_status,
    side: row.side,
    priceToman: row.price_toman,
    discountPercent: pricing.discountPercent,
    discountAmountToman: pricing.discountAmountToman,
    discountExpiresAt: pricing.discountExpiresAt,
    discountCampaignTitle: pricing.discountCampaignTitle,
    finalPriceToman: pricing.finalPriceToman,
    stockCount: row.stock_count,
    isAvailable: allOut ? false : rowAvailable,
    soldCount: row.sold_count,
    imageUrl: row.image_url,
    galleryUrls: gallery.length > 0 ? gallery : [row.image_url],
    weightKg: Number(row.weight_kg ?? 0),
    description: row.description,
    isFeatured: row.is_featured === 1,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getAllOutOfStock(): boolean {
  const db = getDb();
  const row = db
    .prepare(`SELECT value FROM store_settings WHERE key = 'all_out_of_stock'`)
    .get() as { value: string } | undefined;
  return row?.value === "1";
}

export function setAllOutOfStock(enabled: boolean): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO store_settings (key, value, updated_at)
     VALUES ('all_out_of_stock', ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`
  ).run(enabled ? "1" : "0", new Date().toISOString());
}

export function getStoreSettings(): StoreSettings {
  const db = getDb();
  const rows = db
    .prepare(`SELECT key, value FROM store_settings`)
    .all() as unknown as { key: string; value: string }[];
  const m = new Map(rows.map((r) => [r.key, r.value]));
  return {
    allOutOfStock: m.get("all_out_of_stock") === "1",
    storeName: m.get("store_name") ?? "سپهر بدنه",
    storeTagline: m.get("store_tagline") ?? "مرجع تخصصی قطعات بدنه و ظاهری خودروهای ایرانی",
    announcementText:
      m.get("announcement_text") ??
      "نسخه نمایشی کاتالوگ قطعات بدنه · قیمت‌ها و موجودی‌ها صرفاً آزمایشی هستند",
    contactPhone: m.get("contact_phone") ?? "021-33990000",
    contactAddress: m.get("contact_address") ?? "تهران، بازار لوازم یدکی (آدرس نمایشی)",
    contactHours: m.get("contact_hours") ?? "شنبه تا پنج‌شنبه · ۹ تا ۱۹",
    cardNumberDemo: m.get("card_number_demo") ?? "6037-9970-0000-0000",
    cardHolderDemo: m.get("card_holder_demo") ?? "فروشگاه نمایشی سپهر بدنه",
    shippingNote:
      m.get("shipping_note") ??
      "ارسال قطعات بدنه با بسته‌بندی حباب‌دار و باربری تخصصی یا تیپاکس انجام می‌شود.",
  };
}

export function updateStoreSettings(patch: Partial<StoreSettings>): StoreSettings {
  const db = getDb();
  const now = new Date().toISOString();
  const pairs: [string, string | undefined][] = [
    ["all_out_of_stock", patch.allOutOfStock === undefined ? undefined : patch.allOutOfStock ? "1" : "0"],
    ["store_name", patch.storeName],
    ["store_tagline", patch.storeTagline],
    ["announcement_text", patch.announcementText],
    ["contact_phone", patch.contactPhone],
    ["contact_address", patch.contactAddress],
    ["contact_hours", patch.contactHours],
    ["card_number_demo", patch.cardNumberDemo],
    ["card_holder_demo", patch.cardHolderDemo],
    ["shipping_note", patch.shippingNote],
  ];

  const stmt = db.prepare(
    `INSERT INTO store_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`
  );
  for (const [k, v] of pairs) {
    if (v !== undefined) stmt.run(k, v, now);
  }
  return getStoreSettings();
}

export function bulkUpdateAvailability(
  action: "unavailable_all" | "restore_all" | "unavailable_selected" | "restore_selected",
  partIds: number[] = []
): { affectedCount: number } {
  const db = getDb();
  const now = new Date().toISOString();

  if (action === "unavailable_all") {
    // Leaves stock_count intact and never deletes products!
    const res = db
      .prepare(`UPDATE parts SET is_available = 0, updated_at = ? WHERE is_available != 0`)
      .run(now);
    const totalRes = db.prepare(`SELECT COUNT(*) AS cnt FROM parts`).get() as { cnt: number };
    setAllOutOfStock(true);
    return { affectedCount: Math.max(Number(res.changes), totalRes.cnt) };
  }

  if (action === "restore_all") {
    const res = db
      .prepare(`UPDATE parts SET is_available = 1, updated_at = ? WHERE is_available != 1`)
      .run(now);
    const totalRes = db.prepare(`SELECT COUNT(*) AS cnt FROM parts`).get() as { cnt: number };
    setAllOutOfStock(false);
    return { affectedCount: Math.max(Number(res.changes), totalRes.cnt) };
  }

  const cleanIds = Array.from(new Set(partIds.filter((id) => Number.isInteger(id) && id > 0)));
  if (cleanIds.length === 0) return { affectedCount: 0 };

  const targetVal = action === "restore_selected" ? 1 : 0;
  const placeholders = cleanIds.map(() => "?").join(",");
  const res = db
    .prepare(`UPDATE parts SET is_available = ?, updated_at = ? WHERE id IN (${placeholders})`)
    .run(targetVal, now, ...cleanIds);

  if (targetVal === 1) {
    // Ensure global override isn't silently blocking restored items
    setAllOutOfStock(false);
  }

  return { affectedCount: Number(res.changes) };
}

export function listCars(includeInactive = false): Car[] {
  const db = getDb();
  const where = includeInactive ? "" : "WHERE c.is_active = 1";
  const allOut = !includeInactive && getAllOutOfStock();
  const cars = db
    .prepare(
      `SELECT c.* FROM cars c ${where} ORDER BY c.sort_order ASC, c.id ASC`
    )
    .all() as unknown as CarDbRow[];

  const allParts = db
    .prepare(`SELECT id, car_id, compatible_car_ids, stock_count, is_available, is_active FROM parts`)
    .all() as unknown as {
    id: number;
    car_id: number;
    compatible_car_ids: string;
    stock_count: number;
    is_available: number;
    is_active: number;
  }[];

  return cars.map((row) => {
    const car = mapCar(row);
    let partCount = 0;
    let inStockCount = 0;
    for (const p of allParts) {
      if (!includeInactive && p.is_active !== 1) continue;
      const compat = parseCarIds(p.compatible_car_ids, p.car_id);
      if (!compat.includes(row.id)) continue;
      partCount += 1;
      const avail = !allOut && p.is_available === 1 && p.stock_count > 0;
      if (avail) inStockCount += 1;
    }
    car.partCount = partCount;
    car.inStockCount = inStockCount;
    return car;
  });
}

export function getCarBySlug(slug: string): Car | null {
  const all = listCars(false);
  return all.find((c) => c.slug === slug) ?? null;
}

export interface ListPartsParams {
  carSlug?: string;
  carId?: number;
  manufacturer?: string;
  category?: string;
  side?: string;
  q?: string;
  discountedOnly?: boolean;
  inStockOnly?: boolean;
  availability?: "all" | "available" | "unavailable";
  minPrice?: number;
  maxPrice?: number;
  bestSeller?: boolean;
  sort?: "bestseller" | "price_asc" | "price_desc" | "discount" | "newest";
  limit?: number;
  includeInactive?: boolean;
}

export function listParts(params: ListPartsParams = {}): Part[] {
  const db = getDb();
  const allOut = !params.includeInactive && getAllOutOfStock();
  const nowMs = Date.now();
  const liveCampaigns = listDiscounts().filter((d) => isCampaignLive(d, nowMs));
  const carMap = getCarsMetaMap();

  const conditions: string[] = [];
  const args: (string | number)[] = [];

  if (!params.includeInactive) {
    conditions.push("p.is_active = 1", "c.is_active = 1");
  }
  if (params.category) {
    if (params.category === "accessories_group") {
      conditions.push("p.category IN ('trunk', 'foglamp', 'accessories')");
    } else {
      conditions.push("p.category = ?");
      args.push(params.category);
    }
  }
  if (params.q && params.q.trim().length > 0) {
    const like = `%${params.q.trim()}%`;
    conditions.push(
      "(p.name_fa LIKE ? OR p.sku LIKE ? OR p.brand_origin LIKE ? OR c.name_fa LIKE ? OR p.description LIKE ?)"
    );
    args.push(like, like, like, like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const rows = db
    .prepare(
      `SELECT
         p.*,
         c.slug AS car_slug,
         c.name_fa AS car_name_fa,
         c.manufacturer AS car_manufacturer
       FROM parts p
       JOIN cars c ON c.id = p.car_id
       ${where}`
    )
    .all(...args) as unknown as PartDbRow[];

  let mapped = rows.map((row) => mapPart(row, liveCampaigns, carMap, allOut));

  // Filter using explicit compatible cars & computed discounts/availability
  if (params.carSlug) {
    mapped = mapped.filter(
      (p) => p.carSlug === params.carSlug || p.compatibleCarSlugs.includes(params.carSlug!)
    );
  }
  if (params.carId) {
    mapped = mapped.filter((p) => p.compatibleCarIds.includes(params.carId!));
  }
  if (params.manufacturer && params.manufacturer !== "all") {
    mapped = mapped.filter((p) => p.carManufacturer === params.manufacturer);
  }
  if (params.side && params.side !== "all") {
    mapped = mapped.filter((p) => p.side.includes(params.side!));
  }
  if (params.discountedOnly) {
    mapped = mapped.filter((p) => p.discountAmountToman > 0);
  }
  if (params.inStockOnly || params.availability === "available") {
    mapped = mapped.filter((p) => p.isAvailable && p.stockCount > 0);
  } else if (params.availability === "unavailable") {
    mapped = mapped.filter((p) => !p.isAvailable || p.stockCount <= 0);
  }
  if (params.minPrice !== undefined && Number.isFinite(params.minPrice)) {
    mapped = mapped.filter((p) => p.finalPriceToman >= params.minPrice!);
  }
  if (params.maxPrice !== undefined && Number.isFinite(params.maxPrice)) {
    mapped = mapped.filter((p) => p.finalPriceToman <= params.maxPrice!);
  }
  if (params.bestSeller) {
    mapped = mapped.filter((p) => p.soldCount > 0);
  }

  switch (params.sort) {
    case "price_asc":
      mapped.sort((a, b) => a.finalPriceToman - b.finalPriceToman);
      break;
    case "price_desc":
      mapped.sort((a, b) => b.finalPriceToman - a.finalPriceToman);
      break;
    case "discount":
      mapped.sort((a, b) => b.discountPercent - a.discountPercent || b.soldCount - a.soldCount);
      break;
    case "newest":
      mapped.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
      break;
    default:
      mapped.sort((a, b) => b.soldCount - a.soldCount || Number(b.isFeatured) - Number(a.isFeatured));
  }

  if (params.limit) {
    return mapped.slice(0, Math.max(1, Math.min(200, Math.floor(params.limit))));
  }
  return mapped;
}

export function getPartById(id: number, includeInactive = false): Part | null {
  const db = getDb();
  const extra = includeInactive ? "" : "AND p.is_active = 1";
  const allOut = !includeInactive && getAllOutOfStock();
  const nowMs = Date.now();
  const liveCampaigns = listDiscounts().filter((d) => isCampaignLive(d, nowMs));
  const carMap = getCarsMetaMap();

  const row = db
    .prepare(
      `SELECT
         p.*,
         c.slug AS car_slug,
         c.name_fa AS car_name_fa,
         c.manufacturer AS car_manufacturer
       FROM parts p
       JOIN cars c ON c.id = p.car_id
       WHERE p.id = ? ${extra}`
    )
    .get(id) as unknown as PartDbRow | undefined;
  if (!row) return null;
  return mapPart(row, liveCampaigns, carMap, allOut);
}

export function getPartEffectivePricing(partId: number): {
  unitPriceToman: number;
  discountPercent: number;
  discountAmountToman: number;
  finalUnitPriceToman: number;
  isAvailable: boolean;
  stockCount: number;
  isActive: boolean;
  sku: string;
  nameFa: string;
  carNameFa: string;
} | null {
  const part = getPartById(partId, true);
  if (!part) return null;
  return {
    unitPriceToman: part.priceToman,
    discountPercent: part.discountPercent,
    discountAmountToman: part.discountAmountToman,
    finalUnitPriceToman: part.finalPriceToman,
    isAvailable: part.isAvailable && !getAllOutOfStock(),
    stockCount: part.stockCount,
    isActive: part.isActive,
    sku: part.sku,
    nameFa: part.nameFa,
    carNameFa: part.carNameFa ?? "",
  };
}

interface OrderDbRow {
  id: number;
  customer_id?: number | null;
  tracking_code: string;
  customer_name: string;
  customer_phone: string;
  province?: string;
  city: string;
  address: string;
  postal_code?: string;
  note: string;
  shipping_method?: string;
  shipping_status?: string;
  payment_method?: string;
  payment_status?: string;
  receipt_image_url?: string;
  subtotal_toman: number;
  discount_toman: number;
  total_toman: number;
  status: string;
  created_at: string;
}

function hydrateOrders(orders: OrderDbRow[]): Order[] {
  const db = getDb();
  const itemsStmt = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`);
  return orders.map((o) => {
    const rawItems = itemsStmt.all(o.id) as unknown as {
      id: number;
      order_id: number;
      part_id: number | null;
      part_name: string;
      car_name: string;
      sku: string;
      unit_price_toman: number;
      discount_percent: number;
      final_unit_price_toman: number;
      quantity: number;
      line_total_toman: number;
    }[];
    const items: OrderItem[] = rawItems.map((it) => ({
      id: it.id,
      orderId: it.order_id,
      partId: it.part_id,
      partName: it.part_name,
      carName: it.car_name,
      sku: it.sku,
      unitPriceToman: it.unit_price_toman,
      discountPercent: it.discount_percent,
      finalUnitPriceToman: it.final_unit_price_toman,
      quantity: it.quantity,
      lineTotalToman: it.line_total_toman,
    }));
    return {
      id: o.id,
      customerId: o.customer_id ?? null,
      trackingCode: o.tracking_code,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      province: o.province ?? "",
      city: o.city,
      address: o.address,
      postalCode: o.postal_code ?? "",
      note: o.note,
      shippingMethod: (o.shipping_method ?? "barbari") as ShippingMethod,
      shippingStatus: (o.shipping_status ?? "pending") as ShippingStatus,
      paymentMethod: (o.payment_method ?? "phone") as PaymentMethod,
      paymentStatus: (o.payment_status ?? "pending") as PaymentStatus,
      receiptImageUrl: o.receipt_image_url ?? "",
      subtotalToman: o.subtotal_toman,
      discountToman: o.discount_toman,
      totalToman: o.total_toman,
      status: o.status as OrderStatus,
      createdAt: o.created_at,
      items,
    };
  });
}

export function listOrders(limit = 100): Order[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(300, Math.floor(limit)));
  const orders = db
    .prepare(`SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT ?`)
    .all(safeLimit) as unknown as OrderDbRow[];
  return hydrateOrders(orders);
}

/**
 * Returns orders owned by a verified customer: explicitly linked `customer_id = ?`,
 * plus unowned historical orders (`customer_id IS NULL`) matching the verified canonical phone.
 */
export function listOrdersForCustomer(
  customerId: number,
  canonicalPhone: string,
  limit = 200
): Order[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(300, Math.floor(limit)));
  const orders = db
    .prepare(
      `SELECT * FROM orders
       WHERE customer_id = ?
          OR (customer_id IS NULL AND customer_phone = ?)
       ORDER BY created_at DESC, id DESC
       LIMIT ?`
    )
    .all(customerId, canonicalPhone, safeLimit) as unknown as OrderDbRow[];
  return hydrateOrders(orders);
}

export function listCustomers(): CustomerSummary[] {
  const db = getDb();
  const accounts = db
    .prepare(`SELECT id, full_name, phone, email, status, created_at FROM customers`)
    .all() as unknown as {
    id: number;
    full_name: string;
    phone: string;
    email: string;
    status: string;
    created_at: string;
  }[];

  const orders = listOrders(300);
  const byPhone = new Map<string, CustomerSummary>();

  for (const a of accounts) {
    byPhone.set(a.phone, {
      id: `acc-${a.id}`,
      fullName: a.full_name,
      phone: a.phone,
      email: a.email,
      city: "—",
      orderCount: 0,
      totalSpentToman: 0,
      lastOrderAt: a.created_at,
      status: a.status === "inactive" ? "inactive" : "active",
      source: "account",
    });
  }

  for (const o of orders) {
    const existing = byPhone.get(o.customerPhone);
    if (existing) {
      existing.orderCount += 1;
      if (o.status !== "cancelled") existing.totalSpentToman += o.totalToman;
      if (existing.city === "—" && o.city) existing.city = o.city;
      if (!existing.lastOrderAt || o.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = o.createdAt;
      }
    } else {
      byPhone.set(o.customerPhone, {
        id: `ord-${o.customerPhone}`,
        fullName: o.customerName,
        phone: o.customerPhone,
        email: "",
        city: o.city,
        orderCount: 1,
        totalSpentToman: o.status !== "cancelled" ? o.totalToman : 0,
        lastOrderAt: o.createdAt,
        status: "active",
        source: "order",
      });
    }
  }

  return Array.from(byPhone.values()).sort(
    (a, b) => b.totalSpentToman - a.totalSpentToman || b.orderCount - a.orderCount
  );
}

export interface FinancialReport {
  range: "daily" | "weekly" | "monthly" | "all";
  grossSalesToman: number;
  totalDiscountsToman: number;
  netRevenueToman: number;
  ordersCount: number;
  completedOrdersCount: number;
  pendingOrdersCount: number;
  cancelledOrdersCount: number;
  series: { label: string; gross: number; net: number; discount: number; orders: number }[];
  topProducts: { partName: string; carName: string; sku: string; qty: number; revenue: number }[];
  discountPerformance: { totalDiscountedOrders: number; averageDiscountRate: number };
}

export function getFinancialReport(
  range: "daily" | "weekly" | "monthly" | "all" = "monthly"
): FinancialReport {
  const orders = listOrders(300);
  const now = Date.now();
  const msWindow =
    range === "daily"
      ? 24 * 3600_000
      : range === "weekly"
      ? 7 * 24 * 3600_000
      : range === "monthly"
      ? 30 * 24 * 3600_000
      : Infinity;

  const filtered = orders.filter((o) => {
    if (!Number.isFinite(msWindow)) return true;
    const t = Date.parse(o.createdAt);
    return Number.isFinite(t) && now - t <= msWindow;
  });

  let grossSalesToman = 0;
  let totalDiscountsToman = 0;
  let netRevenueToman = 0;
  let completedOrdersCount = 0;
  let pendingOrdersCount = 0;
  let cancelledOrdersCount = 0;
  let totalDiscountedOrders = 0;

  const bucketMap = new Map<
    string,
    { label: string; gross: number; net: number; discount: number; orders: number; sortKey: string }
  >();
  const productMap = new Map<
    string,
    { partName: string; carName: string; sku: string; qty: number; revenue: number }
  >();

  for (const o of filtered) {
    if (o.status === "cancelled") {
      cancelledOrdersCount += 1;
      continue;
    }
    if (o.status === "completed") {
      completedOrdersCount += 1;
    } else {
      pendingOrdersCount += 1;
    }

    grossSalesToman += o.subtotalToman;
    totalDiscountsToman += o.discountToman;
    netRevenueToman += o.totalToman;
    if (o.discountToman > 0) totalDiscountedOrders += 1;

    const dt = new Date(o.createdAt);
    const sortKey = dt.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("fa-IR", {
      month: "2-digit",
      day: "2-digit",
    }).format(dt);
    const bucket = bucketMap.get(sortKey) ?? {
      label,
      gross: 0,
      net: 0,
      discount: 0,
      orders: 0,
      sortKey,
    };
    bucket.gross += o.subtotalToman;
    bucket.net += o.totalToman;
    bucket.discount += o.discountToman;
    bucket.orders += 1;
    bucketMap.set(sortKey, bucket);

    for (const it of o.items) {
      const prev = productMap.get(it.sku) ?? {
        partName: it.partName,
        carName: it.carName,
        sku: it.sku,
        qty: 0,
        revenue: 0,
      };
      prev.qty += it.quantity;
      prev.revenue += it.lineTotalToman;
      productMap.set(it.sku, prev);
    }
  }

  const series = Array.from(bucketMap.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ label, gross, net, discount, orders }) => ({
      label,
      gross,
      net,
      discount,
      orders,
    }));

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const averageDiscountRate =
    grossSalesToman > 0 ? Math.round((totalDiscountsToman / grossSalesToman) * 100) : 0;

  return {
    range,
    grossSalesToman,
    totalDiscountsToman,
    netRevenueToman,
    ordersCount: filtered.length,
    completedOrdersCount,
    pendingOrdersCount,
    cancelledOrdersCount,
    series,
    topProducts,
    discountPerformance: { totalDiscountedOrders, averageDiscountRate },
  };
}

export function listAuditLogs(limit = 80): AuditLog[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(300, Math.floor(limit)));
  const rows = db
    .prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ?`)
    .all(safeLimit) as unknown as {
    id: number;
    actor_username: string;
    action: string;
    target_type: string;
    target_id: string;
    summary: string;
    ip_address: string;
    created_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    actorUsername: r.actor_username,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    summary: r.summary,
    ipAddress: r.ip_address,
    createdAt: r.created_at,
  }));
}

export function getStoreSummary() {
  const db = getDb();
  const parts = listParts({ includeInactive: false });
  const carsCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM cars WHERE is_active = 1`)
    .get() as { cnt: number };
  const ordersCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM orders`)
    .get() as { cnt: number };
  const allOut = getAllOutOfStock();

  return {
    totalParts: parts.length,
    inStockParts: allOut ? 0 : parts.filter((p) => p.isAvailable && p.stockCount > 0).length,
    unavailableParts: parts.filter((p) => !p.isAvailable || p.stockCount <= 0).length,
    discountedParts: parts.filter((p) => p.discountAmountToman > 0).length,
    totalUnits: parts.reduce((acc, p) => acc + p.stockCount, 0),
    totalSold: parts.reduce((acc, p) => acc + p.soldCount, 0),
    totalCars: carsCount.cnt ?? 0,
    totalOrders: ordersCount.cnt ?? 0,
    allOutOfStock: allOut,
  };
}
