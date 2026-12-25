import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { Worker } from "node:worker_threads";
import { DatabaseSync } from "node:sqlite";
import { NextRequest } from "next/server";

const ORIGINAL_CWD = process.cwd();
const REAL_DB_PATH = path.join(ORIGINAL_CWD, "data", "sepehr.db");
const BACKUP_DB_PATH =
  "D:\\anitgraviti\\file_anti\\reports_and_guides\\backups\\sepehr-backup-2026-12-25T13-42-02-767Z.db";
const TEST_ROOT = path.join(
  "D:\\anitgraviti\\file_anti\\reports_and_guides",
  `_test_tmp_phase1_${Date.now()}`
);
const TEST_ORIGIN = "http://127.0.0.1:3044";
const ADMIN_USER = "testadmin";
const INITIAL_TEST_PW = "TempAdmin!Pass123";
const ROTATED_TEST_PW = "NewAdmin!Pass456";

type LoginPost = (req: NextRequest) => Promise<Response>;
type LogoutPost = (req: NextRequest) => Promise<Response>;
type TotpGet = (req: NextRequest) => Promise<Response>;
type TotpPost = (req: NextRequest) => Promise<Response>;
type PasswordPost = (req: NextRequest) => Promise<Response>;
type MeGet = (req: NextRequest) => Promise<Response>;

let getDb: () => DatabaseSync;
let hashPassword: (pw: string) => string;
let encryptSecret: (s: string) => string;
let decryptSecret: (s: string) => string;
let getClientIp: (req: NextRequest) => string;
let isHttpsRequest: (req: NextRequest) => boolean;
let generateTotpSecret: () => string;
let generateTotpCodeForTime: (secret: string, timestampMs?: number) => string;
let getTotpStep: (timestampMs?: number) => number;
let verifyTotpCodeWithStep: (
  secret: string,
  code: string,
  opts?: { window?: number; timestampMs?: number }
) => { valid: boolean; step: number | null };
let consumeTotpStep: (db: DatabaseSync, userId: number, step: number) => boolean;
let generateRecoveryCodes: (count?: number) => string[];
let hashRecoveryCode: (code: string) => string;
let consumeRecoveryCode: (
  db: DatabaseSync,
  userId: number,
  inputCode: string
) => boolean;
let SESSION_COOKIE_NAME: string;
let checkLoginRateLimit: (
  ip: string,
  username: string
) => { allowed: boolean; retryAfterSeconds: number };
let recordLoginAttempt: (ip: string, username: string, succeeded: boolean) => void;

let loginPOST: LoginPost;
let logoutPOST: LogoutPost;
let totpGET: TotpGet;
let totpPOST: TotpPost;
let passwordPOST: PasswordPost;
let meGET: MeGet;

