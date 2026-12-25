import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "./db";
import { getMasterKey, timingSafeEqualString } from "./security";
import {
  getSmsProvider,
  logSmsAttempt,
  type OtpPurpose,
  type SmsDeliveryState,
  type SmsFailureCode,
} from "./sms";

const DATA_DIR = path.join(process.cwd(), "data");
const OTP_SECRET_FILE = path.join(DATA_DIR, ".otp.secret.key");
const RATE_WINDOW_MS = 15 * 60_000;
const RETENTION_MS = 24 * 3600_000;

let cachedOtpKey: Buffer | null = null;
let cachedOtpSourceEnv: string | undefined;

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function getOtpConfig() {
  return {
    ttlSeconds: parseBoundedInt(process.env.OTP_TTL_SECONDS, 120, 60, 300),
    resendCooldownSeconds: parseBoundedInt(
      process.env.OTP_RESEND_COOLDOWN_SECONDS,
      30,
      15,
      300
    ),
    maxAttempts: parseBoundedInt(process.env.OTP_MAX_ATTEMPTS, 5, 3, 10),
    maxSendsPerPhone15m: parseBoundedInt(
      process.env.OTP_MAX_SENDS_PER_PHONE_15M,
      3,
      1,
      10
    ),
    maxSendsPerIp15m: parseBoundedInt(
      process.env.OTP_MAX_SENDS_PER_IP_15M,
      5,
      2,
      30
    ),
    maxVerifyFailsPerIp15m: parseBoundedInt(
      process.env.OTP_MAX_VERIFY_FAILS_PER_IP_15M,
      15,
      5,
      50
    ),
  };
}

/**
 * Returns the dedicated OTP HMAC key.
 * Strictly refuses to reuse `SESSION_SECRET` (or `data/.secret.key`).
 */
export function getOtpSecretKey(): Buffer {
  const envOtpSecret = process.env.OTP_SECRET?.trim();
  const envSessionSecret = process.env.SESSION_SECRET?.trim();

  if (envOtpSecret) {
    if (envOtpSecret.length < 32) {
      throw new Error("OTP_SECRET must be at least 32 characters long");
    }
    if (envSessionSecret && envOtpSecret === envSessionSecret) {
      throw new Error("OTP_SECRET must not reuse SESSION_SECRET");
    }
    if (cachedOtpKey && cachedOtpSourceEnv === envOtpSecret) {
      return cachedOtpKey;
    }
    const derived = crypto.createHash("sha256").update(envOtpSecret).digest();
    const masterKey = getMasterKey();
    if (crypto.timingSafeEqual(derived, masterKey)) {
      throw new Error("OTP_SECRET must be distinct from session master key");
    }
    cachedOtpKey = derived;
    cachedOtpSourceEnv = envOtpSecret;
    return derived;
  }

  if (cachedOtpKey && cachedOtpSourceEnv === undefined) {
    return cachedOtpKey;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  let key: Buffer;
  if (fs.existsSync(OTP_SECRET_FILE)) {
    const raw = fs.readFileSync(OTP_SECRET_FILE, "utf8").trim();
    if (raw.length >= 64) {
      key = Buffer.from(raw.slice(0, 64), "hex");
    } else {
      key = crypto.randomBytes(32);
      fs.writeFileSync(OTP_SECRET_FILE, key.toString("hex"), {
        encoding: "utf8",
        mode: 0o600,
      });
    }
  } else {
    key = crypto.randomBytes(32);
    fs.writeFileSync(OTP_SECRET_FILE, key.toString("hex"), {
      encoding: "utf8",
      mode: 0o600,
    });
  }

  const masterKey = getMasterKey();
  if (crypto.timingSafeEqual(key, masterKey)) {
    throw new Error("Dedicated OTP key cannot equal session master key");
  }

  cachedOtpKey = key;
  cachedOtpSourceEnv = undefined;
  return key;
}

export function resetOtpKeyCacheForTesting(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Cannot reset OTP key cache in production");
  }
  cachedOtpKey = null;
  cachedOtpSourceEnv = undefined;
}

export function generateOtpCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function generateChallengeId(): string {
  return crypto.randomBytes(18).toString("base64url");
}

export function computeOtpDigest(
  challengeId: string,
  purpose: OtpPurpose,
  phoneNormalized: string,
  code: string
): string {
  const key = getOtpSecretKey();
  const payload = `otp:v1:${challengeId}:${purpose}:${phoneNormalized}:${code}`;
  const digest = crypto.createHmac("sha256", key).update(payload).digest("hex");
  return `hmac-sha256$${digest}`;
}

