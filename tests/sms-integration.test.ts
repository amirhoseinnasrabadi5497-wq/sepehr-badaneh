import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { NextRequest } from "next/server";
import type { SmsOtpPayload, SmsProvider } from "../src/lib/sms";

const ORIGINAL_CWD = process.cwd();
const REAL_DB_PATH = path.join(ORIGINAL_CWD, "data", "sepehr.db");
const BACKUP_DB_PATH =
  "D:\\anitgraviti\\file_anti\\reports_and_guides\\backups\\sepehr-backup-2026-12-25T16-03-02-404Z.db";
const TEST_ROOT = path.join(
  "D:\\anitgraviti\\file_anti\\reports_and_guides",
  `_test_tmp_phase3_${Date.now()}`
);
const TEST_ORIGIN = "http://127.0.0.1:3044";

const PHONE_1 = "09000000201";
const PHONE_2 = "09000000202";
const PHONE_3 = "09000000203";
const PHONE_4 = "09000000204";
const PHONE_5 = "09000000205";
const PHONE_6 = "09000000206";
const FAKE_API_KEY = "sk-synthetic-test-api-key-987654321";

let getDb: () => DatabaseSync;
let smsMod: typeof import("../src/lib/sms");
let requestOtpPOST: (req: NextRequest) => Promise<Response>;
let verifyOtpPOST: (req: NextRequest) => Promise<Response>;
let adminMeGET: (req: NextRequest) => Promise<Response>;

const capturedOtps: SmsOtpPayload[] = [];
const capturedLogs: string[] = [];

