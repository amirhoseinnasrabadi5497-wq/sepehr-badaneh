import { getSmsStatus } from "./sms";

export interface RuntimeEnvHealth {
  ok: boolean;
  checks: {
    hasEnvSessionSecret: boolean;
    hasEnvOtpSecret: boolean;
    secretsAreDistinct: boolean;
    trustProxyEnabled: boolean;
    smsProvider: string;
    smsConfigured: boolean;
  };
  warnings: string[];
}

/**
 * Validates runtime security configuration using booleans only.
 * Never returns or logs secret values, lengths, or file paths.
 */
export function validateRuntimeEnv(): RuntimeEnvHealth {
  const sessionSecret = process.env.SESSION_SECRET?.trim() ?? "";
  const otpSecret = process.env.OTP_SECRET?.trim() ?? "";
  const hasEnvSessionSecret = sessionSecret.length >= 32;
  const hasEnvOtpSecret = otpSecret.length >= 32;
  const secretsAreDistinct =
    !(hasEnvSessionSecret && hasEnvOtpSecret && sessionSecret === otpSecret);
  const trustProxyEnabled = process.env.TRUST_PROXY === "1";
  const sms = getSmsStatus();

  const warnings: string[] = [];
  if (!hasEnvSessionSecret) {
    warnings.push("SESSION_SECRET env var missing or shorter than 32 chars");
  }
  if (!hasEnvOtpSecret) {
    warnings.push("OTP_SECRET env var missing (using local key file fallback)");
  }
  if (!secretsAreDistinct) {
    warnings.push("OTP_SECRET must differ from SESSION_SECRET");
  }
  if (!sms.configured) {
    warnings.push("SMS provider is unconfigured (OTP delivery disabled)");
  }

  return {
    ok: secretsAreDistinct && (process.env.NODE_ENV !== "production" || hasEnvSessionSecret),
    checks: {
      hasEnvSessionSecret,
      hasEnvOtpSecret,
      secretsAreDistinct,
      trustProxyEnabled,
      smsProvider: sms.provider,
      smsConfigured: sms.configured,
    },
    warnings,
  };
}