export function hashPhoneForRateLimit(phoneNormalized: string): string {
  const key = getOtpSecretKey();
  return crypto
    .createHmac("sha256", key)
    .update(`rate-phone:v1:${phoneNormalized}`)
    .digest("hex");
}

function pruneExpiredOtpData(): void {
  const db = getDb();
  const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
  db.prepare(`DELETE FROM otp_challenges WHERE expires_at < ?`).run(cutoff);
  db.prepare(`DELETE FROM otp_rate_events WHERE created_at < ?`).run(cutoff);
}

interface OtpChallengeRow {
  id: string;
  phone_normalized: string;
  purpose: string;
  code_hash: string;
  full_name_pending: string;
  email_pending: string;
  attempt_count: number;
  max_attempts: number;
  resend_count: number;
  ip_address: string;
  created_at: string;
  last_sent_at: string;
  expires_at: string;
  consumed_at: string | null;
  invalidated_at: string | null;
}

export type IssueOtpResult =
  | {
      ok: true;
      challengeId: string;
      expiresInSeconds: number;
      resendAfterSeconds: number;
      deliveryState: SmsDeliveryState;
    }
  | {
      ok: false;
      status: number;
      error: string;
      errorCode:
        | "RESEND_COOLDOWN"
        | "PHONE_RATE_LIMIT"
        | "IP_RATE_LIMIT"
        | "CHALLENGE_NOT_FOUND"
        | "PROVIDER_CONFIG_ERROR"
        | SmsFailureCode;
      retryAfterSeconds?: number;
    };

function mapProviderFailure(errorCode: SmsFailureCode | undefined): {
  status: number;
  error: string;
  code: SmsFailureCode;
} {
  switch (errorCode) {
    case "PROVIDER_UNCONFIGURED":
    case "PROVIDER_DISABLED":
    case "INVALID_CONFIG":
    case "SSRF_BLOCKED":
      return {
        status: 503,
        error:
          "سرویس ارسال پیامک تأیید (OTP) در حال حاضر پیکربندی نشده است و امکان ارسال کد وجود ندارد.",
        code: errorCode,
      };
    case "TIMEOUT":
      return {
        status: 504,
        error: "پاسخ سرویس پیامک با تأخیر مواجه شد. کمی بعد دوباره تلاش کنید.",
        code: errorCode,
      };
    default:
      return {
        status: 502,
        error: "ارسال پیامک تأیید انجام نشد. لطفاً دقایقی دیگر دوباره تلاش کنید.",
        code: errorCode ?? "NETWORK_ERROR",
      };
  }
}

function computeRemainingSeconds(oldestIso: string | null, windowMs: number): number {
  if (!oldestIso) return Math.ceil(windowMs / 1000);
  const elapsedMs = Math.max(0, Date.now() - new Date(oldestIso).getTime());
  return Math.max(1, Math.ceil((windowMs - elapsedMs) / 1000));
}

function checkSendRateLimitsTx(
  phoneHash: string,
  ipAddress: string,
  cfg: ReturnType<typeof getOtpConfig>
): { ok: true } | { ok: false; errorCode: "RESEND_COOLDOWN" | "PHONE_RATE_LIMIT" | "IP_RATE_LIMIT"; retryAfterSeconds: number; error: string } {
  const db = getDb();
  const nowMs = Date.now();
  const windowStart = new Date(nowMs - RATE_WINDOW_MS).toISOString();
  const cooldownStart = new Date(
    nowMs - cfg.resendCooldownSeconds * 1000
  ).toISOString();

  // Resend cooldown per phone
  const lastSend = db
    .prepare(
      `SELECT created_at
       FROM otp_rate_events
       WHERE event_type IN ('send', 'resend') AND phone_hash = ? AND created_at >= ?
       ORDER BY created_at DESC
       LIMIT 1`
    )
    .get(phoneHash, cooldownStart) as { created_at: string } | undefined;

  if (lastSend) {
    const retryAfterSeconds = computeRemainingSeconds(
      lastSend.created_at,
      cfg.resendCooldownSeconds * 1000
    );
    return {
      ok: false,
      errorCode: "RESEND_COOLDOWN",
      retryAfterSeconds,
      error: `برای درخواست مجدد کد، لطفاً ${retryAfterSeconds} ثانیه صبر کنید.`,
    };
  }

  // Per-phone send count in 15-minute window
  const phoneRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt, MIN(created_at) AS oldest
       FROM otp_rate_events
       WHERE event_type IN ('send', 'resend') AND phone_hash = ? AND created_at >= ?`
    )
    .get(phoneHash, windowStart) as { cnt: number; oldest: string | null };

  if ((phoneRow?.cnt ?? 0) >= cfg.maxSendsPerPhone15m) {
    const retryAfterSeconds = computeRemainingSeconds(
      phoneRow.oldest,
      RATE_WINDOW_MS
    );
    return {
      ok: false,
      errorCode: "PHONE_RATE_LIMIT",
      retryAfterSeconds,
      error: "تعداد درخواست‌های کد برای این شماره موقتاً به سقف مجاز رسیده است.",
    };
  }

  // Per-IP send count in 15-minute window
  const ipRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt, MIN(created_at) AS oldest
       FROM otp_rate_events
       WHERE event_type IN ('send', 'resend') AND ip_address = ? AND created_at >= ?`
    )
    .get(ipAddress, windowStart) as { cnt: number; oldest: string | null };

  if ((ipRow?.cnt ?? 0) >= cfg.maxSendsPerIp15m) {
    const retryAfterSeconds = computeRemainingSeconds(
      ipRow.oldest,
      RATE_WINDOW_MS
    );
    return {
      ok: false,
      errorCode: "IP_RATE_LIMIT",
      retryAfterSeconds,
      error: "تعداد درخواست‌های ارسال کد از این نشانی موقتاً محدود شده است.",
    };
  }

  return { ok: true };
}

