import net from "node:net";

export type OtpPurpose = "login" | "register";

export type SmsDeliveryState =
  | "accepted"
  | "rejected"
  | "failed"
  | "timed_out"
  | "unknown"
  | "unconfigured";

export type SmsFailureCode =
  | "PROVIDER_UNCONFIGURED"
  | "PROVIDER_DISABLED"
  | "INVALID_CONFIG"
  | "SSRF_BLOCKED"
  | "TIMEOUT"
  | "AUTH_ERROR"
  | "PROVIDER_REJECTED"
  | "INVALID_RESPONSE"
  | "HTTP_ERROR"
  | "NETWORK_ERROR";

export interface SmsOtpPayload {
  phoneNormalized: string;
  code: string;
  expiresInSeconds: number;
  purpose: OtpPurpose;
  challengeId?: string;
}

export interface SmsSendResult {
  ok: boolean;
  provider: string;
  deliveryState: SmsDeliveryState;
  messageId?: string;
  errorCode?: SmsFailureCode;
  responseCategory: string;
  durationMs: number;
}

export interface SmsProvider {
  readonly name: string;
  readonly isConfigured: boolean;
  sendOtp(payload: SmsOtpPayload): Promise<SmsSendResult>;
}

/**
 * Reference Persian OTP template for panels that accept message bodies or for template approval.
 * Note: Pattern/template endpoints (`sms_ir`, `kavenegar`, `faraz_edge`) store this text in the
 * vendor panel and transmit only the dynamic OTP token parameter.
 */
export function formatOtpSmsMessage(code: string, expiresInSeconds = 120): string {
  const minutes = Math.max(1, Math.round(expiresInSeconds / 60));
  return [
    `کد ورود شما به سپهر بدنه: ${code}`,
    `این کد تا ${minutes} دقیقه معتبر است.`,
    "این کد را در اختیار دیگران قرار ندهید.",
  ].join("\n");
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const octets = ip.split(".").map(Number);
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast/reserved
  return false;
}

function isPrivateOrReservedHost(hostname: string, allowLoopback: boolean): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) return true;

  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return !(allowLoopback && host === "localhost");
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    if (allowLoopback && host === "127.0.0.1") return false;
    return isPrivateOrReservedIpv4(host);
  }
  if (ipVersion === 6) {
    if (allowLoopback && host === "::1") return false;
    if (host === "::" || host === "::1") return true;
    if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:") || host.startsWith("ff")) {
      return true;
    }
    if (host.startsWith("::ffff:")) {
      const mappedV4 = host.slice(7);
      if (net.isIP(mappedV4) === 4) {
        if (allowLoopback && mappedV4 === "127.0.0.1") return false;
        return isPrivateOrReservedIpv4(mappedV4);
      }
      return true;
    }
  }
  return false;
}

export function validateSmsEndpointUrl(
  urlStr: string,
  options?: { isProduction?: boolean; allowLoopbackInNonProd?: boolean }
): { ok: true; url: URL } | { ok: false; errorCode: "INVALID_CONFIG" | "SSRF_BLOCKED" } {
  const isProd = options?.isProduction ?? process.env.NODE_ENV === "production";
  const allowLoopback = !isProd && Boolean(options?.allowLoopbackInNonProd);

  let parsed: URL;
  try {
    parsed = new URL(urlStr.trim());
  } catch {
    return { ok: false, errorCode: "INVALID_CONFIG" };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, errorCode: "INVALID_CONFIG" };
  }

  if (isProd) {
    if (parsed.protocol !== "https:") {
      return { ok: false, errorCode: "INVALID_CONFIG" };
    }
  } else if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, errorCode: "INVALID_CONFIG" };
  }

  if (isPrivateOrReservedHost(parsed.hostname, allowLoopback)) {
    return { ok: false, errorCode: "SSRF_BLOCKED" };
  }

  return { ok: true, url: parsed };
}

