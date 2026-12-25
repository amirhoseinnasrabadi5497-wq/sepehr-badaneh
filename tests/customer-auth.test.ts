import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { Worker } from "node:worker_threads";
import { DatabaseSync } from "node:sqlite";
import { NextRequest } from "next/server";
import type { SmsOtpPayload, SmsProvider } from "../src/lib/sms";

const ORIGINAL_CWD = process.cwd();
const REAL_DB_PATH = path.join(ORIGINAL_CWD, "data", "sepehr.db");
const BACKUP_DB_PATH =
  "D:\\anitgraviti\\file_anti\\reports_and_guides\\backups\\sepehr-backup-2026-12-25T15-40-57-227Z.db";
const TEST_ROOT = path.join(
  "D:\\anitgraviti\\file_anti\\reports_and_guides",
  `_test_tmp_phase2_${Date.now()}`
);
const TEST_ORIGIN = "http://127.0.0.1:3044";

// Synthetic test-only mobile numbers (never real customer phones)
const PHONE_A = "09000000101";
const PHONE_B = "09000000102";
const PHONE_C = "09000000103";
const PHONE_D = "09000000104";
const PHONE_E = "09000000105";
const PHONE_F = "09000000106";
const PHONE_LEGACY = "09000000199";

type RouteHandler = (req: NextRequest) => Promise<Response>;

let getDb: () => DatabaseSync;
let normalizeIranianMobile: (v: string) => string | null;
let setSmsProviderForTesting: (p: SmsProvider | null) => void;
let getOtpSecretKey: () => Buffer;
let resetOtpKeyCacheForTesting: () => void;
let getMasterKey: () => Buffer;
let hashPassword: (pw: string) => string;
let CUSTOMER_SESSION_COOKIE_NAME: string;

let requestOtpPOST: RouteHandler;
let resendOtpPOST: RouteHandler;
let verifyOtpPOST: RouteHandler;
let logoutPOST: RouteHandler;
let sessionGET: RouteHandler;
let accountGET: RouteHandler;
let accountPOST: RouteHandler;
let ordersPOST: RouteHandler;
let uploadReceiptPOST: RouteHandler;
let adminMeGET: RouteHandler;

const sentMessages: SmsOtpPayload[] = [];
const consoleCaptured: string[] = [];

function makeCapturingProvider(): SmsProvider {
  return {
    name: "synthetic_test",
    isConfigured: true,
    async sendOtp(payload) {
      sentMessages.push(payload);
      return {
        ok: true,
        provider: "synthetic_test",
        deliveryState: "accepted",
        messageId: `msg-${sentMessages.length}`,
        responseCategory: "synthetic_accepted",
        durationMs: 1,
      };
    },
  };
}