export async function issueOtpChallenge(params: {
  phoneNormalized: string;
  purpose: OtpPurpose;
  ipAddress: string;
  fullNamePending?: string;
  emailPending?: string;
  resendOfChallengeId?: string;
}): Promise<IssueOtpResult> {
  const provider = getSmsProvider();
  if (!provider.isConfigured) {
    const mapped = mapProviderFailure(
      provider.name === "disabled"
        ? "PROVIDER_DISABLED"
        : provider.name === "unconfigured"
          ? "PROVIDER_UNCONFIGURED"
          : "INVALID_CONFIG"
    );
    logSmsAttempt({
      provider: provider.name,
      deliveryState: "unconfigured",
      responseCategory: mapped.code,
      durationMs: 0,
      errorCode: mapped.code,
    });
    return {
      ok: false,
      status: mapped.status,
      error: mapped.error,
      errorCode: mapped.code,
    };
  }

  // Verify dedicated OTP key is valid before modifying DB
  try {
    getOtpSecretKey();
  } catch {
    return {
      ok: false,
      status: 503,
      error: "پیکربندی امنیتی سرویس کد یک‌بارمصرف ناقص است.",
      errorCode: "PROVIDER_CONFIG_ERROR",
    };
  }

  const cfg = getOtpConfig();
  const db = getDb();
  const phoneHash = hashPhoneForRateLimit(params.phoneNormalized);
  const challengeId = generateChallengeId();
  const code = generateOtpCode();
  const codeHash = computeOtpDigest(
    challengeId,
    params.purpose,
    params.phoneNormalized,
    code
  );
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAtIso = new Date(now.getTime() + cfg.ttlSeconds * 1000).toISOString();

  let resendCount = 0;
  let fullNamePending = (params.fullNamePending ?? "").trim().slice(0, 80);
  let emailPending = (params.emailPending ?? "").trim().slice(0, 120);

  db.exec("BEGIN IMMEDIATE");
  try {
    pruneExpiredOtpData();

    if (params.resendOfChallengeId) {
      const prev = db
        .prepare(`SELECT * FROM otp_challenges WHERE id = ?`)
        .get(params.resendOfChallengeId) as OtpChallengeRow | undefined;

      if (
        !prev ||
        prev.consumed_at !== null ||
        prev.invalidated_at !== null ||
        !timingSafeEqualString(prev.phone_normalized, params.phoneNormalized) ||
        !timingSafeEqualString(prev.purpose, params.purpose)
      ) {
        db.exec("ROLLBACK");
        return {
          ok: false,
          status: 400,
          error: "درخواست قبلی معتبر نیست. لطفاً دوباره درخواست کد بدهید.",
          errorCode: "CHALLENGE_NOT_FOUND",
        };
      }

      const lastSentElapsed = Date.now() - new Date(prev.last_sent_at).getTime();
      if (lastSentElapsed < cfg.resendCooldownSeconds * 1000) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((cfg.resendCooldownSeconds * 1000 - lastSentElapsed) / 1000)
        );
        db.exec("ROLLBACK");
        return {
          ok: false,
          status: 429,
          errorCode: "RESEND_COOLDOWN",
          retryAfterSeconds,
          error: `برای درخواست مجدد کد، لطفاً ${retryAfterSeconds} ثانیه صبر کنید.`,
        };
      }

      resendCount = prev.resend_count + 1;
      if (!fullNamePending) fullNamePending = prev.full_name_pending;
      if (!emailPending) emailPending = prev.email_pending;
    }

    const limitCheck = checkSendRateLimitsTx(phoneHash, params.ipAddress, cfg);
    if (!limitCheck.ok) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        status: 429,
        error: limitCheck.error,
        errorCode: limitCheck.errorCode,
        retryAfterSeconds: limitCheck.retryAfterSeconds,
      };
    }

    // Invalidate all previous active challenges for this phone + purpose
    db.prepare(
      `UPDATE otp_challenges
       SET invalidated_at = ?, full_name_pending = '', email_pending = ''
       WHERE phone_normalized = ? AND purpose = ?
         AND consumed_at IS NULL AND invalidated_at IS NULL`
    ).run(nowIso, params.phoneNormalized, params.purpose);

    db.prepare(
      `INSERT INTO otp_challenges
        (id, phone_normalized, purpose, code_hash, full_name_pending, email_pending,
         attempt_count, max_attempts, resend_count, ip_address, created_at, last_sent_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`
    ).run(
      challengeId,
      params.phoneNormalized,
      params.purpose,
      codeHash,
      params.purpose === "register" ? fullNamePending : "",
      params.purpose === "register" ? emailPending : "",
      cfg.maxAttempts,
      resendCount,
      params.ipAddress.slice(0, 64),
      nowIso,
      nowIso,
      expiresAtIso
    );

    db.prepare(
      `INSERT INTO otp_rate_events (event_type, phone_hash, ip_address, challenge_id, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      params.resendOfChallengeId ? "resend" : "send",
      phoneHash,
      params.ipAddress.slice(0, 64),
      challengeId,
      nowIso
    );

    db.exec("COMMIT");
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }

  // Never hold SQLite write lock across outbound SMS provider HTTP requests
  const sendRes = await provider.sendOtp({
    phoneNormalized: params.phoneNormalized,
    code,
    expiresInSeconds: cfg.ttlSeconds,
    purpose: params.purpose,
    challengeId,
  });

  logSmsAttempt({
    provider: sendRes.provider,
    challengeId,
    deliveryState: sendRes.deliveryState,
    responseCategory: sendRes.responseCategory,
    durationMs: sendRes.durationMs,
    errorCode: sendRes.errorCode,
  });

  if (!sendRes.ok || sendRes.deliveryState !== "accepted") {
    // Invalidate undelivered challenge so it can never be guessed or used
    db.prepare(
      `UPDATE otp_challenges
       SET invalidated_at = ?, full_name_pending = '', email_pending = ''
       WHERE id = ? AND consumed_at IS NULL`
    ).run(new Date().toISOString(), challengeId);

    const mapped = mapProviderFailure(sendRes.errorCode);
    return {
      ok: false,
      status: mapped.status,
      error: mapped.error,
      errorCode: mapped.code,
    };
  }

  return {
    ok: true,
    challengeId,
    expiresInSeconds: cfg.ttlSeconds,
    resendAfterSeconds: cfg.resendCooldownSeconds,
    // Provider acceptance means queued/accepted by gateway API, NOT handset delivery confirmation.
    deliveryState: "accepted",
  };
}

export type VerifyOtpResult =
  | {
      ok: true;
      fullNamePending: string;
      emailPending: string;
    }
  | {
      ok: false;
      status: number;
      error: string;
      errorCode:
        | "IP_VERIFY_RATE_LIMIT"
        | "INVALID_OR_EXPIRED"
        | "MAX_ATTEMPTS"
        | "INVALID_CODE";
      retryAfterSeconds?: number;
    };

export function verifyAndConsumeOtpChallenge(params: {
  challengeId: string;
  phoneNormalized: string;
  purpose: OtpPurpose;
  code: string;
  ipAddress: string;
}): VerifyOtpResult {
  const cfg = getOtpConfig();
  const db = getDb();
  const nowIso = new Date().toISOString();
  const windowStart = new Date(Date.now() - RATE_WINDOW_MS).toISOString();
  const phoneHash = hashPhoneForRateLimit(params.phoneNormalized);

  db.exec("BEGIN IMMEDIATE");
  try {
    const ipFails = db
      .prepare(
        `SELECT COUNT(*) AS cnt, MIN(created_at) AS oldest
         FROM otp_rate_events
         WHERE event_type = 'verify_fail' AND ip_address = ? AND created_at >= ?`
      )
      .get(params.ipAddress, windowStart) as { cnt: number; oldest: string | null };

    if ((ipFails?.cnt ?? 0) >= cfg.maxVerifyFailsPerIp15m) {
      const retryAfterSeconds = computeRemainingSeconds(
        ipFails.oldest,
        RATE_WINDOW_MS
      );
      db.exec("ROLLBACK");
      return {
        ok: false,
        status: 429,
        errorCode: "IP_VERIFY_RATE_LIMIT",
        retryAfterSeconds,
        error: "تعداد تلاش‌های ناموفق بررسی کد بیش از حد مجاز بوده است.",
      };
    }

    const row = db
      .prepare(`SELECT * FROM otp_challenges WHERE id = ?`)
      .get(params.challengeId) as OtpChallengeRow | undefined;

    if (
      !row ||
      row.consumed_at !== null ||
      row.invalidated_at !== null ||
      !timingSafeEqualString(row.phone_normalized, params.phoneNormalized) ||
      !timingSafeEqualString(row.purpose, params.purpose) ||
      Date.parse(row.expires_at) <= Date.now()
    ) {
      db.prepare(
        `INSERT INTO otp_rate_events (event_type, phone_hash, ip_address, challenge_id, created_at)
         VALUES ('verify_fail', ?, ?, ?, ?)`
      ).run(phoneHash, params.ipAddress.slice(0, 64), params.challengeId.slice(0, 64), nowIso);
      db.exec("COMMIT");
      return {
        ok: false,
        status: 401,
        errorCode: "INVALID_OR_EXPIRED",
        error: "کد تأیید نامعتبر یا منقضی شده است.",
      };
    }

    if (row.attempt_count >= row.max_attempts) {
      db.prepare(
        `UPDATE otp_challenges SET invalidated_at = ?, full_name_pending = '', email_pending = ''
         WHERE id = ? AND invalidated_at IS NULL`
      ).run(nowIso, row.id);
      db.exec("COMMIT");
      return {
        ok: false,
        status: 429,
        errorCode: "MAX_ATTEMPTS",
        error: "تعداد تلاش‌های مجاز برای این کد به پایان رسیده است. کد جدید درخواست کنید.",
      };
    }

    const expectedDigest = computeOtpDigest(
      row.id,
      params.purpose,
      params.phoneNormalized,
      params.code
    );

    if (!timingSafeEqualString(expectedDigest, row.code_hash)) {
      const nextAttempts = row.attempt_count + 1;
      const exhausted = nextAttempts >= row.max_attempts;
      if (exhausted) {
        db.prepare(
          `UPDATE otp_challenges
           SET attempt_count = ?, invalidated_at = ?, full_name_pending = '', email_pending = ''
           WHERE id = ? AND consumed_at IS NULL AND invalidated_at IS NULL`
        ).run(nextAttempts, nowIso, row.id);
      } else {
        db.prepare(
          `UPDATE otp_challenges
           SET attempt_count = ?
           WHERE id = ? AND consumed_at IS NULL AND invalidated_at IS NULL`
        ).run(nextAttempts, row.id);
      }
      db.prepare(
        `INSERT INTO otp_rate_events (event_type, phone_hash, ip_address, challenge_id, created_at)
         VALUES ('verify_fail', ?, ?, ?, ?)`
      ).run(phoneHash, params.ipAddress.slice(0, 64), row.id, nowIso);
      db.exec("COMMIT");

      return exhausted
        ? {
            ok: false,
            status: 429,
            errorCode: "MAX_ATTEMPTS",
            error: "تعداد تلاش‌های مجاز برای این کد به پایان رسیده است. کد جدید درخواست کنید.",
          }
        : {
            ok: false,
            status: 401,
            errorCode: "INVALID_CODE",
            error: "کد تأیید واردشده نادرست است.",
          };
    }

    const fullNamePending = row.full_name_pending;
    const emailPending = row.email_pending;
    const consumeRes = db
      .prepare(
        `UPDATE otp_challenges
         SET consumed_at = ?, full_name_pending = '', email_pending = ''
         WHERE id = ? AND consumed_at IS NULL AND invalidated_at IS NULL AND attempt_count < max_attempts`
      )
      .run(nowIso, row.id);

    if (Number(consumeRes.changes) !== 1) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        status: 401,
        errorCode: "INVALID_OR_EXPIRED",
        error: "کد تأیید قبلاً استفاده شده یا منقضی شده است.",
      };
    }

    db.exec("COMMIT");
    return {
      ok: true,
      fullNamePending,
      emailPending,
    };
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}