/**
 * Structured metadata-only logger for SMS delivery attempts.
 * Never logs OTP plaintext, API keys, authorization headers, phone numbers, or full payloads.
 */
export function logSmsAttempt(entry: {
  provider: string;
  challengeId?: string;
  deliveryState: SmsDeliveryState;
  responseCategory: string;
  durationMs: number;
  errorCode?: SmsFailureCode;
}): void {
  const safeRecord = {
    event: "sms_otp_attempt",
    timestamp: new Date().toISOString(),
    provider: entry.provider.slice(0, 32),
    challengeId: (entry.challengeId ?? "-").slice(0, 64),
    deliveryState: entry.deliveryState,
    responseCategory: entry.responseCategory.slice(0, 48),
    durationMs: Math.max(0, Math.round(entry.durationMs)),
    errorCode: entry.errorCode ?? null,
  };
  console.info(JSON.stringify(safeRecord));
}

function makeUnconfigured(name: string, errorCode: SmsFailureCode): SmsProvider {
  return {
    name,
    isConfigured: false,
    async sendOtp(): Promise<SmsSendResult> {
      return {
        ok: false,
        provider: name,
        deliveryState: "unconfigured",
        errorCode,
        responseCategory: errorCode,
        durationMs: 0,
      };
    },
  };
}

const unconfiguredProvider = makeUnconfigured("unconfigured", "PROVIDER_UNCONFIGURED");

function toInternationalDigits(phoneNormalized: string): string {
  // Canonical Iranian mobile `09XXXXXXXXX` -> `989XXXXXXXXX`
  return phoneNormalized.startsWith("0")
    ? `98${phoneNormalized.slice(1)}`
    : phoneNormalized;
}