function makeReq(
  urlPath: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    csrf?: string;
    origin?: string | null;
    headers?: Record<string, string>;
  } = {}
): NextRequest {
  const headers = new Headers(options.headers ?? {});
  if (options.body !== undefined) headers.set("content-type", "application/json");
  headers.set("host", "127.0.0.1:3044");
  if (options.origin !== null) headers.set("origin", options.origin ?? TEST_ORIGIN);
  if (options.cookie) headers.set("cookie", `${CUSTOMER_SESSION_COOKIE_NAME}=${options.cookie}`);
  if (options.csrf) headers.set("x-csrf-token", options.csrf);
  return new NextRequest(`${TEST_ORIGIN}${urlPath}`, {
    method: options.method ?? "POST",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function extractCustomerCookie(res: Response): string | undefined {
  const sc = res.headers.get("set-cookie") ?? "";
  const m = sc.match(/sb_cust_session=([^;]*)/);
  return m?.[1] || undefined;
}

function lastOtpFor(phone: string): string {
  for (let i = sentMessages.length - 1; i >= 0; i--) {
    if (sentMessages[i].phoneNormalized === phone) return sentMessages[i].code;
  }
  throw new Error(`No synthetic OTP captured for ${phone}`);
}

function resetTestData(): void {
  const db = getDb();
  sentMessages.length = 0;
  db.exec(`
    DELETE FROM otp_challenges;
    DELETE FROM otp_rate_events;
    DELETE FROM customer_sessions;
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM customers;
    DELETE FROM parts;
    DELETE FROM cars;
  `);

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO cars (slug, name_fa, name_en, manufacturer, body_style, years, tagline, image_url, accent_color, sort_order, is_active, created_at)
     VALUES ('test-car', 'خودرو تستی', 'Test Car', 'ایران خودرو', 'سدان', '۱۴۰۰', 'تست', '/images/cars/peugeot-206.jpg', '#1769F5', 1, 1, ?)`
  ).run(now);
  const carRow = db.prepare(`SELECT id FROM cars WHERE slug = 'test-car'`).get() as { id: number };
  db.prepare(
    `INSERT INTO parts (sku, car_id, category, name_fa, price_toman, discount_percent, stock_count, is_available, image_url, is_active, created_at, updated_at)
     VALUES ('TST-001', ?, 'headlight', 'چراغ جلو تست', 1000000, 10, 10, 1, '/images/parts/peugeot-206-headlight.webp', 1, ?, ?)`
  ).run(carRow.id, now, now);
  db.prepare(
    `INSERT INTO store_settings (key, value, updated_at) VALUES ('all_out_of_stock', '0', ?)
     ON CONFLICT(key) DO UPDATE SET value = '0', updated_at = excluded.updated_at`
  ).run(now);
}

function runWorkerConsume(dbPath: string, challengeId: string, nowIso: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const code = `
      const { parentPort, workerData } = require("node:worker_threads");
      const { DatabaseSync } = require("node:sqlite");
      const db = new DatabaseSync(workerData.dbPath);
      db.exec("PRAGMA busy_timeout = 5000;");
      try {
        const res = db.prepare(
          "UPDATE otp_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND invalidated_at IS NULL AND attempt_count < max_attempts"
        ).run(workerData.nowIso, workerData.challengeId);
        parentPort.postMessage({ changes: Number(res.changes) });
      } catch (err) {
        parentPort.postMessage({ error: String(err) });
      } finally {
        db.close();
      }
    `;
    const worker = new Worker(code, { eval: true, workerData: { dbPath, challengeId, nowIso } });
    worker.once("message", (msg: { changes?: number; error?: string }) => {
      if (msg.error) reject(new Error(msg.error));
      else resolve(msg.changes ?? 0);
    });
    worker.once("error", reject);
  });
}

async function registerCustomer(
  phone: string,
  fullName: string,
  headers?: Record<string, string>
): Promise<{ token: string; csrfToken: string; customerId: number }> {
  const reqRes = await requestOtpPOST(
    makeReq("/api/auth/customer/request-otp", {
      body: { phone, purpose: "register", fullName },
      headers,
    })
  );
  assert.equal(reqRes.status, 200);
  const reqData = (await reqRes.json()) as { challengeId: string };
  const otp = lastOtpFor(normalizeIranianMobile(phone)!);

  const verRes = await verifyOtpPOST(
    makeReq("/api/auth/customer/verify-otp", {
      body: {
        challengeId: reqData.challengeId,
        phone,
        purpose: "register",
        code: otp,
        fullName,
      },
      headers,
    })
  );
  assert.equal(verRes.status, 201);
  const verData = (await verRes.json()) as {
    customer: { id: number };
    csrfToken: string;
  };
  const token = extractCustomerCookie(verRes);
  assert.ok(token);
  return { token, csrfToken: verData.csrfToken, customerId: verData.customer.id };
}

describe("Phase 2 Customer SMS/OTP Authentication (isolated DB)", () => {
  before(async () => {
    fs.mkdirSync(TEST_ROOT, { recursive: true });
    process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
    process.env.OTP_SECRET = crypto.randomBytes(32).toString("hex");
    delete process.env.TRUST_PROXY;
    delete process.env.SMS_PROVIDER;
    process.chdir(TEST_ROOT);

    const dbMod = await import("../src/lib/db");
    const phoneMod = await import("../src/lib/phone");
    const smsMod = await import("../src/lib/sms");
    const otpMod = await import("../src/lib/customer-otp");
    const secMod = await import("../src/lib/security");
    const custAuthMod = await import("../src/lib/customer-auth");
    const reqOtpMod = await import("../src/app/api/auth/customer/request-otp/route");
    const resendOtpMod = await import("../src/app/api/auth/customer/resend-otp/route");
    const verifyOtpMod = await import("../src/app/api/auth/customer/verify-otp/route");
    const logoutMod = await import("../src/app/api/auth/customer/logout/route");
    const sessionMod = await import("../src/app/api/auth/customer/session/route");
    const accountMod = await import("../src/app/api/account/route");
    const ordersMod = await import("../src/app/api/orders/route");
    const receiptMod = await import("../src/app/api/orders/upload-receipt/route");
    const adminMeMod = await import("../src/app/api/admin/me/route");

    getDb = dbMod.getDb;
    normalizeIranianMobile = phoneMod.normalizeIranianMobile;
    setSmsProviderForTesting = smsMod.setSmsProviderForTesting;
    getOtpSecretKey = otpMod.getOtpSecretKey;
    resetOtpKeyCacheForTesting = otpMod.resetOtpKeyCacheForTesting;
    getMasterKey = secMod.getMasterKey;
    hashPassword = secMod.hashPassword;
    CUSTOMER_SESSION_COOKIE_NAME = custAuthMod.CUSTOMER_SESSION_COOKIE_NAME;

    requestOtpPOST = reqOtpMod.POST;
    resendOtpPOST = resendOtpMod.POST;
    verifyOtpPOST = verifyOtpMod.POST;
    logoutPOST = logoutMod.POST;
    sessionGET = sessionMod.GET;
    accountGET = accountMod.GET;
    accountPOST = accountMod.POST;
    ordersPOST = ordersMod.POST;
    uploadReceiptPOST = receiptMod.POST;
    adminMeGET = adminMeMod.GET;
  });

  beforeEach(() => {
    setSmsProviderForTesting(makeCapturingProvider());
    resetTestData();
  });

  after(() => {
    setSmsProviderForTesting(null);
    try {
      globalThis.__sepehrDb?.close();
      globalThis.__sepehrDb = undefined;
    } catch {
      // ignore close errors
    }
    process.chdir(ORIGINAL_CWD);
    delete process.env.TRUST_PROXY;
    delete process.env.SMS_PROVIDER;
    delete process.env.SMS_PROVIDER_URL;
    delete process.env.SMS_API_KEY;
    delete process.env.SMS_SENDER_LINE;
    delete process.env.SMS_TIMEOUT_MS;
    delete process.env.SMS_MAX_RETRIES;
    try {
      fs.rmSync(TEST_ROOT, { recursive: true, force: true });
    } catch {
      // best effort cleanup
    }
  });

  it("1. Normalizes all valid Iranian mobile formats into canonical 09XXXXXXXXX", () => {
    assert.equal(normalizeIranianMobile("09000000101"), "09000000101");
    assert.equal(normalizeIranianMobile("+989000000101"), "09000000101");
    assert.equal(normalizeIranianMobile("00989000000101"), "09000000101");
    assert.equal(normalizeIranianMobile("989000000101"), "09000000101");
    assert.equal(normalizeIranianMobile("9000000101"), "09000000101");
    assert.equal(normalizeIranianMobile("۰۹۰۰-۰۰۰-۰۱۰۱"), "09000000101");
    assert.equal(normalizeIranianMobile("+98 (900) 000.0101\u200c"), "09000000101");
    assert.equal(normalizeIranianMobile("٠٩٠٠٠٠٠٠١٠١"), "09000000101");
  });

  it("2. Rejects invalid and non-Iranian mobile numbers", async () => {
    for (const bad of ["02133990000", "+14155550100", "0912345", "08120000000", "0912000000012", "abc", ""]) {
      assert.equal(normalizeIranianMobile(bad), null, `Expected invalid for ${bad}`);
    }
    const res = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: "02133990000", purpose: "login" } })
    );
    assert.equal(res.status, 400);
  });

  it("3. Generates 6-digit OTP and uses dedicated OTP_SECRET distinct from SESSION_SECRET", async () => {
    assert.equal(Buffer.compare(getOtpSecretKey(), getMasterKey()) === 0, false);

    // Ensure OTP_SECRET refuses to equal SESSION_SECRET
    const savedOtp = process.env.OTP_SECRET;
    process.env.OTP_SECRET = process.env.SESSION_SECRET;
    resetOtpKeyCacheForTesting();
    try {
      assert.throws(() => getOtpSecretKey(), /must not reuse SESSION_SECRET/);
    } finally {
      process.env.OTP_SECRET = savedOtp;
      resetOtpKeyCacheForTesting();
    }

    const res = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    assert.equal(res.status, 200);
    assert.match(lastOtpFor(PHONE_A), /^\d{6}$/);
  });

  it("4. Never stores plaintext OTP in database tables", async () => {
    const res = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    const data = (await res.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);
    const db = getDb();
    const row = db
      .prepare(`SELECT code_hash FROM otp_challenges WHERE id = ?`)
      .get(data.challengeId) as { code_hash: string };
    assert.ok(row.code_hash.startsWith("hmac-sha256$"));
    assert.equal(row.code_hash.includes(code), false);
    const allChallenges = JSON.stringify(db.prepare(`SELECT * FROM otp_challenges`).all());
    const allEvents = JSON.stringify(db.prepare(`SELECT * FROM otp_rate_events`).all());
    assert.equal(allChallenges.includes(code), false);
    assert.equal(allEvents.includes(code), false);
  });

  it("5. Verifies valid OTP (including Persian digits) and sets HttpOnly SameSite=Strict cookie", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: "+989000000101", purpose: "register", fullName: "مشتری آزمایشی" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);
    const persianCode = code.replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d)));

    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: "0900 000 0101", purpose: "register", code: persianCode },
      })
    );
    assert.equal(verRes.status, 201);
    const sc = verRes.headers.get("set-cookie") ?? "";
    assert.match(sc, /HttpOnly/i);
    assert.match(sc, /SameSite=strict/i);
    assert.match(verRes.headers.get("cache-control") ?? "", /no-store/i);
  });

  it("6. Rejects incorrect OTP and increments attempt counter", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const wrong = lastOtpFor(PHONE_A) === "000000" ? "111111" : "000000";

    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "login", code: wrong },
      })
    );
    assert.equal(verRes.status, 401);
    const row = getDb()
      .prepare(`SELECT attempt_count FROM otp_challenges WHERE id = ?`)
      .get(challengeId) as { attempt_count: number };
    assert.equal(row.attempt_count, 1);
  });

  it("7. Rejects expired OTP challenge", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست انقضا" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);
    getDb()
      .prepare(`UPDATE otp_challenges SET expires_at = ? WHERE id = ?`)
      .run(new Date(Date.now() - 5000).toISOString(), challengeId);

    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "register", code },
      })
    );
    assert.equal(verRes.status, 401);
  });

  it("8. Rejects replayed OTP challenge after successful consumption", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست ریپلی" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);

    const first = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "register", code },
      })
    );
    assert.equal(first.status, 201);

    const replay = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "register", code },
      })
    );
    assert.equal(replay.status, 401);
  });

  it("9. Prevents concurrent OTP consumption (Promise.all & multi-worker SQLite lock)", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست همزمانی" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        verifyOtpPOST(
          makeReq("/api/auth/customer/verify-otp", {
            body: { challengeId, phone: PHONE_A, purpose: "register", code },
          })
        )
      )
    );
    assert.equal(results.filter((r) => r.status === 201).length, 1);
    assert.equal(results.filter((r) => r.status === 401).length, 4);

    // True multi-worker SQLite lock contention test
    const req2 = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_B, purpose: "login" },
      })
    );
    const { challengeId: cid2 } = (await req2.json()) as { challengeId: string };
    const testDbFile = path.join(TEST_ROOT, "data", "sepehr.db");
    const nowIso = new Date().toISOString();
    const changes = await Promise.all(
      Array.from({ length: 4 }, () => runWorkerConsume(testDbFile, cid2, nowIso))
    );
    assert.equal(
      changes.reduce((a, b) => a + b, 0),
      1
    );
  });

  it("10. Rejects OTP challenge purpose mismatch", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست هدف" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);

    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "login", code },
      })
    );
    assert.equal(verRes.status, 401);
  });

  it("11. Rejects OTP challenge phone mismatch", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست شماره" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);

    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_B, purpose: "register", code },
      })
    );
    assert.equal(verRes.status, 401);
  });

  it("12. Enforces maximum 5 incorrect attempts per challenge", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست سقف تلاش" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const valid = lastOtpFor(PHONE_A);
    const wrong = valid === "000000" ? "111111" : "000000";

    for (let i = 0; i < 4; i++) {
      const r = await verifyOtpPOST(
        makeReq("/api/auth/customer/verify-otp", {
          body: { challengeId, phone: PHONE_A, purpose: "register", code: wrong },
        })
      );
      assert.equal(r.status, 401);
    }

    const fifth = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "register", code: wrong },
      })
    );
    assert.equal(fifth.status, 429);

    // Even valid code is now rejected because the challenge was invalidated
    const afterExhaust = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "register", code: valid },
      })
    );
    assert.equal(afterExhaust.status, 401);
  });

  it("13. Enforces 30-second resend cooldown and succeeds after cooldown elapses", async () => {
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست ارسال مجدد" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };

    const tooSoon = await resendOtpPOST(
      makeReq("/api/auth/customer/resend-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "register" },
      })
    );
    assert.equal(tooSoon.status, 429);
    assert.ok(Number(tooSoon.headers.get("retry-after")) > 0);

    // Move timestamps back > 35s to simulate elapsed cooldown
    const past = new Date(Date.now() - 35_000).toISOString();
    getDb().prepare(`UPDATE otp_challenges SET last_sent_at = ?`).run(past);
    getDb().prepare(`UPDATE otp_rate_events SET created_at = ?`).run(past);

    const okResend = await resendOtpPOST(
      makeReq("/api/auth/customer/resend-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "register" },
      })
    );
    assert.equal(okResend.status, 200);
    const resendData = (await okResend.json()) as { challengeId: string };
    assert.notEqual(resendData.challengeId, challengeId);
  });

  it("14. Enforces per-phone rate limit (max 3 sends in 15 min) across new challenges", async () => {
    for (let i = 0; i < 3; i++) {
      const r = await requestOtpPOST(
        makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
      );
      assert.equal(r.status, 200);
      // Age only resend cooldown window (35s), keeping within 15m window
      const aged = new Date(Date.now() - (i + 1) * 40_000).toISOString();
      getDb().prepare(`UPDATE otp_rate_events SET created_at = ? WHERE created_at >= ?`).run(
        aged,
        new Date(Date.now() - 5_000).toISOString()
      );
    }
    const blocked = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    assert.equal(blocked.status, 429);
  });

  it("15. Enforces per-IP rate limit (max 5 sends in 15 min across distinct phones)", async () => {
    const phones = [PHONE_A, PHONE_B, PHONE_C, PHONE_D, PHONE_E];
    for (const p of phones) {
      const r = await requestOtpPOST(
        makeReq("/api/auth/customer/request-otp", { body: { phone: p, purpose: "login" } })
      );
      assert.equal(r.status, 200);
    }
    const sixth = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_F, purpose: "login" } })
    );
    assert.equal(sixth.status, 429);
  });

  it("16. Invalidates previous active challenge when a new challenge is issued", async () => {
    const firstRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست ابطال" },
      })
    );
    const { challengeId: cid1 } = (await firstRes.json()) as { challengeId: string };
    const code1 = lastOtpFor(PHONE_A);

    const aged = new Date(Date.now() - 40_000).toISOString();
    getDb().prepare(`UPDATE otp_rate_events SET created_at = ?`).run(aged);

    const secondRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_A, purpose: "register", fullName: "تست ابطال" },
      })
    );
    const { challengeId: cid2 } = (await secondRes.json()) as { challengeId: string };
    const code2 = lastOtpFor(PHONE_A);

    const oldVerify = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId: cid1, phone: PHONE_A, purpose: "register", code: code1 },
      })
    );
    assert.equal(oldVerify.status, 401);

    const newVerify = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId: cid2, phone: PHONE_A, purpose: "register", code: code2 },
      })
    );
    assert.equal(newVerify.status, 201);
  });

  it("17. Resolves existing unverified customer account via OTP login without resetting data", async () => {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO customers (full_name, phone, phone_normalized, phone_verified_at, email, password_hash, status, addresses_json, session_version, created_at, updated_at)
       VALUES ('مشتری قدیمی', ?, ?, NULL, 'legacy@example.test', ?, 'active', '[]', 1, ?, ?)`
    ).run(PHONE_LEGACY, PHONE_LEGACY, hashPassword("OldDemo!123"), now, now);

    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_LEGACY, purpose: "login" } })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_LEGACY);

    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_LEGACY, purpose: "login", code },
      })
    );
    assert.equal(verRes.status, 200);
    const data = (await verRes.json()) as {
      customer: { phone: string; phoneVerified: boolean; fullName: string };
    };
    assert.equal(data.customer.phone, PHONE_LEGACY);
    assert.equal(data.customer.phoneVerified, true);
    assert.equal(data.customer.fullName, "مشتری قدیمی");
  });

  it("18. Prevents duplicate customer account creation across normalized formats", async () => {
    await registerCustomer(PHONE_A, "مشتری اول");
    const aged = new Date(Date.now() - 40_000).toISOString();
    getDb().prepare(`UPDATE otp_rate_events SET created_at = ?`).run(aged);

    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: "+989000000101", purpose: "register", fullName: "تکراری" },
      })
    );
    // request-otp must stay generic (no enumeration leak)
    assert.equal(reqRes.status, 200);
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const code = lastOtpFor(PHONE_A);

    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: "00989000000101", purpose: "register", code, fullName: "تکراری" },
      })
    );
    assert.equal(verRes.status, 409);
    const cnt = getDb().prepare(`SELECT COUNT(*) AS c FROM customers`).get() as { c: number };
    assert.equal(cnt.c, 1);
  });

  it("19. Preserves existing historical order history linked by verified canonical phone", async () => {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO customers (full_name, phone, phone_normalized, phone_verified_at, email, password_hash, status, addresses_json, session_version, created_at, updated_at)
       VALUES ('سفارش قدیمی', ?, ?, NULL, '', 'otp-only', 'active', '[]', 1, ?, ?)`
    ).run(PHONE_LEGACY, PHONE_LEGACY, now, now);
    db.prepare(
      `INSERT INTO orders (customer_id, tracking_code, customer_name, customer_phone, city, address, note, subtotal_toman, discount_toman, total_toman, status, created_at)
       VALUES (NULL, 'SB-HIST-001', 'سفارش قدیمی', ?, 'تهران', 'آدرس قدیمی تست', '', 1000000, 0, 1000000, 'completed', ?)`
    ).run(PHONE_LEGACY, now);

    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_LEGACY, purpose: "login" } })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const verRes = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_LEGACY, purpose: "login", code: lastOtpFor(PHONE_LEGACY) },
      })
    );
    assert.equal(verRes.status, 200);
    const data = (await verRes.json()) as { customer: { orders: { trackingCode: string }[] } };
    assert.equal(data.customer.orders.length, 1);
    assert.equal(data.customer.orders[0].trackingCode, "SB-HIST-001");
  });

  it("20. Rejects unauthenticated account access and disables legacy password endpoints", async () => {
    const getAnon = await accountGET(
      makeReq(`/api/account?phone=${PHONE_A}`, { method: "GET" })
    );
    assert.equal(getAnon.status, 200);
    assert.equal(((await getAnon.json()) as { customer: unknown }).customer, null);

    const legacyLogin = await accountPOST(
      makeReq("/api/account", { body: { mode: "login", phone: PHONE_A, password: "x" } })
    );
    assert.equal(legacyLogin.status, 410);

    const unauthUpdate = await accountPOST(
      makeReq("/api/account", { body: { mode: "update_profile", fullName: "Hacker" } })
    );
    assert.equal(unauthUpdate.status, 401);
  });

  it("21. Prevents IDOR for orders and addresses across customers", async () => {
    const custA = await registerCustomer(PHONE_A, "مشتری الف");
    const custB = await registerCustomer(PHONE_B, "مشتری ب");
    const partId = (getDb().prepare(`SELECT id FROM parts LIMIT 1`).get() as { id: number }).id;

    // Customer B creates an order
    const ordB = await ordersPOST(
      makeReq("/api/orders", {
        cookie: custB.token,
        csrf: custB.csrfToken,
        body: {
          customerName: "مشتری ب",
          province: "تهران",
          city: "تهران",
          address: "خیابان آزادی پلاک ۱۲",
          paymentMethod: "phone",
          items: [{ partId, quantity: 1 }],
        },
      })
    );
    assert.equal(ordB.status, 201);

    // Customer A cannot read B's orders via query param or mutate B's profile/addresses via body fields
    const sesA = await sessionGET(
      makeReq(`/api/auth/customer/session?phone=${PHONE_B}&customerId=${custB.customerId}`, {
        method: "GET",
        cookie: custA.token,
      })
    );
    const sesAData = (await sesA.json()) as { customer: { id: number; orders: unknown[] } };
    assert.equal(sesAData.customer.id, custA.customerId);
    assert.equal(sesAData.customer.orders.length, 0);

    const addrMut = await accountPOST(
      makeReq("/api/account", {
        cookie: custA.token,
        csrf: custA.csrfToken,
        body: {
          mode: "update_addresses",
          phone: PHONE_B,
          customerId: custB.customerId,
          addresses: [
            {
              id: "addr-1",
              label: "خانه الف",
              province: "تهران",
              city: "تهران",
              address: "نشانی الف پلاک ۱",
              postalCode: "1234567890",
              isDefault: true,
            },
          ],
        },
      })
    );
    assert.equal(addrMut.status, 200);
    const rowB = getDb()
      .prepare(`SELECT addresses_json FROM customers WHERE id = ?`)
      .get(custB.customerId) as { addresses_json: string };
    assert.equal(rowB.addresses_json, "[]");
  });

  it("22. Rotates customer session token after re-verification", async () => {
    const first = await registerCustomer(PHONE_A, "تست چرخش");
    const aged = new Date(Date.now() - 40_000).toISOString();
    getDb().prepare(`UPDATE otp_rate_events SET created_at = ?`).run(aged);

    const req2 = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    const { challengeId } = (await req2.json()) as { challengeId: string };
    const ver2 = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        cookie: first.token,
        body: { challengeId, phone: PHONE_A, purpose: "login", code: lastOtpFor(PHONE_A) },
      })
    );
    assert.equal(ver2.status, 200);
    const secondToken = extractCustomerCookie(ver2);
    assert.ok(secondToken && secondToken !== first.token);

    const oldCheck = await sessionGET(
      makeReq("/api/auth/customer/session", { method: "GET", cookie: first.token })
    );
    assert.equal(((await oldCheck.json()) as { customer: unknown }).customer, null);
  });

  it("23. Invalidates session on logout and revokes all devices on logout_all", async () => {
    const cust = await registerCustomer(PHONE_A, "تست خروج");
    const aged = new Date(Date.now() - 40_000).toISOString();
    getDb().prepare(`UPDATE otp_rate_events SET created_at = ?`).run(aged);

    const req2 = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    const { challengeId } = (await req2.json()) as { challengeId: string };
    const login2 = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_A, purpose: "login", code: lastOtpFor(PHONE_A) },
      })
    );
    const token2 = extractCustomerCookie(login2)!;
    const csrf2 = ((await login2.json()) as { csrfToken: string }).csrfToken;

    const lo = await logoutPOST(
      makeReq("/api/auth/customer/logout", { cookie: cust.token, csrf: cust.csrfToken })
    );
    assert.equal(lo.status, 200);
    assert.match(lo.headers.get("set-cookie") ?? "", /Max-Age=0/i);

    // token2 still works until logout_all
    assert.ok(
      ((await (await sessionGET(makeReq("/api/auth/customer/session", { method: "GET", cookie: token2 }))).json()) as { customer: unknown }).customer
    );

    const loAll = await accountPOST(
      makeReq("/api/account", {
        cookie: token2,
        csrf: csrf2,
        body: { mode: "logout_all" },
      })
    );
    assert.equal(loAll.status, 200);
    const afterAll = await sessionGET(
      makeReq("/api/auth/customer/session", { method: "GET", cookie: token2 })
    );
    assert.equal(((await afterAll.json()) as { customer: unknown }).customer, null);
  });

  it("24. Enforces Origin and CSRF protection on customer auth and mutation endpoints", async () => {
    const crossOrigin = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        origin: "https://evil.example",
        body: { phone: PHONE_A, purpose: "login" },
      })
    );
    assert.equal(crossOrigin.status, 403);

    const cust = await registerCustomer(PHONE_A, "تست CSRF");
    const badCsrf = await accountPOST(
      makeReq("/api/account", {
        cookie: cust.token,
        csrf: "forged-token",
        body: { mode: "update_profile", fullName: "جدید" },
      })
    );
    assert.equal(badCsrf.status, 403);
  });

  it("25. Handles SMS provider failure safely and invalidates undelivered challenge", async () => {
    setSmsProviderForTesting({
      name: "failing_provider",
      isConfigured: true,
      async sendOtp(payload) {
        sentMessages.push(payload);
        return {
          ok: false,
          provider: "failing_provider",
          deliveryState: "failed",
          errorCode: "HTTP_ERROR",
          responseCategory: "http_500",
          durationMs: 5,
        };
      },
    });
    const res = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    assert.equal(res.status, 502);
    const ch = getDb().prepare(`SELECT invalidated_at FROM otp_challenges LIMIT 1`).get() as {
      invalidated_at: string | null;
    };
    assert.ok(ch.invalidated_at);
  });

  it("26. Handles SMS provider timeout safely via AbortController in generic_http adapter", async () => {
    const hangServer = http.createServer(() => {
      // Intentionally never responds to trigger timeout
    });
    await new Promise<void>((resolve) => hangServer.listen(0, "127.0.0.1", resolve));
    const addr = hangServer.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    setSmsProviderForTesting(null);
    process.env.SMS_PROVIDER = "generic_http";
    process.env.SMS_PROVIDER_URL = `http://127.0.0.1:${port}/send`;
    process.env.SMS_API_KEY = "test-api-key-123456";
    process.env.SMS_SENDER_LINE = "30001234";
    process.env.SMS_TIMEOUT_MS = "1000";
    process.env.SMS_MAX_RETRIES = "0";

    try {
      const res = await requestOtpPOST(
        makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
      );
      assert.equal(res.status, 504);
      const ch = getDb().prepare(`SELECT invalidated_at FROM otp_challenges LIMIT 1`).get() as {
        invalidated_at: string | null;
      };
      assert.ok(ch.invalidated_at);
    } finally {
      delete process.env.SMS_PROVIDER;
      delete process.env.SMS_PROVIDER_URL;
      delete process.env.SMS_API_KEY;
      delete process.env.SMS_SENDER_LINE;
      delete process.env.SMS_TIMEOUT_MS;
      delete process.env.SMS_MAX_RETRIES;
      hangServer.close();
    }
  });

  it("27. Fails safely (503) when SMS provider is unconfigured without fake success", async () => {
    setSmsProviderForTesting(null);
    delete process.env.SMS_PROVIDER;

    const sesRes = await sessionGET(makeReq("/api/auth/customer/session", { method: "GET" }));
    const sesData = (await sesRes.json()) as { smsConfigured: boolean; smsProvider: string };
    assert.equal(sesData.smsConfigured, false);
    assert.equal(sesData.smsProvider, "unconfigured");

    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "login" } })
    );
    assert.equal(reqRes.status, 503);
    assert.equal((getDb().prepare(`SELECT COUNT(*) AS c FROM otp_challenges`).get() as { c: number }).c, 0);
  });

  it("28. Never exposes OTP codes in API responses or console logs", async () => {
    const origLog = console.log;
    const origWarn = console.warn;
    const origErr = console.error;
    consoleCaptured.length = 0;
    console.log = (...args: unknown[]) => consoleCaptured.push(args.join(" "));
    console.warn = (...args: unknown[]) => consoleCaptured.push(args.join(" "));
    console.error = (...args: unknown[]) => consoleCaptured.push(args.join(" "));

    try {
      const reqRes = await requestOtpPOST(
        makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_A, purpose: "register", fullName: "تست افشا" } })
      );
      const reqText = await reqRes.text();
      const otp = lastOtpFor(PHONE_A);
      assert.equal(reqText.includes(otp), false);
      assert.equal(consoleCaptured.join("\n").includes(otp), false);
    } finally {
      console.log = origLog;
      console.warn = origWarn;
      console.error = origErr;
    }
  });

  it("29. Requires verified customer authentication for checkout and receipt uploads", async () => {
    const partId = (getDb().prepare(`SELECT id FROM parts LIMIT 1`).get() as { id: number }).id;

    const unauthOrder = await ordersPOST(
      makeReq("/api/orders", {
        body: {
          customerName: "ناشناس",
          customerPhone: PHONE_A,
          province: "تهران",
          city: "تهران",
          address: "نشانی تستی پلاک ۱۰",
          paymentMethod: "phone",
          items: [{ partId, quantity: 1 }],
        },
      })
    );
    assert.equal(unauthOrder.status, 401);

    const unauthReceipt = await uploadReceiptPOST(makeReq("/api/orders/upload-receipt"));
    assert.equal(unauthReceipt.status, 401);

    // Authenticated order ignores spoofed customerId / customerPhone in body
    const cust = await registerCustomer(PHONE_A, "خریدار واقعی");
    const okOrder = await ordersPOST(
      makeReq("/api/orders", {
        cookie: cust.token,
        csrf: cust.csrfToken,
        body: {
          customerId: 99999,
          customerPhone: PHONE_B,
          customerName: "خریدار واقعی",
          province: "تهران",
          city: "تهران",
          address: "نشانی خریدار واقعی پلاک ۹",
          paymentMethod: "card_to_card",
          items: [{ partId, quantity: 1 }],
        },
      })
    );
    assert.equal(okOrder.status, 201);
    const saved = getDb()
      .prepare(`SELECT customer_id, customer_phone FROM orders ORDER BY id DESC LIMIT 1`)
      .get() as { customer_id: number; customer_phone: string };
    assert.equal(saved.customer_id, cust.customerId);
    assert.equal(saved.customer_phone, PHONE_A);
  });

  it("30. Keeps admin authentication isolated and preserves real admin credentials intact", async () => {
    const cust = await registerCustomer(PHONE_A, "مشتری عادی");
    const adminAttempt = await adminMeGET(
      makeReq("/api/admin/me", { method: "GET", cookie: cust.token })
    );
    assert.equal(adminAttempt.status, 401);

    const liveDb = new DatabaseSync(REAL_DB_PATH, { readOnly: true });
    const backupDb = new DatabaseSync(BACKUP_DB_PATH, { readOnly: true });
    try {
      const liveAdmin = liveDb
        .prepare(`SELECT id, username, role, totp_enabled, last_totp_step, password_hash, updated_at FROM admin_users ORDER BY id ASC LIMIT 1`)
        .get() as {
        id: number;
        username: string;
        role: string;
        totp_enabled: number;
        last_totp_step: number;
        password_hash: string;
        updated_at: string;
      };
      const bkpAdmin = backupDb
        .prepare(`SELECT id, username, role, totp_enabled, last_totp_step, password_hash, updated_at FROM admin_users ORDER BY id ASC LIMIT 1`)
        .get() as typeof liveAdmin;

      assert.equal(liveAdmin.id, bkpAdmin.id);
      assert.equal(liveAdmin.username, bkpAdmin.username);
      assert.equal(liveAdmin.role, bkpAdmin.role);
      assert.equal(liveAdmin.totp_enabled, bkpAdmin.totp_enabled);
      assert.equal(liveAdmin.last_totp_step, bkpAdmin.last_totp_step);
      assert.equal(liveAdmin.updated_at, bkpAdmin.updated_at);

      const dLive = crypto.createHash("sha256").update(liveAdmin.password_hash).digest();
      const dBkp = crypto.createHash("sha256").update(bkpAdmin.password_hash).digest();
      assert.equal(crypto.timingSafeEqual(dLive, dBkp), true);
    } finally {
      liveDb.close();
      backupDb.close();
    }
  });
});
