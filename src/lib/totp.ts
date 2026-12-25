import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { getMasterKey, timingSafeEqualString } from "./security";

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const TOTP_ALGORITHM = "SHA1";
export const TOTP_SKEW_WINDOW = 1; // ±1 step (±30s clock skew)
export const TOTP_ISSUER = "SepehrBadaneh";

function buildTotp(secretBase32: string, label = "admin"): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: TOTP_ISSUER,
    label,
    algorithm: TOTP_ALGORITHM,
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD_SECONDS,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
}

export function generateTotpSecret(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

export function generateTotpCodeForTime(secretBase32: string, timestampMs = Date.now()): string {
  return buildTotp(secretBase32).generate({ timestamp: timestampMs });
}

export function getTotpStep(timestampMs = Date.now()): number {
  return Math.floor(timestampMs / 1000 / TOTP_PERIOD_SECONDS);
}

export function verifyTotpCodeWithStep(
  secretBase32: string,
  code: string,
  options?: { window?: number; timestampMs?: number }
): { valid: boolean; step: number | null } {
  const cleaned = code.trim();
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, step: null };
  }
  const window = options?.window ?? TOTP_SKEW_WINDOW;
  const timestampMs = options?.timestampMs ?? Date.now();
  const delta = buildTotp(secretBase32).validate({
    token: cleaned,
    window,
    timestamp: timestampMs,
  });
  if (delta === null) {
    return { valid: false, step: null };
  }
  return { valid: true, step: getTotpStep(timestampMs) + delta };
}

export function verifyTotpCode(
  secretBase32: string,
  code: string,
  window = TOTP_SKEW_WINDOW
): boolean {
  return verifyTotpCodeWithStep(secretBase32, code, { window }).valid;
}

// Atomic conditional update rejects already-accepted or older steps under concurrency.
export function consumeTotpStep(
  db: DatabaseSync,
  userId: number,
  step: number
): boolean {
  const res = db
    .prepare(
      `UPDATE admin_users
       SET last_totp_step = ?, updated_at = ?
       WHERE id = ? AND last_totp_step < ?`
    )
    .run(step, new Date().toISOString(), userId, step);
  return Number(res.changes) === 1;
}

export function buildOtpAuthUri(username: string, secretBase32: string): string {
  return buildTotp(secretBase32, username).toString();
}

export async function renderTotpQrDataUrl(otpauthUri: string): Promise<string> {
  return QRCode.toDataURL(otpauthUri, {
    width: 240,
    margin: 2,
    color: {
      dark: "#13294B",
      light: "#FFFFFF",
    },
    errorCorrectionLevel: "M",
  });
}

// 64 bits of entropy per recovery code (16 uppercase hex chars formatted in 4 groups)
export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(8).toString("hex").toUpperCase();
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`);
  }
  return codes;
}

function normalizeRecoveryCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export function hashRecoveryCode(code: string): string {
  const normalized = normalizeRecoveryCode(code);
  const digest = crypto
    .createHmac("sha256", getMasterKey())
    .update(`rc:${normalized}`)
    .digest("hex");
  return `hmac-sha256$${digest}`;
}

function hashRecoveryCodeLegacy(code: string): string {
  return crypto
    .createHash("sha256")
    .update(normalizeRecoveryCode(code))
    .digest("hex");
}

function matchesStoredRecoveryHash(storedHash: string, inputCode: string): boolean {
  if (storedHash.startsWith("hmac-sha256$")) {
    return timingSafeEqualString(storedHash, hashRecoveryCode(inputCode));
  }
  // Backwards compatibility for previously stored legacy SHA-256 recovery hashes
  if (/^[a-f0-9]{64}$/.test(storedHash)) {
    return timingSafeEqualString(storedHash, hashRecoveryCodeLegacy(inputCode));
  }
  return false;
}

// Consumes a matching recovery code atomically inside BEGIN IMMEDIATE so concurrent replays cannot double-use it.
export function consumeRecoveryCode(
  db: DatabaseSync,
  userId: number,
  inputCode: string
): boolean {
  const trimmed = normalizeRecoveryCode(inputCode);
  if (trimmed.length < 6 || trimmed.length > 32) return false;

  db.exec("BEGIN IMMEDIATE");
  try {
    const row = db
      .prepare(`SELECT recovery_codes_json FROM admin_users WHERE id = ?`)
      .get(userId) as { recovery_codes_json: string } | undefined;
    if (!row) {
      db.exec("ROLLBACK");
      return false;
    }

    let codes: string[] = [];
    try {
      const parsed = JSON.parse(row.recovery_codes_json || "[]");
      if (Array.isArray(parsed)) codes = parsed.filter((c) => typeof c === "string");
    } catch {
      codes = [];
    }

    let matchIdx = -1;
    // Scan every stored hash without early break to minimize index timing signal
    for (let i = 0; i < codes.length; i++) {
      if (matchesStoredRecoveryHash(codes[i], trimmed) && matchIdx === -1) {
        matchIdx = i;
      }
    }

    if (matchIdx === -1) {
      db.exec("ROLLBACK");
      return false;
    }

    codes.splice(matchIdx, 1);
    db.prepare(
      `UPDATE admin_users SET recovery_codes_json = ?, updated_at = ? WHERE id = ?`
    ).run(JSON.stringify(codes), new Date().toISOString(), userId);
    db.exec("COMMIT");
    return true;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore if rolled back
    }
    throw err;
  }
}