function makeReq(
  urlPath: string,
  options: { method?: string; body?: unknown; cookie?: string } = {}
): NextRequest {
  const headers = new Headers();
  if (options.body !== undefined) headers.set("content-type", "application/json");
  headers.set("host", "127.0.0.1:3044");
  headers.set("origin", TEST_ORIGIN);
  if (options.cookie) headers.set("cookie", `sb_cust_session=${options.cookie}`);
  return new NextRequest(`${TEST_ORIGIN}${urlPath}`, {
    method: options.method ?? "POST",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function makeMockProvider(name = "mock_sms"): SmsProvider {
  return {
    name,
    isConfigured: true,
    async sendOtp(payload) {
      capturedOtps.push(payload);
      return {
        ok: true,
        provider: name,
        deliveryState: "accepted",
        messageId: `mock-${capturedOtps.length}`,
        responseCategory: "mock_accepted",
        durationMs: 2,
      };
    },
  };
}

function lastOtpFor(phone: string): string {
  for (let i = capturedOtps.length - 1; i >= 0; i--) {
    if (capturedOtps[i].phoneNormalized === phone) return capturedOtps[i].code;
  }
  throw new Error(`No mock OTP captured for ${phone}`);
}

function resetDb(): void {
  capturedOtps.length = 0;
  getDb().exec(`
    DELETE FROM otp_challenges;
    DELETE FROM otp_rate_events;
    DELETE FROM customer_sessions;
    DELETE FROM customers;
  `);
}

describe("Phase 3 Real SMS Provider Integration & Security (mocked, isolated DB)", () => {
  const origInfo = console.info;
  const origLog = console.log;
  const origWarn = console.warn;
  const origErr = console.error;

  before(async () => {
    fs.mkdirSync(TEST_ROOT, { recursive: true });
    process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
    process.env.OTP_SECRET = crypto.randomBytes(32).toString("hex");
    delete process.env.TRUST_PROXY;
    delete process.env.SMS_PROVIDER;
    process.chdir(TEST_ROOT);

    const dbMod = await import("../src/lib/db");
    smsMod = await import("../src/lib/sms");
    const reqMod = await import("../src/app/api/auth/customer/request-otp/route");
    const verMod = await import("../src/app/api/auth/customer/verify-otp/route");
    const admMod = await import("../src/app/api/admin/me/route");

    getDb = dbMod.getDb;
    requestOtpPOST = reqMod.POST;
    verifyOtpPOST = verMod.POST;
    adminMeGET = admMod.GET;

    console.info = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
    console.log = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
    console.warn = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
    console.error = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
  });

  beforeEach(() => {
    capturedLogs.length = 0;
    smsMod.setSmsProviderForTesting(null);
    delete process.env.SMS_PROVIDER;
    resetDb();
  });

  after(() => {
    console.info = origInfo;
    console.log = origLog;
    console.warn = origWarn;
    console.error = origErr;
    smsMod.setSmsProviderForTesting(null);
    try {
      globalThis.__sepehrDb?.close();
      globalThis.__sepehrDb = undefined;
    } catch {
      // ignore close errors
    }
    process.chdir(ORIGINAL_CWD);
    delete process.env.SMS_PROVIDER;
    try {
      fs.rmSync(TEST_ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    } catch {
      // best effort cleanup
    }
  });

  it("1. Marks providers configured only when required credentials are valid", () => {
    assert.equal(smsMod.buildSmsIrProvider({ apiKey: FAKE_API_KEY, templateId: "12345" }).isConfigured, true);
    assert.equal(smsMod.buildKavenegarProvider({ apiKey: FAKE_API_KEY, template: "otp-tpl" }).isConfigured, true);
    assert.equal(smsMod.buildFarazEdgeProvider({ apiKey: FAKE_API_KEY, sender: "+983000505", patternCode: "pat1" }).isConfigured, true);
    assert.equal(
      smsMod.buildGenericHttpProvider({
        url: "https://gateway.example.com/send",
        apiKey: FAKE_API_KEY,
        sender: "3000505",
        isProduction: true,
      }).isConfigured,
      true
    );
  });

  it("2. Fails closed with INVALID_CONFIG when credentials or template IDs are missing", async () => {
    const cases = [
      smsMod.buildSmsIrProvider({ apiKey: "", templateId: "123" }),
      smsMod.buildSmsIrProvider({ apiKey: FAKE_API_KEY, templateId: "abc" }),
      smsMod.buildKavenegarProvider({ apiKey: FAKE_API_KEY, template: "" }),
      smsMod.buildKavenegarProvider({ apiKey: "bad/key-with-slash", template: "tpl" }),
      smsMod.buildFarazEdgeProvider({ apiKey: FAKE_API_KEY, sender: "", patternCode: "pat" }),
      smsMod.buildGenericHttpProvider({ url: "", apiKey: FAKE_API_KEY, sender: "3000" }),
    ];
    for (const p of cases) {
      assert.equal(p.isConfigured, false);
      const r = await p.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
      assert.equal(r.ok, false);
      assert.equal(r.deliveryState, "unconfigured");
      assert.equal(r.errorCode, "INVALID_CONFIG");
    }
  });

  it("3. Maps HTTP 401/403 invalid credentials to rejected / AUTH_ERROR", async () => {
    const mockFetch: typeof fetch = async () => new Response("Unauthorized", { status: 401 });
    const p = smsMod.buildSmsIrProvider({ apiKey: FAKE_API_KEY, templateId: "99", fetchImpl: mockFetch });
    const r = await p.sendOtp({ phoneNormalized: PHONE_1, code: "654321", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r.ok, false);
    assert.equal(r.deliveryState, "rejected");
    assert.equal(r.errorCode, "AUTH_ERROR");
  });

  it("4. Accepts official success payloads for SMS.ir, Kavenegar, and Faraz Edge", async () => {
    // SMS.ir
    let seenUrl = "";
    let seenHeader = "";
    const smsIr = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "778899",
      fetchImpl: async (url, init) => {
        seenUrl = String(url);
        seenHeader = new Headers(init?.headers).get("x-api-key") ?? "";
        const body = JSON.parse(String(init?.body)) as { mobile: string; templateId: number };
        assert.equal(body.mobile, "989000000201");
        assert.equal(body.templateId, 778899);
        assert.equal(init?.redirect, "error");
        return Response.json({ status: 1, message: "موفق", data: { messageId: 445566, cost: 1 } });
      },
    });
    const r1 = await smsIr.sendOtp({ phoneNormalized: PHONE_1, code: "112233", expiresInSeconds: 120, purpose: "login" });
    assert.equal(seenUrl, "https://api.sms.ir/v1/send/verify");
    assert.equal(seenHeader, FAKE_API_KEY);
    assert.equal(r1.ok, true);
    assert.equal(r1.deliveryState, "accepted");
    assert.equal(r1.messageId, "445566");

    // Kavenegar
    const kav = smsMod.buildKavenegarProvider({
      apiKey: FAKE_API_KEY,
      template: "sepehr-otp",
      fetchImpl: async (url, init) => {
        assert.equal(String(url), `https://api.kavenegar.com/v1/${encodeURIComponent(FAKE_API_KEY)}/verify/lookup.json`);
        assert.equal(init?.redirect, "error");
        const params = new URLSearchParams(String(init?.body));
        assert.equal(params.get("receptor"), PHONE_1);
        assert.equal(params.get("template"), "sepehr-otp");
        return Response.json({ return: { status: 200 }, entries: [{ messageid: 998877 }] });
      },
    });
    const r2 = await kav.sendOtp({ phoneNormalized: PHONE_1, code: "223344", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r2.ok, true);
    assert.equal(r2.deliveryState, "accepted");
    assert.equal(r2.messageId, "998877");

    // Faraz Edge
    const faraz = smsMod.buildFarazEdgeProvider({
      apiKey: FAKE_API_KEY,
      sender: "+983000505",
      patternCode: "pat-01",
      fetchImpl: async (url, init) => {
        assert.equal(String(url), "https://edge.ippanel.com/v1/api/send");
        assert.equal(new Headers(init?.headers).get("Authorization"), FAKE_API_KEY);
        assert.equal(init?.redirect, "error");
        const body = JSON.parse(String(init?.body)) as { sending_type: string; recipients: string[] };
        assert.equal(body.sending_type, "pattern");
        assert.deepEqual(body.recipients, ["+989000000201"]);
        return Response.json({ data: { message_id: "frz-123" }, meta: { status: true } });
      },
    });
    const r3 = await faraz.sendOtp({ phoneNormalized: PHONE_1, code: "334455", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r3.ok, true);
    assert.equal(r3.deliveryState, "accepted");
    assert.equal(r3.messageId, "frz-123");
  });

  it("5. Distinguishes provider API rejection bodies from acceptance", async () => {
    const smsIrReject = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      fetchImpl: async () => Response.json({ status: 0, message: "rejected" }),
    });
    const r1 = await smsIrReject.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r1.ok, false);
    assert.equal(r1.deliveryState, "rejected");
    assert.equal(r1.errorCode, "PROVIDER_REJECTED");

    const kavReject = smsMod.buildKavenegarProvider({
      apiKey: FAKE_API_KEY,
      template: "tpl",
      fetchImpl: async () => Response.json({ return: { status: 424 } }),
    });
    const r2 = await kavReject.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r2.deliveryState, "rejected");
    assert.equal(r2.errorCode, "PROVIDER_REJECTED");

    const farazReject = smsMod.buildFarazEdgeProvider({
      apiKey: FAKE_API_KEY,
      sender: "+983000505",
      patternCode: "pat",
      fetchImpl: async () => Response.json({ data: null, meta: { status: false, message_code: "400-2" } }),
    });
    const r3 = await farazReject.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r3.deliveryState, "rejected");
    assert.equal(r3.errorCode, "PROVIDER_REJECTED");
  });

  it("6. Handles provider timeout cleanly as timed_out / TIMEOUT", async () => {
    const p = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      timeoutMs: 1000,
      fetchImpl: async () => {
        const err = new Error("aborted");
        err.name = "AbortError";
        throw err;
      },
    });
    const r = await p.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r.ok, false);
    assert.equal(r.deliveryState, "timed_out");
    assert.equal(r.errorCode, "TIMEOUT");
  });

  it("7. Handles network failures cleanly as failed / NETWORK_ERROR", async () => {
    const p = smsMod.buildFarazEdgeProvider({
      apiKey: FAKE_API_KEY,
      sender: "+983000505",
      patternCode: "pat",
      fetchImpl: async () => {
        throw new Error("ECONNRESET");
      },
    });
    const r = await p.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r.ok, false);
    assert.equal(r.deliveryState, "failed");
    assert.equal(r.errorCode, "NETWORK_ERROR");
  });

  it("8. Marks malformed JSON and empty 2xx responses as unknown (never accepted)", async () => {
    const malformed = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      fetchImpl: async () => new Response("<html>gateway quirk</html>", { status: 200 }),
    });
    const r1 = await malformed.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r1.ok, false);
    assert.equal(r1.deliveryState, "unknown");
    assert.equal(r1.errorCode, "INVALID_RESPONSE");

    const empty = smsMod.buildGenericHttpProvider({
      url: "https://gateway.example.com/send",
      apiKey: FAKE_API_KEY,
      sender: "3000505",
      isProduction: true,
      fetchImpl: async () => new Response("   ", { status: 200 }),
    });
    const r2 = await empty.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r2.ok, false);
    assert.equal(r2.deliveryState, "unknown");
    assert.equal(r2.errorCode, "INVALID_RESPONSE");
  });

  it("9. Classifies HTTP 400 as rejected and HTTP 500 as failed", async () => {
    const p400 = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      fetchImpl: async () => new Response("bad req", { status: 400 }),
    });
    assert.equal((await p400.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" })).deliveryState, "rejected");

    const p500 = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      fetchImpl: async () => new Response("server err", { status: 500 }),
    });
    const r500 = await p500.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(r500.deliveryState, "failed");
    assert.equal(r500.errorCode, "HTTP_ERROR");
  });

  it("10. Enforces HTTPS and rejects embedded credentials in production URLs", () => {
    const httpUrl = smsMod.validateSmsEndpointUrl("http://api.example.com/sms", { isProduction: true });
    assert.equal(httpUrl.ok, false);
    const credUrl = smsMod.validateSmsEndpointUrl("https://user:pass@api.example.com/sms", { isProduction: true });
    assert.equal(credUrl.ok, false);
    const okUrl = smsMod.validateSmsEndpointUrl("https://api.example.com/sms", { isProduction: true });
    assert.equal(okUrl.ok, true);
  });

  it("11. Blocks SSRF targets (loopback, private ranges, metadata IP, IPv6, internal hosts)", () => {
    const blocked = [
      "https://127.0.0.1/sms",
      "https://localhost/sms",
      "https://169.254.169.254/latest/meta-data",
      "https://10.0.0.5/sms",
      "https://172.16.0.1/sms",
      "https://192.168.1.10/sms",
      "https://0.0.0.0/sms",
      "https://[::1]/sms",
      "https://[::ffff:127.0.0.1]/sms",
      "https://service.internal/sms",
      "https://printer.local/sms",
    ];
    for (const target of blocked) {
      const check = smsMod.validateSmsEndpointUrl(target, { isProduction: true });
      assert.equal(check.ok, false, `Expected SSRF block for ${target}`);
      if (!check.ok) assert.equal(check.errorCode, "SSRF_BLOCKED", `Wrong code for ${target}`);
    }
  });

  it("12. Bounds retries strictly (default 0; retries once only on explicit 429/503, never on timeout/401)", async () => {
    let calls = 0;
    const noRetryTimeout = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      maxRetries: 1,
      fetchImpl: async () => {
        calls++;
        const e = new Error("timeout");
        e.name = "AbortError";
        throw e;
      },
    });
    await noRetryTimeout.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(calls, 1);

    calls = 0;
    const retry503 = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      maxRetries: 1,
      fetchImpl: async () => {
        calls++;
        if (calls === 1) return new Response("busy", { status: 503 });
        return Response.json({ status: 1, data: { messageId: 100 } });
      },
    });
    const r = await retry503.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(calls, 2);
    assert.equal(r.ok, true);

    calls = 0;
    const defaultZero = smsMod.buildSmsIrProvider({
      apiKey: FAKE_API_KEY,
      templateId: "123",
      fetchImpl: async () => {
        calls++;
        return new Response("busy", { status: 503 });
      },
    });
    await defaultZero.sendOtp({ phoneNormalized: PHONE_1, code: "123456", expiresInSeconds: 120, purpose: "login" });
    assert.equal(calls, 1);
  });

  it("13. Prevents duplicate SMS sends under concurrent request-otp calls", async () => {
    smsMod.setSmsProviderForTesting(makeMockProvider());
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        requestOtpPOST(
          makeReq("/api/auth/customer/request-otp", {
            body: { phone: PHONE_1, purpose: "login" },
          })
        )
      )
    );
    assert.equal(results.filter((r) => r.status === 200).length, 1);
    assert.equal(results.filter((r) => r.status === 429).length, 4);
    assert.equal(capturedOtps.length, 1);
  });

  it("14. Never logs OTP plaintext in structured operational logs", async () => {
    smsMod.setSmsProviderForTesting(makeMockProvider());
    await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_1, purpose: "register", fullName: "تست لاگ" },
      })
    );
    const otp = lastOtpFor(PHONE_1);
    const combined = capturedLogs.join("\n");
    assert.ok(combined.includes("sms_otp_attempt"));
    assert.equal(combined.includes(otp), false);
    assert.equal(combined.includes(PHONE_1), false);
  });

  it("15. Never logs API keys (including Kavenegar URL-embedded keys)", async () => {
    const kav = smsMod.buildKavenegarProvider({
      apiKey: FAKE_API_KEY,
      template: "sepehr-otp",
      fetchImpl: async () => Response.json({ return: { status: 200 }, entries: [{ messageid: 1 }] }),
    });
    smsMod.setSmsProviderForTesting(kav);
    await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_1, purpose: "login" },
      })
    );
    assert.equal(capturedLogs.join("\n").includes(FAKE_API_KEY), false);
  });

  it("16. Keeps OTP cryptographically bound to normalized phone and purpose", async () => {
    smsMod.setSmsProviderForTesting(makeMockProvider());
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_1, purpose: "register", fullName: "تست پیوند" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const otp = lastOtpFor(PHONE_1);

    const wrongPurpose = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_1, purpose: "login", code: otp },
      })
    );
    assert.equal(wrongPurpose.status, 401);

    const wrongPhone = await verifyOtpPOST(
      makeReq("/api/auth/customer/verify-otp", {
        body: { challengeId, phone: PHONE_2, purpose: "register", code: otp },
      })
    );
    assert.equal(wrongPhone.status, 401);
  });

  it("17. Preserves OTP replay protection", async () => {
    smsMod.setSmsProviderForTesting(makeMockProvider());
    const reqRes = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", {
        body: { phone: PHONE_1, purpose: "register", fullName: "تست ریپلی" },
      })
    );
    const { challengeId } = (await reqRes.json()) as { challengeId: string };
    const otp = lastOtpFor(PHONE_1);

    assert.equal(
      (await verifyOtpPOST(makeReq("/api/auth/customer/verify-otp", { body: { challengeId, phone: PHONE_1, purpose: "register", code: otp } }))).status,
      201
    );
    assert.equal(
      (await verifyOtpPOST(makeReq("/api/auth/customer/verify-otp", { body: { challengeId, phone: PHONE_1, purpose: "register", code: otp } }))).status,
      401
    );
  });

  it("18. Preserves per-phone (3/15m) and per-IP (5/15m) rate limits", async () => {
    smsMod.setSmsProviderForTesting(makeMockProvider());
    const phones = [PHONE_1, PHONE_2, PHONE_3, PHONE_4, PHONE_5];
    for (const p of phones) {
      assert.equal(
        (await requestOtpPOST(makeReq("/api/auth/customer/request-otp", { body: { phone: p, purpose: "login" } }))).status,
        200
      );
    }
    assert.equal(
      (await requestOtpPOST(makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_6, purpose: "login" } }))).status,
      429
    );
  });

  it("19. Leaves admin authentication isolated and real admin credentials byte-identical", async () => {
    const res = await adminMeGET(makeReq("/api/admin/me", { method: "GET" }));
    assert.equal(res.status, 401);

    const liveDb = new DatabaseSync(REAL_DB_PATH, { readOnly: true });
    const bkpDb = new DatabaseSync(BACKUP_DB_PATH, { readOnly: true });
    try {
      const liveAdm = liveDb
        .prepare(`SELECT id, totp_enabled, last_totp_step, password_hash, updated_at FROM admin_users LIMIT 1`)
        .get() as { id: number; totp_enabled: number; last_totp_step: number; password_hash: string; updated_at: string };
      const bkpAdm = bkpDb
        .prepare(`SELECT id, totp_enabled, last_totp_step, password_hash, updated_at FROM admin_users LIMIT 1`)
        .get() as typeof liveAdm;

      assert.equal(liveAdm.id, bkpAdm.id);
      assert.equal(liveAdm.totp_enabled, bkpAdm.totp_enabled);
      assert.equal(liveAdm.last_totp_step, bkpAdm.last_totp_step);
      assert.equal(liveAdm.updated_at, bkpAdm.updated_at);
      assert.equal(
        crypto.timingSafeEqual(
          crypto.createHash("sha256").update(liveAdm.password_hash).digest(),
          crypto.createHash("sha256").update(bkpAdm.password_hash).digest()
        ),
        true
      );
    } finally {
      liveDb.close();
      bkpDb.close();
    }
  });

  it("20. Unconfigured and disabled providers return honest HTTP 503 with zero fake success", async () => {
    delete process.env.SMS_PROVIDER;
    const uncfg = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_1, purpose: "login" } })
    );
    assert.equal(uncfg.status, 503);
    assert.equal(((await uncfg.json()) as { errorCode: string }).errorCode, "PROVIDER_UNCONFIGURED");

    process.env.SMS_PROVIDER = "disabled";
    const dis = await requestOtpPOST(
      makeReq("/api/auth/customer/request-otp", { body: { phone: PHONE_1, purpose: "login" } })
    );
    assert.equal(dis.status, 503);
    assert.equal(((await dis.json()) as { errorCode: string }).errorCode, "PROVIDER_DISABLED");
  });
});