function toE164(phoneNormalized: string): string {
  return `+${toInternationalDigits(phoneNormalized)}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  maxRetries: number,
  fetchImpl: typeof fetch
): Promise<
  | { ok: true; res: Response; durationMs: number }
  | { ok: false; deliveryState: "timed_out" | "failed"; errorCode: SmsFailureCode; responseCategory: string; durationMs: number }
> {
  const started = Date.now();
  // Safe retry policy: default 0. Only retry explicit HTTP 429/503 (never on timeout or unknown failures).
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, {
        ...init,
        redirect: "error",
        cache: "no-store",
        signal: controller.signal,
      });

      if ((res.status === 429 || res.status === 503) && attempt < maxRetries) {
        continue;
      }

      return { ok: true, res, durationMs: Date.now() - started };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return {
          ok: false,
          deliveryState: "timed_out",
          errorCode: "TIMEOUT",
          responseCategory: "timeout",
          durationMs: Date.now() - started,
        };
      }
      return {
        ok: false,
        deliveryState: "failed",
        errorCode: "NETWORK_ERROR",
        responseCategory: "network_error",
        durationMs: Date.now() - started,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    deliveryState: "failed",
    errorCode: "NETWORK_ERROR",
    responseCategory: "network_error",
    durationMs: Date.now() - started,
  };
}

function classifyHttpStatus(status: number): {
  deliveryState: SmsDeliveryState;
  errorCode: SmsFailureCode;
  responseCategory: string;
} {
  if (status === 401 || status === 403) {
    return { deliveryState: "rejected", errorCode: "AUTH_ERROR", responseCategory: `http_${status}` };
  }
  if (status >= 400 && status < 500) {
    return { deliveryState: "rejected", errorCode: "PROVIDER_REJECTED", responseCategory: `http_${status}` };
  }
  return { deliveryState: "failed", errorCode: "HTTP_ERROR", responseCategory: `http_${status}` };
}

export function buildGenericHttpProvider(options?: {
  fetchImpl?: typeof fetch;
  url?: string;
  apiKey?: string;
  sender?: string;
  authHeader?: string;
  authScheme?: string;
  timeoutMs?: number;
  maxRetries?: number;
  isProduction?: boolean;
}): SmsProvider {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const urlStr = (options?.url ?? process.env.SMS_PROVIDER_URL ?? "").trim();
  const apiKey = (options?.apiKey ?? process.env.SMS_API_KEY ?? "").trim();
  const sender = (options?.sender ?? process.env.SMS_SENDER_LINE ?? "").trim();
  const authHeader = ((options?.authHeader ?? process.env.SMS_AUTH_HEADER)?.trim() || "Authorization").slice(0, 64);
  const authScheme = options?.authScheme ?? process.env.SMS_AUTH_SCHEME?.trim() ?? "Bearer";
  const timeoutMs = options?.timeoutMs ?? parsePositiveInt(process.env.SMS_TIMEOUT_MS, 5000, 1000, 15000);
  const maxRetries = options?.maxRetries ?? parsePositiveInt(process.env.SMS_MAX_RETRIES, 0, 0, 1);

  if (!urlStr || apiKey.length < 8 || !sender) {
    return makeUnconfigured("generic_http", "INVALID_CONFIG");
  }

  const urlCheck = validateSmsEndpointUrl(urlStr, {
    isProduction: options?.isProduction,
    allowLoopbackInNonProd: true,
  });
  if (!urlCheck.ok) {
    return makeUnconfigured("generic_http", urlCheck.errorCode);
  }

  const targetUrl = urlCheck.url.toString();

  return {
    name: "generic_http",
    isConfigured: true,
    async sendOtp(payload: SmsOtpPayload): Promise<SmsSendResult> {
      const headerValue = authScheme ? `${authScheme} ${apiKey}` : apiKey;
      const body = JSON.stringify({
        to: payload.phoneNormalized,
        from: sender,
        purpose: payload.purpose,
        code: payload.code,
        expiresInSeconds: payload.expiresInSeconds,
        message: formatOtpSmsMessage(payload.code, payload.expiresInSeconds),
      });

      const outcome = await fetchWithTimeout(
        targetUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            [authHeader]: headerValue,
          },
          body,
        },
        timeoutMs,
        maxRetries,
        fetchImpl
      );

      if (!outcome.ok) {
        return {
          ok: false,
          provider: "generic_http",
          deliveryState: outcome.deliveryState,
          errorCode: outcome.errorCode,
          responseCategory: outcome.responseCategory,
          durationMs: outcome.durationMs,
        };
      }

      if (!outcome.res.ok) {
        const mapped = classifyHttpStatus(outcome.res.status);
        return {
          ok: false,
          provider: "generic_http",
          ...mapped,
          durationMs: outcome.durationMs,
        };
      }

      try {
        const text = await outcome.res.text();
        if (!text.trim()) {
          return {
            ok: false,
            provider: "generic_http",
            deliveryState: "unknown",
            errorCode: "INVALID_RESPONSE",
            responseCategory: "empty_2xx",
            durationMs: outcome.durationMs,
          };
        }
        const json = JSON.parse(text) as { messageId?: unknown; id?: unknown; ok?: unknown };
        if (json.ok === false) {
          return {
            ok: false,
            provider: "generic_http",
            deliveryState: "rejected",
            errorCode: "PROVIDER_REJECTED",
            responseCategory: "body_rejected",
            durationMs: outcome.durationMs,
          };
        }
        const messageId =
          typeof json.messageId === "string" || typeof json.messageId === "number"
            ? String(json.messageId).slice(0, 120)
            : typeof json.id === "string" || typeof json.id === "number"
              ? String(json.id).slice(0, 120)
              : undefined;
        return {
          ok: true,
          provider: "generic_http",
          deliveryState: "accepted",
          messageId,
          responseCategory: "http_2xx_accepted",
          durationMs: outcome.durationMs,
        };
      } catch {
        return {
          ok: false,
          provider: "generic_http",
          deliveryState: "unknown",
          errorCode: "INVALID_RESPONSE",
          responseCategory: "invalid_json",
          durationMs: outcome.durationMs,
        };
      }
    },
  };
}

/**
 * Official SMS.ir REST API v1 Verify adapter (`POST https://api.sms.ir/v1/send/verify`).
 * Authenticates via `x-api-key` header (key is never placed in the URL path).
 */
export function buildSmsIrProvider(options?: {
  fetchImpl?: typeof fetch;
  apiKey?: string;
  templateId?: string;
  paramName?: string;
  timeoutMs?: number;
  maxRetries?: number;
}): SmsProvider {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const apiKey = (options?.apiKey ?? process.env.SMS_API_KEY ?? "").trim();
  const templateRaw = (options?.templateId ?? process.env.SMS_IR_TEMPLATE_ID ?? "").trim();
  const templateId = Number(templateRaw);
  const paramName = ((options?.paramName ?? process.env.SMS_IR_PARAM_NAME)?.trim() || "Code").slice(0, 40);
  const timeoutMs = options?.timeoutMs ?? parsePositiveInt(process.env.SMS_TIMEOUT_MS, 5000, 1000, 15000);
  const maxRetries = options?.maxRetries ?? parsePositiveInt(process.env.SMS_MAX_RETRIES, 0, 0, 1);

  if (apiKey.length < 8 || !Number.isInteger(templateId) || templateId <= 0) {
    return makeUnconfigured("sms_ir", "INVALID_CONFIG");
  }

  return {
    name: "sms_ir",
    isConfigured: true,
    async sendOtp(payload: SmsOtpPayload): Promise<SmsSendResult> {
      const outcome = await fetchWithTimeout(
        "https://api.sms.ir/v1/send/verify",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "x-api-key": apiKey,
          },
          body: JSON.stringify({
            mobile: toInternationalDigits(payload.phoneNormalized),
            templateId,
            parameters: [{ name: paramName, value: payload.code }],
          }),
        },
        timeoutMs,
        maxRetries,
        fetchImpl
      );

      if (!outcome.ok) {
        return {
          ok: false,
          provider: "sms_ir",
          deliveryState: outcome.deliveryState,
          errorCode: outcome.errorCode,
          responseCategory: outcome.responseCategory,
          durationMs: outcome.durationMs,
        };
      }

      if (!outcome.res.ok) {
        return {
          ok: false,
          provider: "sms_ir",
          ...classifyHttpStatus(outcome.res.status),
          durationMs: outcome.durationMs,
        };
      }

      try {
        const json = (await outcome.res.json()) as {
          status?: unknown;
          data?: { messageId?: unknown } | null;
        };
        if (json.status === 1) {
          const messageId =
            json.data?.messageId !== undefined && json.data?.messageId !== null
              ? String(json.data.messageId).slice(0, 120)
              : undefined;
          return {
            ok: true,
            provider: "sms_ir",
            deliveryState: "accepted",
            messageId,
            responseCategory: "sms_ir_accepted",
            durationMs: outcome.durationMs,
          };
        }
        return {
          ok: false,
          provider: "sms_ir",
          deliveryState: "rejected",
          errorCode: "PROVIDER_REJECTED",
          responseCategory: `sms_ir_status_${String(json.status ?? "unknown")}`,
          durationMs: outcome.durationMs,
        };
      } catch {
        return {
          ok: false,
          provider: "sms_ir",
          deliveryState: "unknown",
          errorCode: "INVALID_RESPONSE",
          responseCategory: "invalid_json",
          durationMs: outcome.durationMs,
        };
      }
    },
  };
}

