import { getDb } from "../src/lib/db";
import { hashPassword } from "../src/lib/security";

// Additive migration script: preserves all existing cars/parts/orders/admin_users/settings!
const db = getDb();
const now = new Date().toISOString();

const NEW_CARS = [
  {
    slug: "dena",
    nameFa: "دنا",
    nameEn: "IKCO Dena",
    manufacturer: "ایران‌خودرو",
    bodyStyle: "سدان",
    years: "۱۳۹۳ تا ۱۴۰۱",
    tagline: "سپر، چراغ جلو و خطر عقب فابریک دنا معمولی.",
    imageUrl: "/images/cars/dena.jpg",
    accentColor: "#1769F5",
    sortOrder: 4,
  },
  {
    slug: "tiba",
    nameFa: "تیبا",
    nameEn: "Saipa Tiba",
    manufacturer: "سایپا",
    bodyStyle: "سدان / هاچ‌بک",
    years: "۱۳۸۹ تا ۱۴۰۱",
    tagline: "قطعات بدنه و روشنایی تیبا ۱ و تیبا ۲ با قالب دقیق.",
    imageUrl: "/images/cars/tiba.jpg",
    accentColor: "#1769F5",
    sortOrder: 7,
  },
  {
    slug: "saina",
    nameFa: "ساینا",
    nameEn: "Saipa Saina",
    manufacturer: "سایپا",
    bodyStyle: "سدان",
    years: "۱۳۹۵ تا ۱۴۰۴",
    tagline: "سپر جلو، جلوپنجره و لوازم بدنه ساینا معمولی و S.",
    imageUrl: "/images/cars/saina.jpg",
    accentColor: "#1769F5",
    sortOrder: 8,
  },
  {
    slug: "shahin",
    nameFa: "شاهین",
    nameEn: "Saipa Shahin",
    manufacturer: "سایپا",
    bodyStyle: "سدان",
    years: "۱۳۹۹ تا ۱۴۰۴",
    tagline: "چراغ دی‌لایت‌دار و سپر جلو فابریک شاهین G و اتومات.",
    imageUrl: "/images/cars/shahin.jpg",
    accentColor: "#1769F5",
    sortOrder: 10,
  },
];

const upsertCar = db.prepare(`
  INSERT INTO cars
    (slug, name_fa, name_en, manufacturer, body_style, years, tagline, image_url, accent_color, sort_order, is_active, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  ON CONFLICT(slug) DO UPDATE SET
    name_fa = excluded.name_fa,
    image_url = excluded.image_url,
    accent_color = excluded.accent_color,
    sort_order = excluded.sort_order
`);

for (const c of NEW_CARS) {
  upsertCar.run(
    c.slug, c.nameFa, c.nameEn, c.manufacturer, c.bodyStyle,
    c.years, c.tagline, c.imageUrl, c.accentColor, c.sortOrder, now
  );
}

// Re-sort all existing cars to crystal order & blue accent
const sortOrders: [string, number][] = [
  ["peugeot-206", 1],
  ["peugeot-pars", 2],
  ["samand", 3],
  ["dena", 4],
  ["dena-plus", 5],
  ["peugeot-405", 6],
  ["tiba", 7],
  ["saina", 8],
  ["quick", 9],
  ["shahin", 10],
  ["tara", 11],
  ["pride", 12],
];
const updateSort = db.prepare(`UPDATE cars SET sort_order = ?, accent_color = '#1769F5' WHERE slug = ?`);
for (const [slug, ord] of sortOrders) updateSort.run(ord, slug);

const carIdBySlug = new Map<string, number>();
for (const row of db.prepare(`SELECT id, slug FROM cars`).all() as { id: number; slug: string }[]) {
  carIdBySlug.set(row.slug, row.id);
}

