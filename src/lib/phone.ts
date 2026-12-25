const IR_MOBILE_CANONICAL_RE = /^09\d{9}$/;

function toAsciiDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Normalizes supported Iranian mobile number formats into canonical 11-digit `09XXXXXXXXX`.
 *
 * Accepted inputs (after converting Persian/Arabic-Indic digits and stripping spaces,
 * dashes, dots, parentheses, and invisible directional marks):
 * - `09XXXXXXXXX`     (11 digits)
 * - `+989XXXXXXXXX`   (international E.164)
 * - `00989XXXXXXXXX`  (international 00 prefix)
 * - `989XXXXXXXXX`    (country code without +)
 * - `9XXXXXXXXX`      (10 digits without leading 0)
 *
 * Returns `null` for any invalid or unsupported value.
 */
export function normalizeIranianMobile(input: string): string | null {
  if (typeof input !== "string") return null;
  const ascii = toAsciiDigits(input)
    .replace(/[\s\-().\u200b-\u200f\ufeff]/g, "")
    .trim();

  if (!ascii) return null;

  let candidate = ascii;
  if (candidate.startsWith("+98")) {
    candidate = `0${candidate.slice(3)}`;
  } else if (candidate.startsWith("0098")) {
    candidate = `0${candidate.slice(4)}`;
  } else if (candidate.startsWith("98") && candidate.length === 12) {
    candidate = `0${candidate.slice(2)}`;
  } else if (/^9\d{9}$/.test(candidate)) {
    candidate = `0${candidate}`;
  }

  return IR_MOBILE_CANONICAL_RE.test(candidate) ? candidate : null;
}

export function isValidIranianMobile(input: string): boolean {
  return normalizeIranianMobile(input) !== null;
}

export function maskIranianMobile(phone: string): string {
  const norm = normalizeIranianMobile(phone) ?? phone.trim();
  if (norm.length >= 7) {
    return `${norm.slice(0, 4)}***${norm.slice(-2)}`;
  }
  return "***";
}