/**
 * Official Kavenegar REST API verify/lookup adapter (`POST /v1/{API-KEY}/verify/lookup.json`).
 * Note: API key is embedded in the vendor URL path — never log the request URL.
 */
export function buildKavenegarProvider(options?: {
  fetchImpl?: typeof fetch;
  apiKey?: string;
  template?: string;
  timeoutMs?: number;
  maxRetries?: number;
}): SmsProvider {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const apiKey = (options?.apiKey ?? process.env.SMS_API_KEY ?? "").trim();
  const template = (options?.template ?? process.env.KAVENEGAR_TEMPLATE ?? "").trim();
  const timeoutMs = options?.timeoutMs ?? parsePositiveInt(process.env.SMS_TIMEOUT_MS, 5000, 1000, 15000);
  const maxRetries = options?.maxRetries ?? parsePositiveInt(process.env.SMS_MAX_RETRIES, 0, 0, 1);

  if (apiKey.length < 8 || !template || /[\s/]/.test(apiKey)) {
    return makeUnconfigured("kavenegar", "INVALID_CONFIG");
  }

  const endpoint = `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`;

  return {
    name: "kavenegar",
    isConfigured: true,
    async sendOtp(payload: SmsOtpPayload): Promise<SmsSendResult> {
      const form = new URLSearchParams({
        receptor: payload.phoneNormalized,
        token: payload.code,
        template,
        type: "sms",
      });

      const outcome = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
          body: form.toString(),
        },
        timeoutMs,
        maxRetries,
        fetchImpl
      );

      if (!outcome.ok) {
        return {
          ok: false,
          provider: "kavenegar",
          deliveryState: outcome.deliveryState,
          errorCode: outcome.errorCode,
          responseCategory: outcome.responseCategory,
          durationMs: outcome.durationMs,
        };
      }

      if (!outcome.res.ok) {
        return {
          ok: false,
          provider: "kavenegar",
          ...classifyHttpStatus(outcome.res.status),
          durationMs: outcome.durationMs,
        };
      }

      try {
        const json = (await outcome.res.json()) as {
          return?: { status?: unknown };
          entries?: { messageid?: unknown }[];
        };
        const apiStatus = Number(json.return?.status);
        if (apiStatus === 200) {
          const msgId = json.entries?.[0]?.messageid;
          return {
            ok: true,
            provider: "kavenegar",
            deliveryState: "accepted",
            messageId: msgId !== undefined && msgId !== null ? String(msgId).slice(0, 120) : undefined,
            responseCategory: "kavenegar_accepted",
            durationMs: outcome.durationMs,
          };
        }
        return {
          ok: false,
          provider: "kavenegar",
          deliveryState: "rejected",
          errorCode: apiStatus === 401 || apiStatus === 403 ? "AUTH_ERROR" : "PROVIDER_REJECTED",
          responseCategory: `kavenegar_status_${Number.isFinite(apiStatus) ? apiStatus : "unknown"}`,
          durationMs: outcome.durationMs,
        };
      } catch {
        return {
          ok: false,
          provider: "kavenegar",
          deliveryState: "unknown",
          errorCode: "INVALID_RESPONSE",
          responseCategory: "invalid_json",
          durationMs: outcome.durationMs,
        };
      }
    },
  };
}