// Link existing Dena Plus headlight explicitly only to dena & dena-plus where appropriate? No, keep Dena Plus headlight on Dena Plus, link Tara/Dena only where explicitly listed!
const NEW_PARTS = [
  {
    sku: "P206-BMP-F09",
    carSlug: "peugeot-206",
    compatSlugs: ["peugeot-206"],
    category: "bumper",
    nameFa: "سپر جلو پژو ۲۰۶ سفید",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "پلی‌پروپیلن مقاوم ضربه با توری جلوپنجره پایین",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 3_890_000,
    discountPercent: 10,
    stockCount: 12,
    isAvailable: 1,
    soldCount: 245,
    imageUrl: "/images/parts/peugeot-206-front-bumper.webp",
    weightKg: 4.8,
    description: "سپر جلو مناسب پژو ۲۰۶ تیپ ۲، ۵ و SD (داده نمونه نمایشی).",
    isFeatured: 1,
  },
  {
    sku: "P206-FND-FR10",
    carSlug: "peugeot-206",
    compatSlugs: ["peugeot-206"],
    category: "fender",
    nameFa: "گلگیر جلو راست پژو ۲۰۶",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "ورق فولادی آستردار با جای راهنمای بغل",
    colorStatus: "خام آستردار",
    side: "جلو راست",
    priceToman: 3_420_000,
    discountPercent: 0,
    stockCount: 9,
    isAvailable: 1,
    soldCount: 128,
    imageUrl: "/images/parts/peugeot-206-front-fender.webp",
    weightKg: 3.4,
    description: "گلگیر جلو سمت شاگرد مناسب پژو ۲۰۶ هاچ‌بک و SD با محل نصب راهنمای جانبی.",
    isFeatured: 1,
  },
  {
    sku: "P206-GRL-F11",
    carSlug: "peugeot-206",
    compatSlugs: ["peugeot-206"],
    category: "grille",
    nameFa: "جلوپنجره پژو ۲۰۶ مشکی با نشان",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "پلاستیک ABS مقاوم در برابر آفتاب",
    colorStatus: "مشکی براق",
    side: "جلو",
    priceToman: 980_000,
    discountPercent: 8,
    stockCount: 21,
    isAvailable: 1,
    soldCount: 174,
    imageUrl: "/images/parts/peugeot-206-front-grille.webp",
    weightKg: 0.7,
    description: "زه و جلوپنجره بالای سپر جلو پژو ۲۰۶ همراه با قاب نشان.",
    isFeatured: 0,
  },
  {
    sku: "PARS-HDL-P07",
    carSlug: "peugeot-pars",
    compatSlugs: ["peugeot-pars"],
    category: "headlight",
    nameFa: "چراغ جلو پژو پارس فابریک (جفت)",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "طلق پلی‌کربنات شفاف با رفلکتور کروم",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 4_250_000,
    discountPercent: 12,
    stockCount: 14,
    isAvailable: 1,
    soldCount: 289,
    imageUrl: "/images/parts/peugeot-pars-front-headlight.webp",
    weightKg: 3.2,
    description: "مجموعه جفت چراغ جلو چپ و راست فابریک پژو پارس سال و TU5.",
    isFeatured: 1,
  },
  {
    sku: "PARS-GRL-F08",
    carSlug: "peugeot-pars",
    compatSlugs: ["peugeot-pars"],
    category: "grille",
    nameFa: "جلوپنجره پژو پارس سفید",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "قالب استاندارد با پایه‌های نصب فابریک",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 1_320_000,
    discountPercent: 5,
    stockCount: 16,
    isAvailable: 1,
    soldCount: 156,
    imageUrl: "/images/parts/peugeot-pars-front-grille.webp",
    weightKg: 1.1,
    description: "جلوپنجره مناسب پژو پارس XU7 و سال (آماده نصب).",
    isFeatured: 1,
  },
  {
    sku: "DEN-HDL-P01",
    carSlug: "dena",
    compatSlugs: ["dena", "dena-plus"],
    category: "headlight",
    nameFa: "چراغ جلو دنا لنزی چپ",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "طلق شفاف با لنز پروژکتوری و سوکت استاندارد",
    colorStatus: "شفاف داخل مشکی",
    side: "چپ",
    priceToman: 6_890_000,
    discountPercent: 7,
    stockCount: 6,
    isAvailable: 1,
    soldCount: 167,
    imageUrl: "/images/parts/headlight-dena.webp",
    weightKg: 2.9,
    description: "چراغ جلو سمت راننده سازگار با دنا معمولی (نسخه نمایشی کاتالوگ).",
    isFeatured: 1,
  },
  {
    sku: "DEN-TLL-P02",
    carSlug: "dena",
    compatSlugs: ["dena"],
    category: "taillight",
    nameFa: "چراغ عقب دنا فابریک (جفت)",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "مجموعه لنز قرمز شفاف با نوار آب‌بندی",
    colorStatus: "قرمز شفاف",
    side: "جفت",
    priceToman: 5_480_000,
    discountPercent: 10,
    stockCount: 8,
    isAvailable: 1,
    soldCount: 198,
    imageUrl: "/images/parts/dena-rear-taillight.webp",
    weightKg: 2.6,
    description: "جفت چراغ خطر عقب دنا با بسته‌بندی استاندارد.",
    isFeatured: 1,
  },
  {
    sku: "TIB-HDL-P01",
    carSlug: "tiba",
    compatSlugs: ["tiba"],
    category: "headlight",
    nameFa: "چراغ جلو تیبا فابریک (جفت)",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "کاسه چراغ دوگانه شفاف مناسب تیبا ۱ و ۲",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 2_980_000,
    discountPercent: 12,
    stockCount: 18,
    isAvailable: 1,
    soldCount: 234,
    imageUrl: "/images/parts/tiba-front-headlight.webp",
    weightKg: 2.8,
    description: "جفت چراغ جلو چپ و راست سازگار با تیبا صندوقدار و هاچ‌بک.",
    isFeatured: 1,
  },
  {
    sku: "TIB-BMP-F02",
    carSlug: "tiba",
    compatSlugs: ["tiba"],
    category: "bumper",
    nameFa: "سپر جلو تیبا سفید",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "پوسته پلی‌پروپیلن مقاوم با جای مه‌شکن",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 2_690_000,
    discountPercent: 0,
    stockCount: 11,
    isAvailable: 1,
    soldCount: 142,
    imageUrl: "/images/parts/tiba-front-bumper.webp",
    weightKg: 4.1,
    description: "سپر جلو آماده نصب مناسب تیبا ۱ و تیبا ۲.",
    isFeatured: 0,
  },
  {
    sku: "TIB-TLL-P03",
    carSlug: "tiba",
    compatSlugs: ["tiba"],
    category: "taillight",
    nameFa: "چراغ عقب تیبا (جفت)",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "طلق مقاوم حرارت و تابش آفتاب",
    colorStatus: "قرمز سفید",
    side: "جفت",
    priceToman: 1_940_000,
    discountPercent: 9,
    stockCount: 0,
    isAvailable: 1,
    soldCount: 119,
    imageUrl: "/images/parts/tiba-rear-taillight.webp",
    weightKg: 1.9,
    description: "مثال واقعی اتمام موجودی انبار (تعداد ۰) — مجزا از ناموجود دستی.",
    isFeatured: 0,
  },
  {
    sku: "SAI-BMP-F01",
    carSlug: "saina",
    compatSlugs: ["saina"],
    category: "bumper",
    nameFa: "سپر جلو ساینا سفید",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "مجموعه سپر جلو همراه توری پایین و قاب مه‌شکن",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 3_540_000,
    discountPercent: 11,
    stockCount: 9,
    isAvailable: 1,
    soldCount: 186,
    imageUrl: "/images/parts/saina-front-bumper.webp",
    weightKg: 4.3,
    description: "سپر جلو سازگار با ساینا معمولی و EX.",
    isFeatured: 1,
  },
  {
    sku: "SAI-GRL-F02",
    carSlug: "saina",
    compatSlugs: ["saina"],
    category: "grille",
    nameFa: "جلوپنجره ساینا مشکی",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "ABS مشکی با جای نشان",
    colorStatus: "مشکی",
    side: "جلو",
    priceToman: 890_000,
    discountPercent: 0,
    stockCount: 15,
    isAvailable: 1,
    soldCount: 95,
    imageUrl: "/images/parts/saina-front-grille.webp",
    weightKg: 0.8,
    description: "جلوپنجره فابریک ساینا با پایه‌های نصب استاندارد.",
    isFeatured: 0,
  },
  {
    sku: "QIK-TLL-P05",
    carSlug: "quick",
    compatSlugs: ["quick"],
    category: "taillight",
    nameFa: "چراغ عقب کوییک (جفت)",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "خطر عقب قرمز شفاف با آب‌بندی کامل",
    colorStatus: "قرمز فابریک",
    side: "جفت",
    priceToman: 3_150_000,
    discountPercent: 14,
    stockCount: 12,
    isAvailable: 1,
    soldCount: 207,
    imageUrl: "/images/parts/quick-rear-taillight.webp",
    weightKg: 2.2,
    description: "جفت چراغ خطر عقب روی گلگیر مناسب کوییک معمولی و R.",
    isFeatured: 1,
  },
  {
    sku: "QIK-BMP-R06",
    carSlug: "quick",
    compatSlugs: ["quick"],
    category: "bumper",
    nameFa: "سپر عقب کوییک خام",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "پوسته خام با جای سنسور دنده‌عقب و مه‌شکن",
    colorStatus: "مشکی خام",
    side: "عقب",
    priceToman: 3_120_000,
    discountPercent: 0,
    stockCount: 7,
    isAvailable: 0,
    soldCount: 84,
    imageUrl: "/images/parts/quick-rear-bumper.webp",
    weightKg: 4.0,
    description: "نمونه محصول غیرقابل سفارش (موجودی انبار ۷ عدد حفظ شده ولی وضعیت ناموجود است).",
    isFeatured: 0,
  },
  {
    sku: "SHN-HDL-L01",
    carSlug: "shahin",
    compatSlugs: ["shahin"],
    category: "headlight",
    nameFa: "چراغ جلو شاهین چپ",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "دی‌لایت LED فابریک با طلق شفاف ضد UV",
    colorStatus: "شفاف",
    side: "چپ",
    priceToman: 6_450_000,
    discountPercent: 9,
    stockCount: 6,
    isAvailable: 1,
    soldCount: 151,
    imageUrl: "/images/parts/shahin-front-headlight.webp",
    weightKg: 2.7,
    description: "چراغ جلو سمت راننده مناسب شاهین G و اتومات.",
    isFeatured: 1,
  },
  {
    sku: "SHN-BMP-F02",
    carSlug: "shahin",
    compatSlugs: ["shahin"],
    category: "bumper",
    nameFa: "سپر جلو شاهین سفید",
    brandOrigin: "نمونه کاتالوگ نمایشی",
    materialNote: "سپر جلو کامل با توری مشکی و قاب دی‌لایت",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 6_980_000,
    discountPercent: 6,
    stockCount: 3,
    isAvailable: 1,
    soldCount: 92,
    imageUrl: "/images/parts/shahin-front-bumper.webp",
    weightKg: 5.4,
    description: "مجموعه سپر جلو فابریک شاهین — موجودی محدود (هشدار کمبود انبار).",
    isFeatured: 1,
  },
];