function makeJsonReq(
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
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  headers.set("host", "127.0.0.1:3044");
  if (options.origin !== null) {
    headers.set("origin", options.origin ?? TEST_ORIGIN);
  }
  if (options.cookie) {
    headers.set("cookie", `${SESSION_COOKIE_NAME}=${options.cookie}`);
  }
  if (options.csrf) {
    headers.set("x-csrf-token", options.csrf);
  }
  return new NextRequest(`${TEST_ORIGIN}${urlPath}`, {
    method: options.method ?? "POST",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function extractSessionCookie(res: Response): string | undefined {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = setCookie.match(/sb_session=([^;]*)/);
  return match?.[1] || undefined;
}

function getTestUserId(): number {
  const row = getDb()
    .prepare(`SELECT id FROM admin_users WHERE username = ?`)
    .get(ADMIN_USER) as { id: number };
  return row.id;
}

function resetTestAdmin(params?: { password?: string }): void {
  const db = getDb();
  const pwHash = hashPassword(params?.password ?? INITIAL_TEST_PW);
  db.exec(`DELETE FROM sessions; DELETE FROM login_attempts; DELETE FROM audit_logs;`);
  const existing = db
    .prepare(`SELECT id FROM admin_users WHERE username = ?`)
    .get(ADMIN_USER) as { id: number } | undefined;
  const now = new Date().toISOString();
  if (!existing) {
    db.prepare(
      `INSERT INTO admin_users
        (username, display_name, password_hash, role, totp_secret, totp_pending_secret, totp_enabled, recovery_codes_json, last_totp_step, failed_attempts, locked_until, created_at, updated_at)
       VALUES (?, ?, ?, 'admin', NULL, NULL, 0, '[]', -1, 0, NULL, ?, ?)`
    ).run(ADMIN_USER, "مدیر آزمایشی", pwHash, now, now);
  } else {
    db.prepare(
      `UPDATE admin_users
       SET password_hash = ?, totp_secret = NULL, totp_pending_secret = NULL,
           totp_enabled = 0, recovery_codes_json = '[]', last_totp_step = -1,
           failed_attempts = 0, locked_until = NULL, updated_at = ?
       WHERE id = ?`
    ).run(pwHash, now, existing.id);
  }
}

async function loginAsTestAdmin(
  password = INITIAL_TEST_PW,
  totpCode?: string,
  extraHeaders?: Record<string, string>,
  existingCookie?: string
): Promise<{ res: Response; token?: string; csrfToken?: string; data: Record<string, unknown> }> {
  const res = await loginPOST(
    makeJsonReq("/api/admin/login", {
      body: { username: ADMIN_USER, password, totpCode },
      headers: extraHeaders,
      cookie: existingCookie,
    })
  );
  const data = (await res.json()) as Record<string, unknown>;
  return {
    res,
    token: extractSessionCookie(res),
    csrfToken: typeof data.csrfToken === "string" ? data.csrfToken : undefined,
    data,
  };
}

function runWorkerUpdate(
  dbPath: string,
  sql: string,
  params: (string | number)[]
): Promise<number> {
  return new Promise((resolve, reject) => {
    const workerCode = `
      const { parentPort, workerData } = require("node:worker_threads");
      const { DatabaseSync } = require("node:sqlite");
      const db = new DatabaseSync(workerData.dbPath);
      db.exec("PRAGMA busy_timeout = 5000;");
      try {
        const res = db.prepare(workerData.sql).run(...workerData.params);
        parentPort.postMessage({ changes: Number(res.changes) });
      } catch (err) {
        parentPort.postMessage({ error: String(err) });
      } finally {
        db.close();
      }
    `;
    const worker = new Worker(workerCode, {
      eval: true,
      workerData: { dbPath, sql, params },
    });
    worker.once("message", (msg: { changes?: number; error?: string }) => {
      if (msg.error) reject(new Error(msg.error));
      else resolve(msg.changes ?? 0);
    });
    worker.once("error", reject);
  });
}

describe("Phase 1 Admin Security Hardening (isolated DB)", () => {
  before(async () => {
    fs.mkdirSync(TEST_ROOT, { recursive: true });
    process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
    delete process.env.TRUST_PROXY;
    process.chdir(TEST_ROOT);

    const dbMod = await import("../src/lib/db");
    const secMod = await import("../src/lib/security");
    const totpMod = await import("../src/lib/totp");
    const authMod = await import("../src/lib/auth");
    const loginMod = await import("../src/app/api/admin/login/route");
    const logoutMod = await import("../src/app/api/admin/logout/route");
    const totpRouteMod = await import("../src/app/api/admin/security/totp/route");
    const pwRouteMod = await import("../src/app/api/admin/security/password/route");
    const meRouteMod = await import("../src/app/api/admin/me/route");

    getDb = dbMod.getDb;
    hashPassword = secMod.hashPassword;
    encryptSecret = secMod.encryptSecret;
    decryptSecret = secMod.decryptSecret;
    getClientIp = secMod.getClientIp;
    isHttpsRequest = secMod.isHttpsRequest;
    generateTotpSecret = totpMod.generateTotpSecret;
    generateTotpCodeForTime = totpMod.generateTotpCodeForTime;
    getTotpStep = totpMod.getTotpStep;
    verifyTotpCodeWithStep = totpMod.verifyTotpCodeWithStep;
    consumeTotpStep = totpMod.consumeTotpStep;
    generateRecoveryCodes = totpMod.generateRecoveryCodes;
    hashRecoveryCode = totpMod.hashRecoveryCode;
    consumeRecoveryCode = totpMod.consumeRecoveryCode;
    SESSION_COOKIE_NAME = authMod.SESSION_COOKIE_NAME;
    checkLoginRateLimit = authMod.checkLoginRateLimit;
    recordLoginAttempt = authMod.recordLoginAttempt;

    loginPOST = loginMod.POST;
    logoutPOST = logoutMod.POST;
    totpGET = totpRouteMod.GET;
    totpPOST = totpRouteMod.POST;
    passwordPOST = pwRouteMod.POST;
    meGET = meRouteMod.GET;

    resetTestAdmin();
  });

  after(() => {
    try {
      globalThis.__sepehrDb?.close();
      globalThis.__sepehrDb = undefined;
    } catch {
      // ignore close errors
    }
    process.chdir(ORIGINAL_CWD);
    delete process.env.TRUST_PROXY;
    try {
      fs.rmSync(TEST_ROOT, { recursive: true, force: true });
    } catch {
      // best effort cleanup on Windows
    }
  });

  it("1. Accepts valid RFC 6238 TOTP code", () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const code = generateTotpCodeForTime(secret, now);
    const res = verifyTotpCodeWithStep(secret, code, { timestampMs: now });
    assert.equal(res.valid, true);
    assert.equal(res.step, getTotpStep(now));
  });

  it("2. Rejects invalid TOTP code", () => {
    const secret = generateTotpSecret();
    assert.equal(verifyTotpCodeWithStep(secret, "abcdef").valid, false);
    assert.equal(verifyTotpCodeWithStep(secret, "12345").valid, false);
    const now = Date.now();
    const validCode = generateTotpCodeForTime(secret, now);
    const wrongCode = validCode === "000000" ? "111111" : "000000";
    assert.equal(verifyTotpCodeWithStep(secret, wrongCode, { timestampMs: now }).valid, false);
  });

  it("3. Rejects expired TOTP code outside ±1 step skew window", () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const oldCode = generateTotpCodeForTime(secret, now - 65_000); // > 2 steps ago
    const futureCode = generateTotpCodeForTime(secret, now + 65_000);
    assert.equal(verifyTotpCodeWithStep(secret, oldCode, { timestampMs: now }).valid, false);
    assert.equal(verifyTotpCodeWithStep(secret, futureCode, { timestampMs: now }).valid, false);
  });

  it("4. Rejects replayed TOTP step and older steps on login", async () => {
    resetTestAdmin();
    const db = getDb();
    const userId = getTestUserId();
    const secret = generateTotpSecret();
    db.prepare(
      `UPDATE admin_users SET totp_secret = ?, totp_enabled = 1, last_totp_step = -1 WHERE id = ?`
    ).run(encryptSecret(secret), userId);

    const now = Date.now();
    const code = generateTotpCodeForTime(secret, now);

    const first = await loginAsTestAdmin(INITIAL_TEST_PW, code);
    assert.equal(first.res.status, 200);
    assert.ok(first.token);

    // Same code replayed in the same time window must be rejected
    const replay = await loginAsTestAdmin(INITIAL_TEST_PW, code);
    assert.equal(replay.res.status, 401);
    assert.equal(replay.data.requiresTotp, true);

    // Older step (still inside ±1 skew window) must also be rejected
    const prevCode = generateTotpCodeForTime(secret, now - 30_000);
    if (prevCode !== code) {
      const older = await loginAsTestAdmin(INITIAL_TEST_PW, prevCode);
      assert.equal(older.res.status, 401);
    }
  });

  it("5. Prevents concurrent TOTP replay (in-process & multi-worker SQLite lock)", async () => {
    resetTestAdmin();
    const db = getDb();
    const userId = getTestUserId();
    const secret = generateTotpSecret();
    db.prepare(
      `UPDATE admin_users SET totp_secret = ?, totp_enabled = 1, last_totp_step = -1 WHERE id = ?`
    ).run(encryptSecret(secret), userId);

    const now = Date.now();
    const code = generateTotpCodeForTime(secret, now);

    const attempts = await Promise.all(
      Array.from({ length: 5 }, () => loginAsTestAdmin(INITIAL_TEST_PW, code))
    );
    const successes = attempts.filter((a) => a.res.status === 200);
    const rejections = attempts.filter((a) => a.res.status === 401);
    assert.equal(successes.length, 1);
    assert.equal(rejections.length, 4);

    // True concurrent multi-connection worker_threads race on consumeTotpStep SQL
    const nextStep = getTotpStep(now) + 5;
    const testDbFile = path.join(TEST_ROOT, "data", "sepehr.db");
    const sql = `UPDATE admin_users SET last_totp_step = ?, updated_at = ? WHERE id = ? AND last_totp_step < ?`;
    const workerResults = await Promise.all(
      Array.from({ length: 4 }, () =>
        runWorkerUpdate(testDbFile, sql, [nextStep, new Date().toISOString(), userId, nextStep])
      )
    );
    assert.equal(
      workerResults.reduce((a, b) => a + b, 0),
      1
    );
    assert.equal(consumeTotpStep(db, userId, nextStep), false);
    assert.equal(consumeTotpStep(db, userId, nextStep - 1), false);
  });

  it("6. Requires valid confirmation code before enabling TOTP and blocks immediate replay", async () => {
    resetTestAdmin();
    const login = await loginAsTestAdmin();
    assert.equal(login.res.status, 200);

    const setupRes = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "setup" },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(setupRes.status, 200);
    assert.equal(setupRes.headers.get("cache-control"), "no-store");
    const setupData = (await setupRes.json()) as {
      secret: string;
      otpauthUri: string;
      qrDataUrl: string;
    };
    assert.ok(setupData.secret.length >= 26);
    assert.ok(setupData.otpauthUri.startsWith("otpauth://totp/"));
    assert.ok(setupData.qrDataUrl.startsWith("data:image/png;base64,"));

    // Pending secret must be encrypted at rest (not plaintext) and TOTP must remain disabled
    const dbRow = getDb()
      .prepare(`SELECT totp_enabled, totp_pending_secret, totp_secret FROM admin_users WHERE id = ?`)
      .get(getTestUserId()) as {
      totp_enabled: number;
      totp_pending_secret: string | null;
      totp_secret: string | null;
    };
    assert.equal(dbRow.totp_enabled, 0);
    assert.equal(dbRow.totp_secret, null);
    assert.ok(dbRow.totp_pending_secret);
    assert.equal(dbRow.totp_pending_secret.includes(setupData.secret), false);
    assert.equal(decryptSecret(dbRow.totp_pending_secret), setupData.secret);

    // Wrong code must fail without enabling
    const badEnable = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "enable", code: "000000" },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(badEnable.status, 400);

    // Valid code enables TOTP, records last_totp_step, returns 8 hashed-only recovery codes
    const now = Date.now();
    const validCode = generateTotpCodeForTime(setupData.secret, now);
    const okEnable = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "enable", code: validCode },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(okEnable.status, 200);
    const enableData = (await okEnable.json()) as {
      enabled: boolean;
      recoveryCodes: string[];
      remainingRecoveryCodesCount: number;
    };
    assert.equal(enableData.enabled, true);
    assert.equal(enableData.recoveryCodes.length, 8);
    assert.equal(enableData.remainingRecoveryCodesCount, 8);

    // Reusing enrollment code immediately at login must be rejected
    const immediateReplay = await loginAsTestAdmin(INITIAL_TEST_PW, validCode);
    assert.equal(immediateReplay.res.status, 401);

    // Stored recovery codes must be HMAC-SHA256 hashes, never plaintext
    const storedAfter = getDb()
      .prepare(`SELECT recovery_codes_json FROM admin_users WHERE id = ?`)
      .get(getTestUserId()) as { recovery_codes_json: string };
    const storedHashes = JSON.parse(storedAfter.recovery_codes_json) as string[];
    assert.equal(storedHashes.length, 8);
    assert.ok(storedHashes.every((h) => h.startsWith("hmac-sha256$")));
    assert.equal(storedAfter.recovery_codes_json.includes(enableData.recoveryCodes[0]), false);

    // Re-calling setup while enabled must be rejected (409)
    const reSetup = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "setup" },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(reSetup.status, 409);

    // GET status must never leak secret or recovery codes
    const statusRes = await totpGET(
      makeJsonReq("/api/admin/security/totp", { method: "GET", cookie: login.token })
    );
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as Record<string, unknown>;
    assert.equal(statusJson.totpEnabled, true);
    assert.equal(statusJson.remainingRecoveryCodesCount, 8);
    assert.equal("secret" in statusJson, false);
    assert.equal("recoveryCodes" in statusJson, false);
  });

  it("7. Blocks unauthorized TOTP setup and management attempts", async () => {
    resetTestAdmin();
    const unauthGet = await totpGET(makeJsonReq("/api/admin/security/totp", { method: "GET" }));
    assert.equal(unauthGet.status, 401);

    const unauthPost = await totpPOST(
      makeJsonReq("/api/admin/security/totp", { body: { action: "setup" } })
    );
    assert.equal(unauthPost.status, 401);

    const login = await loginAsTestAdmin();
    const noCsrf = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "setup" },
        cookie: login.token,
      })
    );
    assert.equal(noCsrf.status, 403);
  });

  it("8. Supports single-use 64-bit recovery codes and legacy SHA-256 hash compatibility", async () => {
    resetTestAdmin();
    const db = getDb();
    const userId = getTestUserId();
    const secret = generateTotpSecret();
    const codes = generateRecoveryCodes(4);
    assert.match(codes[0], /^[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/);
    const legacyCode = "ABCD-1234";
    const legacyHash = crypto
      .createHash("sha256")
      .update(legacyCode)
      .digest("hex");

    db.prepare(
      `UPDATE admin_users SET totp_secret = ?, totp_enabled = 1, recovery_codes_json = ? WHERE id = ?`
    ).run(
      encryptSecret(secret),
      JSON.stringify([...codes.map(hashRecoveryCode), legacyHash]),
      userId
    );

    // First use of new HMAC code succeeds and decrements count 5 -> 4
    const useNew = await loginAsTestAdmin(INITIAL_TEST_PW, codes[0]);
    assert.equal(useNew.res.status, 200);
    assert.equal((useNew.data.user as { remainingRecoveryCodesCount: number }).remainingRecoveryCodesCount, 4);

    // Legacy SHA-256 code also works once and decrements count 4 -> 3
    const useLegacy = await loginAsTestAdmin(INITIAL_TEST_PW, legacyCode.toLowerCase());
    assert.equal(useLegacy.res.status, 200);
    assert.equal((useLegacy.data.user as { remainingRecoveryCodesCount: number }).remainingRecoveryCodesCount, 3);
  });

  it("9. Rejects recovery-code replay including concurrent attempts", async () => {
    resetTestAdmin();
    const db = getDb();
    const userId = getTestUserId();
    const secret = generateTotpSecret();
    const codes = generateRecoveryCodes(2);
    db.prepare(
      `UPDATE admin_users SET totp_secret = ?, totp_enabled = 1, recovery_codes_json = ? WHERE id = ?`
    ).run(encryptSecret(secret), JSON.stringify(codes.map(hashRecoveryCode)), userId);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => loginAsTestAdmin(INITIAL_TEST_PW, codes[0]))
    );
    assert.equal(results.filter((r) => r.res.status === 200).length, 1);
    assert.equal(results.filter((r) => r.res.status === 401).length, 4);

    // Subsequent sequential replay also fails
    const replay = await loginAsTestAdmin(INITIAL_TEST_PW, codes[0]);
    assert.equal(replay.res.status, 401);

    // Unused code remains valid
    assert.equal(consumeRecoveryCode(db, userId, codes[1]), true);
    assert.equal(consumeRecoveryCode(db, userId, codes[1]), false);
  });

  it("10. Blocks unauthorized or unverified recovery-code regeneration & TOTP disable", async () => {
    resetTestAdmin();
    const db = getDb();
    const userId = getTestUserId();
    const secret = generateTotpSecret();
    const initialCodes = generateRecoveryCodes(2);
    db.prepare(
      `UPDATE admin_users SET totp_secret = ?, totp_enabled = 1, recovery_codes_json = ? WHERE id = ?`
    ).run(encryptSecret(secret), JSON.stringify(initialCodes.map(hashRecoveryCode)), userId);

    // Unauthenticated
    const unauth = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "regenerate_recovery_codes", currentPassword: INITIAL_TEST_PW },
      })
    );
    assert.equal(unauth.status, 401);

    const login = await loginAsTestAdmin(INITIAL_TEST_PW, initialCodes[0]);
    assert.equal(login.res.status, 200);

    // Wrong password
    const badPw = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "regenerate_recovery_codes", currentPassword: "WrongPassword!1" },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(badPw.status, 401);

    // Missing CSRF
    const badCsrf = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "regenerate_recovery_codes", currentPassword: INITIAL_TEST_PW },
        cookie: login.token,
      })
    );
    assert.equal(badCsrf.status, 403);

    // Valid regen succeeds & invalidates old remaining code
    const okRegen = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "regenerate_recovery_codes", currentPassword: INITIAL_TEST_PW },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(okRegen.status, 200);
    const regenData = (await okRegen.json()) as { recoveryCodes: string[] };
    assert.equal(regenData.recoveryCodes.length, 8);
    assert.equal(consumeRecoveryCode(db, userId, initialCodes[1]), false);

    // Disable with wrong password rejected; with right password succeeds
    const badDisable = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "disable", currentPassword: "WrongPassword!1" },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(badDisable.status, 401);

    const okDisable = await totpPOST(
      makeJsonReq("/api/admin/security/totp", {
        body: { action: "disable", currentPassword: INITIAL_TEST_PW },
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(okDisable.status, 200);
  });

  it("11. Applies bounded progressive rate limiting on failed logins", async () => {
    resetTestAdmin();
    for (let i = 0; i < 5; i++) {
      const r = await loginAsTestAdmin("WrongPass!123");
      assert.equal(r.res.status, 401);
    }
    const throttled = await loginAsTestAdmin("WrongPass!123");
    assert.equal(throttled.res.status, 429);
    const retryAfter = Number(throttled.res.headers.get("retry-after"));
    assert.ok(retryAfter > 0 && retryAfter <= 900);
  });

  it("12. Preserves legitimate admin access after throttling & resists IP-spray DoS", async () => {
    resetTestAdmin();
    // Simulate bounded cooldown expiry (no permanent lockout)
    const oldTime = new Date(Date.now() - 120_000).toISOString();
    const db = getDb();
    for (let i = 0; i < 5; i++) {
      db.prepare(
        `INSERT INTO login_attempts (ip_address, username, succeeded, created_at) VALUES (?, ?, 0, ?)`
      ).run("direct", ADMIN_USER, oldTime);
    }
    // 5 failures -> 60s cooldown already elapsed -> admin can log in immediately
    assert.equal(checkLoginRateLimit("direct", ADMIN_USER).allowed, true);
    const recovered = await loginAsTestAdmin();
    assert.equal(recovered.res.status, 200);

    // Behind TRUST_PROXY=1, attacker spraying from 15 distinct IPs must not lock out a known-good IP
    process.env.TRUST_PROXY = "1";
    try {
      recordLoginAttempt("203.0.113.10", ADMIN_USER, true);
      for (let i = 1; i <= 14; i++) {
        recordLoginAttempt(`198.51.100.${i}`, ADMIN_USER, false);
      }
      assert.equal(checkLoginRateLimit("198.51.100.99", ADMIN_USER).allowed, false);
      assert.equal(checkLoginRateLimit("203.0.113.10", ADMIN_USER).allowed, true);
    } finally {
      delete process.env.TRUST_PROXY;
    }
  });

  it("13. Rotates session token on subsequent login and deletes old session", async () => {
    resetTestAdmin();
    const first = await loginAsTestAdmin();
    assert.equal(first.res.status, 200);
    assert.ok(first.token);

    const second = await loginAsTestAdmin(INITIAL_TEST_PW, undefined, undefined, first.token);
    assert.equal(second.res.status, 200);
    assert.ok(second.token);
    assert.notEqual(second.token, first.token);

    const oldMe = await meGET(
      makeJsonReq("/api/admin/me", { method: "GET", cookie: first.token })
    );
    assert.equal(oldMe.status, 401);

    const newMe = await meGET(
      makeJsonReq("/api/admin/me", { method: "GET", cookie: second.token })
    );
    assert.equal(newMe.status, 200);
  });

  it("14. Invalidates all prior sessions and rotates session + CSRF on password change", async () => {
    resetTestAdmin();
    const sessionA = await loginAsTestAdmin();
    const sessionB = await loginAsTestAdmin();
    assert.ok(sessionA.token && sessionB.token);

    const pwRes = await passwordPOST(
      makeJsonReq("/api/admin/security/password", {
        body: {
          currentPassword: INITIAL_TEST_PW,
          newPassword: ROTATED_TEST_PW,
          confirmPassword: ROTATED_TEST_PW,
        },
        cookie: sessionA.token,
        csrf: sessionA.csrfToken,
      })
    );
    assert.equal(pwRes.status, 200);
    assert.equal(pwRes.headers.get("cache-control"), "no-store");
    const rotatedToken = extractSessionCookie(pwRes);
    const pwData = (await pwRes.json()) as { ok: boolean; csrfToken: string };
    assert.equal(pwData.ok, true);
    assert.ok(rotatedToken);
    assert.notEqual(rotatedToken, sessionA.token);
    assert.notEqual(pwData.csrfToken, sessionA.csrfToken);

    // Both old sessions must be invalid
    assert.equal(
      (await meGET(makeJsonReq("/api/admin/me", { method: "GET", cookie: sessionA.token }))).status,
      401
    );
    assert.equal(
      (await meGET(makeJsonReq("/api/admin/me", { method: "GET", cookie: sessionB.token }))).status,
      401
    );
    // New rotated session works
    assert.equal(
      (await meGET(makeJsonReq("/api/admin/me", { method: "GET", cookie: rotatedToken }))).status,
      200
    );
    // Old password rejected, new password accepted
    assert.equal((await loginAsTestAdmin(INITIAL_TEST_PW)).res.status, 401);
    assert.equal((await loginAsTestAdmin(ROTATED_TEST_PW)).res.status, 200);
  });

  it("15. Deletes session row and clears cookie with matching flags on logout", async () => {
    resetTestAdmin();
    const login = await loginAsTestAdmin();
    assert.ok(login.token);

    const logoutRes = await logoutPOST(
      makeJsonReq("/api/admin/logout", {
        cookie: login.token,
        csrf: login.csrfToken,
      })
    );
    assert.equal(logoutRes.status, 200);
    const setCookie = logoutRes.headers.get("set-cookie") ?? "";
    assert.match(setCookie, /sb_session=;/);
    assert.match(setCookie, /Max-Age=0/i);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=strict/i);

    const afterLogout = await meGET(
      makeJsonReq("/api/admin/me", { method: "GET", cookie: login.token })
    );
    assert.equal(afterLogout.status, 401);
  });

  it("16. Enforces CSRF/Origin protection and ignores spoofed proxy headers by default", async () => {
    resetTestAdmin();

    // Cross-origin login blocked
    const crossOriginLogin = await loginPOST(
      makeJsonReq("/api/admin/login", {
        body: { username: ADMIN_USER, password: INITIAL_TEST_PW },
        origin: "https://evil.example",
      })
    );
    assert.equal(crossOriginLogin.status, 403);

    // Spoofed X-Forwarded-For and X-Forwarded-Proto ignored when TRUST_PROXY is unset
    const spoofedReq = makeJsonReq("/api/admin/login", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-forwarded-proto": "https",
      },
    });
    assert.equal(getClientIp(spoofedReq), "direct");
    assert.equal(isHttpsRequest(spoofedReq), false);

    // When TRUST_PROXY=1, rightmost hop and https proto are honored
    process.env.TRUST_PROXY = "1";
    try {
      assert.equal(getClientIp(spoofedReq), "5.6.7.8");
      assert.equal(isHttpsRequest(spoofedReq), true);
    } finally {
      delete process.env.TRUST_PROXY;
    }

    // Wrong CSRF token rejected
    const login = await loginAsTestAdmin();
    const badCsrf = await passwordPOST(
      makeJsonReq("/api/admin/security/password", {
        body: {
          currentPassword: INITIAL_TEST_PW,
          newPassword: ROTATED_TEST_PW,
          confirmPassword: ROTATED_TEST_PW,
        },
        cookie: login.token,
        csrf: "forged-csrf-token",
      })
    );
    assert.equal(badCsrf.status, 403);
  });

  it("17. Preserves existing real admin password hash byte-for-byte vs pre-Phase-1 backup", () => {
    const liveDb = new DatabaseSync(REAL_DB_PATH, { readOnly: true });
    const backupDb = new DatabaseSync(BACKUP_DB_PATH, { readOnly: true });
    try {
      const liveRow = liveDb
        .prepare(
          `SELECT id, username, role, totp_enabled, password_hash, updated_at
           FROM admin_users ORDER BY id ASC LIMIT 1`
        )
        .get() as {
        id: number;
        username: string;
        role: string;
        totp_enabled: number;
        password_hash: string;
        updated_at: string;
      };
      const backupRow = backupDb
        .prepare(
          `SELECT id, username, role, totp_enabled, password_hash, updated_at
           FROM admin_users ORDER BY id ASC LIMIT 1`
        )
        .get() as typeof liveRow;

      assert.equal(liveRow.id, backupRow.id);
      assert.equal(liveRow.username, backupRow.username);
      assert.equal(liveRow.role, backupRow.role);
      assert.equal(liveRow.totp_enabled, backupRow.totp_enabled);
      assert.equal(liveRow.updated_at, backupRow.updated_at);

      // Compare digests in memory without ever printing hashes or secrets
      const liveDigest = crypto
        .createHash("sha256")
        .update(liveRow.password_hash)
        .digest();
      const backupDigest = crypto
        .createHash("sha256")
        .update(backupRow.password_hash)
        .digest();
      assert.equal(crypto.timingSafeEqual(liveDigest, backupDigest), true);
    } finally {
      liveDb.close();
      backupDb.close();
    }
  });
});