/**
 * Official Faraz SMS / IPPanel Edge API v1 pattern adapter (`POST https://edge.ippanel.com/v1/api/send`).
 * Authenticates via `Authorization` header (key is never placed in URL path).
 */
export function buildFarazEdgeProvider(options?: {
  fetchImpl?: typeof fetch;
  apiKey?: string;
  sender?: string;
  patternCode?: string;
  paramName?: string;
  timeoutMs?: number;
  maxRetries?: number;
}): SmsProvider {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const apiKey = (options?.apiKey ?? process.env.SMS_API_KEY ?? "").trim();
  const sender = (options?.sender ?? process.env.SMS_SENDER_LINE ?? "").trim();
  const patternCode = (options?.patternCode ?? process.env.FARAZ_PATTERN_CODE ?? "").trim();
  const paramName = ((options?.paramName ?? process.env.FARAZ_PARAM_NAME)?.trim() || "code").slice(0, 40);
  const timeoutMs = options?.timeoutMs ?? parsePositiveInt(process.env.SMS_TIMEOUT_MS, 5000, 1000, 15000);
  const maxRetries = options?.maxRetries ?? parsePositiveInt(process.env.SMS_MAX_RETRIES, 0, 0, 1);

  if (apiKey.length < 8 || !sender || !patternCode) {
    return makeUnconfigured("faraz_edge", "INVALID_CONFIG");
  }

  return {
    name: "faraz_edge",
    isConfigured: true,
    async sendOtp(payload: SmsOtpPayload): Promise<SmsSendResult> {
      const outcome = await fetchWithTimeout(
        "https://edge.ippanel.com/v1/api/send",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: apiKey,
          },
          body: JSON.stringify({
            sending_type: "pattern",
            from_number: sender,
            code: patternCode,
            recipients: [toE164(payload.phoneNormalized)],
            params: { [paramName]: payload.code },
          }),
        },
        timeoutMs,
        maxRetries,
        fetchImpl
      );

      if (!outcome.ok) {
        return {
          ok: false,
          provider: "faraz_edge",
          deliveryState: outcome.deliveryState,
          errorCode: outcome.errorCode,
          responseCategory: outcome.responseCategory,
          durationMs: outcome.durationMs,
        };
      }

      if (!outcome.res.ok) {
        return {
          ok: false,
          provider: "faraz_edge",
          ...classifyHttpStatus(outcome.res.status),
          durationMs: outcome.durationMs,
        };
      }

      try {
        const json = (await outcome.res.json()) as {
          meta?: { status?: unknown; message_code?: unknown };
          data?: { message_id?: unknown } | null;
        };
        if (json.meta?.status === true) {
          const msgId = json.data?.message_id;
          return {
            ok: true,
            provider: "faraz_edge",
            deliveryState: "accepted",
            messageId: msgId !== undefined && msgId !== null ? String(msgId).slice(0, 120) : undefined,
            responseCategory: "faraz_edge_accepted",
            durationMs: outcome.durationMs,
          };
        }
        return {
          ok: false,
          provider: "faraz_edge",
          deliveryState: "rejected",
          errorCode: "PROVIDER_REJECTED",
          responseCategory: `faraz_edge_${String(json.meta?.message_code ?? "rejected")}`,
          durationMs: outcome.durationMs,
        };
      } catch {
        return {
          ok: false,
          provider: "faraz_edge",
          deliveryState: "unknown",
          errorCode: "INVALID_RESPONSE",
          responseCategory: "invalid_json",
          durationMs: outcome.durationMs,
        };
      }
    },
  };
}