const insertPart = db.prepare(`
  INSERT OR IGNORE INTO parts
    (sku, car_id, category, name_fa, brand_origin, material_note, color_status, side,
     price_toman, discount_percent, stock_count, is_available, sold_count, image_url,
     compatible_car_ids, gallery_json, weight_kg, description, is_featured, is_active,
     created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
`);

let addedParts = 0;
for (const p of NEW_PARTS) {
  const carId = carIdBySlug.get(p.carSlug);
  if (!carId) continue;
  const compatIds = p.compatSlugs.map((s) => carIdBySlug.get(s)).filter((id): id is number => Boolean(id));
  const res = insertPart.run(
    p.sku, carId, p.category, p.nameFa, p.brandOrigin, p.materialNote,
    p.colorStatus, p.side, p.priceToman, p.discountPercent, p.stockCount,
    p.isAvailable, p.soldCount, p.imageUrl, compatIds.join(","),
    JSON.stringify([p.imageUrl]), p.weightKg, p.description, p.isFeatured,
    now, now
  );
  addedParts += Number(res.changes);
}

// Backfill compatible_car_ids on existing parts where empty
db.prepare(`UPDATE parts SET compatible_car_ids = CAST(car_id AS TEXT) WHERE compatible_car_ids = ''`).run();

// Seed demo discount campaigns if empty
const discCount = (db.prepare(`SELECT COUNT(*) AS c FROM discounts`).get() as { c: number }).c;
if (discCount === 0) {
  const nextWeek = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
  const nextMonth = new Date(Date.now() + 30 * 24 * 3600_000).toISOString();
  const insertDisc = db.prepare(`
    INSERT INTO discounts
      (title, type, value, scope, target_category, target_part_ids, starts_at, expires_at, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  insertDisc.run(
    "جشنواره نمایشی چراغ‌های جلو",
    "percent",
    15,
    "category",
    "headlight",
    "[]",
    now,
    nextWeek,
    now,
    now
  );
  insertDisc.run(
    "تخفیف مبلغی سپر و بدنه (نمونه)",
    "fixed",
    350_000,
    "category",
    "bumper",
    "[]",
    now,
    nextMonth,
    now,
    now
  );
}

// Seed realistic Persian demo orders across days if fewer than 3 exist
const orderCount = (db.prepare(`SELECT COUNT(*) AS c FROM orders`).get() as { c: number }).c;
if (orderCount < 4) {
  const sampleOrders = [
    {
      code: "SB-DEMO-1001",
      daysAgo: 18,
      name: "مهدی کریمی (نمونه)",
      phone: "09120001101",
      province: "تهران",
      city: "تهران",
      address: "خیابان شریعتی، کوچه نمونه، پلاک ۱۲",
      postal: "1941234567",
      shipMethod: "tehran_courier",
      shipStatus: "delivered",
      payMethod: "online_demo",
      payStatus: "simulated_paid",
      status: "completed",
      sku: "P206-BMP-F09",
      qty: 1,
    },
    {
      code: "SB-DEMO-1002",
      daysAgo: 10,
      name: "سارا احمدی (نمونه)",
      phone: "09130002202",
      province: "اصفهان",
      city: "اصفهان",
      address: "خیابان امام خمینی، مجتمع صنعتی نمونه",
      postal: "8145678901",
      shipMethod: "barbari",
      shipStatus: "shipped",
      payMethod: "card_to_card",
      payStatus: "receipt_uploaded",
      status: "ready_to_ship",
      sku: "PARS-HDL-P07",
      qty: 1,
    },
    {
      code: "SB-DEMO-1003",
      daysAgo: 4,
      name: "حسین رضایی (نمونه)",
      phone: "09150003303",
      province: "خراسان رضوی",
      city: "مشهد",
      address: "بلوار سجاد، کوچه فرعی نمایشی، واحد ۴",
      postal: "9187654321",
      shipMethod: "tipax",
      shipStatus: "processing",
      payMethod: "online_demo",
      payStatus: "simulated_paid",
      status: "reviewing",
      sku: "DEN-TLL-P02",
      qty: 2,
    },
    {
      code: "SB-DEMO-1004",
      daysAgo: 1,
      name: "مریم موسوی (نمونه)",
      phone: "09170004404",
      province: "فارس",
      city: "شیراز",
      address: "بلوار چمران، خیابان نمایشی، پلاک ۸",
      postal: "7194654321",
      shipMethod: "barbari",
      shipStatus: "pending",
      payMethod: "phone",
      payStatus: "awaiting_call",
      status: "registered",
      sku: "SHN-HDL-L01",
      qty: 1,
    },
  ];

  const getPart = db.prepare(`
    SELECT p.id, p.sku, p.name_fa, p.price_toman, p.discount_percent, c.name_fa AS car_name
    FROM parts p JOIN cars c ON c.id = p.car_id WHERE p.sku = ?
  `);
  const insertOrd = db.prepare(`
    INSERT OR IGNORE INTO orders
      (tracking_code, customer_name, customer_phone, province, city, address, postal_code, note,
       shipping_method, shipping_status, payment_method, payment_status, receipt_image_url,
       subtotal_toman, discount_toman, total_toman, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'سفارش نمایشی پیش‌فرض', ?, ?, ?, ?, '', ?, ?, ?, ?, ?)
  `);
  const insertItem = db.prepare(`
    INSERT INTO order_items
      (order_id, part_id, part_name, car_name, sku, unit_price_toman, discount_percent, final_unit_price_toman, quantity, line_total_toman)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const so of sampleOrders) {
    const p = getPart.get(so.sku) as
      | { id: number; sku: string; name_fa: string; price_toman: number; discount_percent: number; car_name: string }
      | undefined;
    if (!p) continue;
    const sub = p.price_toman * so.qty;
    const finalUnit = Math.round((p.price_toman * (100 - p.discount_percent)) / 100);
    const total = finalUnit * so.qty;
    const disc = sub - total;
    const createdAt = new Date(Date.now() - so.daysAgo * 24 * 3600_000).toISOString();
    const res = insertOrd.run(
      so.code, so.name, so.phone, so.province, so.city, so.address, so.postal,
      so.shipMethod, so.shipStatus, so.payMethod, so.payStatus, sub, disc, total, so.status, createdAt
    );
    if (Number(res.changes) === 1) {
      insertItem.run(
        Number(res.lastInsertRowid), p.id, p.name_fa, p.car_name, p.sku,
        p.price_toman, p.discount_percent, finalUnit, so.qty, total
      );
    }
  }
}

// Seed 1 demo customer account (labeled as demonstration)
const demoPhone = "09120001101";
const existingCust = db.prepare(`SELECT id FROM customers WHERE phone = ?`).get(demoPhone);
if (!existingCust) {
  db.prepare(`
    INSERT INTO customers (full_name, phone, email, password_hash, status, addresses_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'active', ?, ?, ?)
  `).run(
    "مهدی کریمی (حساب نمایشی)",
    demoPhone,
    "demo@example.ir",
    hashPassword("Demo@12345"),
    JSON.stringify([
      {
        id: "addr-demo-1",
        label: "محل کار (نمایشی)",
        province: "تهران",
        city: "تهران",
        address: "خیابان شریعتی، کوچه نمونه، پلاک ۱۲",
        postalCode: "1941234567",
        isDefault: true,
      },
    ]),
    now,
    now
  );
}

console.log(`Migration done! Cars: ${carIdBySlug.size}, New parts added: ${addedParts}`);
