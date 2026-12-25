import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { DatabaseSync } from "node:sqlite";
import sharp from "sharp";
import { NextRequest } from "next/server";

const ORIGINAL_CWD = process.cwd();
const REAL_DB_PATH = path.join(ORIGINAL_CWD, "data", "sepehr.db");
const BACKUP_DB_PATH =
  "D:\\anitgraviti\\file_anti\\reports_and_guides\\backups\\sepehr-backup-2026-12-25T16-25-55-090Z.db";
const TEST_ROOT = path.join(
  "D:\\anitgraviti\\file_anti\\reports_and_guides",
  `_test_tmp_phase4_${Date.now()}`
);
const TEST_ORIGIN = "http://127.0.0.1:3044";

let getDb: () => DatabaseSync;
let sanitizeAndEncodeImage: typeof import("../src/lib/image-sanitize").sanitizeAndEncodeImage;
let validateRuntimeEnv: typeof import("../src/lib/env").validateRuntimeEnv;
let validation: typeof import("../src/lib/validation");
let catalog: typeof import("../src/lib/catalog");
let authMod: typeof import("../src/lib/auth");
let custAuthMod: typeof import("../src/lib/customer-auth");
let secMod: typeof import("../src/lib/security");
let healthGET: () => Promise<Response>;
let partsGET: (req: NextRequest) => Response;
let ordersPOST: (req: NextRequest) => Promise<Response>;
let orderStatusPATCH: (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
let discountsPOST: (req: NextRequest) => Promise<Response>;
let receiptsGET: (req: NextRequest, ctx: { params: Promise<{ filename: string }> }) => Promise<Response>;
let uploadsGET: (req: NextRequest, ctx: { params: Promise<{ filename: string }> }) => Promise<Response>;

function makeReq(
  urlPath: string,
  options: { method?: string; body?: unknown; cookie?: string; csrf?: string } = {}
): NextRequest {
  const headers = new Headers();
  if (options.body !== undefined) headers.set("content-type", "application/json");
  headers.set("host", "127.0.0.1:3044");
  headers.set("origin", TEST_ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.csrf) headers.set("x-csrf-token", options.csrf);
  return new NextRequest(`${TEST_ORIGIN}${urlPath}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe("Phase 4 Zero-Cost Security, Image, DB & Store Regression Suite", () => {
  let adminCookie = "";
  let adminCsrf = "";
  let custCookie = "";
  let custCsrf = "";
  let partAId = 0;
  let carAId = 0;

  before(async () => {
    fs.mkdirSync(TEST_ROOT, { recursive: true });
    process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
    process.env.OTP_SECRET = crypto.randomBytes(32).toString("hex");
    delete process.env.SMS_PROVIDER;
    process.chdir(TEST_ROOT);

    const dbMod = await import("../src/lib/db");
    const imgMod = await import("../src/lib/image-sanitize");
    const envMod = await import("../src/lib/env");
    validation = await import("../src/lib/validation");
    catalog = await import("../src/lib/catalog");
    authMod = await import("../src/lib/auth");
    custAuthMod = await import("../src/lib/customer-auth");
    secMod = await import("../src/lib/security");
    healthGET = (await import("../src/app/api/health/route")).GET;
    partsGET = (await import("../src/app/api/parts/route")).GET;
    ordersPOST = (await import("../src/app/api/orders/route")).POST;
    orderStatusPATCH = (await import("../src/app/api/admin/orders/[id]/route")).PATCH;
    discountsPOST = (await import("../src/app/api/admin/discounts/route")).POST;
    receiptsGET = (await import("../src/app/api/admin/receipts/[filename]/route")).GET;
    uploadsGET = (await import("../src/app/api/uploads/[filename]/route")).GET;

    getDb = dbMod.getDb;
    sanitizeAndEncodeImage = imgMod.sanitizeAndEncodeImage;
    validateRuntimeEnv = envMod.validateRuntimeEnv;

    const db = getDb();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO admin_users (username, display_name, password_hash, role, created_at, updated_at)
       VALUES ('p4admin', 'مدیر تست', ?, 'admin', ?, ?)`
    ).run(secMod.hashPassword("TempAdmin!999"), now, now);
    const admRow = db.prepare(`SELECT id FROM admin_users WHERE username = 'p4admin'`).get() as { id: number };
    const admSes = authMod.createSession({ userId: admRow.id, ipAddress: "direct", userAgent: "test" });
    adminCookie = `${authMod.SESSION_COOKIE_NAME}=${admSes.rawToken}`;
    adminCsrf = admSes.csrfToken;

    db.prepare(
      `INSERT INTO customers (full_name, phone, phone_normalized, phone_verified_at, email, password_hash, status, addresses_json, session_version, created_at, updated_at)
       VALUES ('مشتری فاز ۴', '09000000401', '09000000401', ?, '', 'otp-only', 'active', '[]', 1, ?, ?)`
    ).run(now, now, now);
    const cRow = db.prepare(`SELECT id FROM customers WHERE phone_normalized = '09000000401'`).get() as { id: number };
    const cSes = custAuthMod.createCustomerSession({ customerId: cRow.id, sessionVersion: 1, ipAddress: "direct", userAgent: "test" });
    custCookie = `${custAuthMod.CUSTOMER_SESSION_COOKIE_NAME}=${cSes.rawToken}`;
    custCsrf = cSes.csrfToken;

    db.prepare(
      `INSERT INTO cars (slug, name_fa, name_en, manufacturer, body_style, years, tagline, image_url, accent_color, sort_order, is_active, created_at)
       VALUES ('p4-car', 'خودرو تست', 'P4 Car', 'ایران خودرو', 'سدان', '۱۴۰۱', 'تست', '/images/cars/peugeot-206.jpg', '#1769F5', 1, 1, ?)`
    ).run(now);
    carAId = (db.prepare(`SELECT id FROM cars WHERE slug = 'p4-car'`).get() as { id: number }).id;

    db.prepare(
      `INSERT INTO parts (sku, car_id, category, name_fa, price_toman, discount_percent, stock_count, is_available, sold_count, image_url, compatible_car_ids, is_active, created_at, updated_at)
       VALUES ('P4-HEAD-01', ?, 'headlight', 'چراغ تست فاز ۴', 500000, 10, 5, 1, 2, '/images/parts/peugeot-206-headlight.webp', ?, 1, ?, ?)`
    ).run(carAId, String(carAId), now, now);
    partAId = (db.prepare(`SELECT id FROM parts WHERE sku = 'P4-HEAD-01'`).get() as { id: number }).id;
  });

  after(() => {
    try {
      globalThis.__sepehrDb?.close();
      globalThis.__sepehrDb = undefined;
    } catch {
      // ignore close
    }
    process.chdir(ORIGINAL_CWD);
    try {
      fs.rmSync(TEST_ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // best effort cleanup
    }
  });

  it("1. Validates all core schemas cleanly under Zod v4.6.7", () => {
    assert.equal(validation.loginSchema.safeParse({ username: "admin", password: "Password123!" }).success, true);
    assert.equal(validation.discountCreateSchema.safeParse({
      title: "تست نامعتبر",
      type: "percent",
      value: 110,
      scope: "all",
    }).success, false);
    assert.equal(validation.discountCreateSchema.safeParse({
      title: "تست معتبر",
      type: "percent",
      value: 15,
      scope: "category",
      targetCategory: "headlight",
    }).success, true);
    assert.equal(validation.customerRequestOtpSchema.safeParse({
      phone: "+989000000401",
      purpose: "login",
    }).success, true);
    assert.equal(validation.orderCreateSchema.safeParse({
      customerName: "کاربر",
      city: "تهران",
      address: "خیابان ولیعصر پلاک ۱۲",
      items: [{ partId: 1, quantity: 2 }],
    }).success, true);
    assert.equal(validation.customerAddressesUpdateSchema.safeParse({
      addresses: Array.from({ length: 11 }, (_, i) => ({
        id: `a${i}`,
        label: "خانه",
        province: "تهران",
        city: "تهران",
        address: "نشانی تستی طولانی",
      })),
    }).success, false);
  });

  it("2. Re-encodes valid PNG/JPEG images to WebP and strips EXIF/metadata via sharp", async () => {
    const withMeta = await sharp({
      create: { width: 120, height: 80, channels: 3, background: { r: 23, g: 105, b: 245 } },
    })
      .jpeg({ quality: 90 })
      .withMetadata({ exif: { IFD0: { ImageDescription: "SENSITIVE_GPS_MARKER_XYZ" } } })
      .toBuffer();

    assert.ok(withMeta.toString("latin1").includes("SENSITIVE_GPS_MARKER_XYZ"));

    const sanitized = await sanitizeAndEncodeImage(withMeta, { quality: 82, maxEdge: 1600 });
    assert.equal(sanitized.ext, "webp");
    assert.equal(sanitized.mime, "image/webp");
    assert.equal(sanitized.width, 120);
    assert.equal(sanitized.height, 80);
    assert.equal(sanitized.buffer.toString("latin1").includes("SENSITIVE_GPS_MARKER_XYZ"), false);

    const outMeta = await sharp(sanitized.buffer).metadata();
    assert.equal(outMeta.format, "webp");
    assert.equal(outMeta.exif, undefined);
  });

  it("3. Rejects corrupt/polyglot bytes and oversized dimensions (>4096px) in sharp pipeline", async () => {
    await assert.rejects(() => sanitizeAndEncodeImage(Buffer.from("GIF89a<script>alert(1)</script>")));
    const fakeJpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("not-a-real-jpeg")]);
    await assert.rejects(() => sanitizeAndEncodeImage(fakeJpg));

    const hugePng = await sharp({
      create: { width: 4200, height: 10, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .png()
      .toBuffer();
    await assert.rejects(() => sanitizeAndEncodeImage(hugePng), /۴۰۹۶/);
  });

  it("4. Blocks path traversal on /api/uploads and /api/admin/receipts", async () => {
    const t1 = await uploadsGET(makeReq("/api/uploads/bad"), {
      params: Promise.resolve({ filename: "..%2Fsepehr.db" }),
    });
    assert.equal(t1.status, 404);

    const t2 = await receiptsGET(makeReq("/api/admin/receipts/bad", { cookie: adminCookie }), {
      params: Promise.resolve({ filename: "../sepehr.db" }),
    });
    assert.equal(t2.status, 404);

    const unauth = await receiptsGET(makeReq("/api/admin/receipts/x"), {
      params: Promise.resolve({ filename: "00000000-0000-0000-0000-000000000000.webp" }),
    });
    assert.equal(unauth.status, 401);
  });

  it("5. Sanitizes invalid query parameters on public GET /api/parts", () => {
    const res = partsGET(makeReq("/api/parts?minPrice=abc&maxPrice=-50&limit=9999&car=p4-car"));
    assert.equal(res.status, 200);
  });

  it("6. Rejects category-wide and store-wide fixed discounts >= cheapest item price", async () => {
    const catBad = await discountsPOST(
      makeReq("/api/admin/discounts", {
        method: "POST",
        cookie: adminCookie,
        csrf: adminCsrf,
        body: {
          title: "تخفیف غلط دسته",
          type: "fixed",
          value: 500000,
          scope: "category",
          targetCategory: "headlight",
        },
      })
    );
    assert.equal(catBad.status, 400);

    const allBad = await discountsPOST(
      makeReq("/api/admin/discounts", {
        method: "POST",
        cookie: adminCookie,
        csrf: adminCsrf,
        body: {
          title: "تخفیف غلط کل",
          type: "fixed",
          value: 600000,
          scope: "all",
        },
      })
    );
    assert.equal(allBad.status, 400);
  });

  it("7. Performs atomic order creation, stock decrement, cancellation restore & reactivation guard", async () => {
    // Request more than available stock (6 > 5) -> 409
    const overStock = await ordersPOST(
      makeReq("/api/orders", {
        method: "POST",
        cookie: custCookie,
        csrf: custCsrf,
        body: {
          customerName: "مشتری تست",
          province: "تهران",
          city: "تهران",
          address: "نشانی تستی شماره ۱۰",
          paymentMethod: "phone",
          items: [{ partId: partAId, quantity: 6 }],
        },
      })
    );
    assert.equal(overStock.status, 409);

    // Order 3 units -> stock 5 -> 2, sold 2 -> 5
    const okOrd = await ordersPOST(
      makeReq("/api/orders", {
        method: "POST",
        cookie: custCookie,
        csrf: custCsrf,
        body: {
          customerName: "مشتری تست",
          province: "تهران",
          city: "تهران",
          address: "نشانی تستی شماره ۱۰",
          paymentMethod: "phone",
          items: [{ partId: partAId, quantity: 3 }],
        },
      })
    );
    assert.equal(okOrd.status, 201);
    const ordRow = getDb().prepare(`SELECT id FROM orders ORDER BY id DESC LIMIT 1`).get() as { id: number };
    assert.equal((getDb().prepare(`SELECT stock_count FROM parts WHERE id = ?`).get(partAId) as { stock_count: number }).stock_count, 2);
    assert.equal((getDb().prepare(`SELECT sold_count FROM parts WHERE id = ?`).get(partAId) as { sold_count: number }).sold_count, 5);

    // Cancel order -> stock restored 2 -> 5, sold rolled back 5 -> 2
    const cancelRes = await orderStatusPATCH(
      makeReq(`/api/admin/orders/${ordRow.id}`, {
        method: "PATCH",
        cookie: adminCookie,
        csrf: adminCsrf,
        body: { status: "cancelled" },
      }),
      { params: Promise.resolve({ id: String(ordRow.id) }) }
    );
    assert.equal(cancelRes.status, 200);
    assert.equal((getDb().prepare(`SELECT stock_count FROM parts WHERE id = ?`).get(partAId) as { stock_count: number }).stock_count, 5);
    assert.equal((getDb().prepare(`SELECT sold_count FROM parts WHERE id = ?`).get(partAId) as { sold_count: number }).sold_count, 2);

    // Bulk unavailable preserves stock_count and blocks ordering (409)
    catalog.bulkUpdateAvailability("unavailable_all");
    assert.equal((getDb().prepare(`SELECT stock_count FROM parts WHERE id = ?`).get(partAId) as { stock_count: number }).stock_count, 5);
    const blockedOrd = await ordersPOST(
      makeReq("/api/orders", {
        method: "POST",
        cookie: custCookie,
        csrf: custCsrf,
        body: {
          customerName: "مشتری تست",
          province: "تهران",
          city: "تهران",
          address: "نشانی تستی شماره ۱۰",
          paymentMethod: "phone",
          items: [{ partId: partAId, quantity: 1 }],
        },
      })
    );
    assert.equal(blockedOrd.status, 409);
    catalog.bulkUpdateAvailability("restore_all");
  });

  it("8. Returns safe /api/health payload and validates env without leaking secrets", async () => {
    const res = await healthGET();
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/i);
    const text = await res.text();
    const json = JSON.parse(text) as { ok: boolean; db: string; smsConfigured: boolean };
    assert.equal(json.ok, true);
    assert.equal(json.db, "ok");
    assert.equal(json.smsConfigured, false);
    assert.equal(text.includes(process.env.SESSION_SECRET!), false);
    assert.equal(text.includes(process.env.OTP_SECRET!), false);

    const saved = process.env.OTP_SECRET;
    process.env.OTP_SECRET = process.env.SESSION_SECRET;
    try {
      assert.equal(validateRuntimeEnv().checks.secretsAreDistinct, false);
      assert.equal(validateRuntimeEnv().ok, false);
    } finally {
      process.env.OTP_SECRET = saved;
    }
  });

  it("9. Completes temporary backup restore drill and verifies live DB integrity vs backup", () => {
    const restorePath = path.join(TEST_ROOT, "restored-drill.db");
    fs.copyFileSync(BACKUP_DB_PATH, restorePath);
    const restored = new DatabaseSync(restorePath, { readOnly: true });
    const live = new DatabaseSync(REAL_DB_PATH, { readOnly: true });
    try {
      const rInt = restored.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
      const lInt = live.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
      assert.equal(rInt.integrity_check, "ok");
      assert.equal(restored.prepare("PRAGMA foreign_key_check").all().length, 0);
      assert.equal(lInt.integrity_check, "ok");
      assert.equal(live.prepare("PRAGMA foreign_key_check").all().length, 0);

      for (const t of ["cars", "parts", "orders", "order_items", "customers", "discounts", "admin_users"]) {
        const lCnt = live.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get() as { c: number };
        const rCnt = restored.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get() as { c: number };
        assert.equal(lCnt.c, rCnt.c, `Count mismatch on ${t}`);
      }

      const liveAdm = live.prepare(`SELECT password_hash, totp_enabled, last_totp_step FROM admin_users LIMIT 1`).get() as { password_hash: string; totp_enabled: number; last_totp_step: number };
      const bkpAdm = restored.prepare(`SELECT password_hash, totp_enabled, last_totp_step FROM admin_users LIMIT 1`).get() as typeof liveAdm;
      assert.equal(liveAdm.totp_enabled, bkpAdm.totp_enabled);
      assert.equal(liveAdm.last_totp_step, bkpAdm.last_totp_step);
      assert.equal(
        crypto.timingSafeEqual(
          crypto.createHash("sha256").update(liveAdm.password_hash).digest(),
          crypto.createHash("sha256").update(bkpAdm.password_hash).digest()
        ),
        true
      );
    } finally {
      restored.close();
      live.close();
    }
  });
});