let testProviderOverride: SmsProvider | null = null;

/**
 * Injects a synthetic SMS provider strictly for automated tests.
 * Refuses execution when NODE_ENV === "production".
 */
export function setSmsProviderForTesting(provider: SmsProvider | null): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("SMS test provider override is forbidden in production");
  }
  testProviderOverride = provider;
}

export function getSmsProvider(): SmsProvider {
  if (testProviderOverride && process.env.NODE_ENV !== "production") {
    return testProviderOverride;
  }

  const mode = (process.env.SMS_PROVIDER ?? "").trim().toLowerCase();
  if (!mode || mode === "unconfigured") {
    return unconfiguredProvider;
  }
  if (mode === "disabled") {
    return makeUnconfigured("disabled", "PROVIDER_DISABLED");
  }
  if (mode === "sms_ir") {
    return buildSmsIrProvider();
  }
  if (mode === "kavenegar") {
    return buildKavenegarProvider();
  }
  if (mode === "faraz_edge") {
    return buildFarazEdgeProvider();
  }
  if (mode === "generic_http") {
    return buildGenericHttpProvider();
  }

  return unconfiguredProvider;
}

export function getSmsStatus(): { configured: boolean; provider: string } {
  const provider = getSmsProvider();
  return {
    configured: provider.isConfigured,
    provider: provider.name,
  };
}
