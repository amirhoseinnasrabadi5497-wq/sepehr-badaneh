"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { normalizeIranianMobile } from "@/lib/phone";
import { toPersianDigits } from "@/lib/format";
import type { CustomerAddress, Order } from "@/lib/types";

export interface AuthenticatedCustomer {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  status: string;
  phoneVerified: boolean;
  phoneVerifiedAt: string | null;
  addresses: CustomerAddress[];
  orders: Order[];
  createdAt: string;
}

interface CustomerOtpAuthCardProps {
  smsConfigured: boolean;
  compact?: boolean;
  heading?: string;
  subtitle?: string;
  onAuthenticated: (customer: AuthenticatedCustomer, csrfToken: string) => void;
}

type OtpPurpose = "login" | "register";

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return toPersianDigits(`${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`);
}

export function CustomerOtpAuthCard({
  smsConfigured,
  compact = false,
  heading,
  subtitle,
  onAuthenticated,
}: CustomerOtpAuthCardProps) {
  const [purpose, setPurpose] = useState<OtpPurpose>("login");
  const [step, setStep] = useState<"phone" | "code">("phone");

  const [phoneInput, setPhoneInput] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  const [challengeId, setChallengeId] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [codeInput, setCodeInput] = useState("");

  const [expiresRemaining, setExpiresRemaining] = useState(0);
  const [resendRemaining, setResendRemaining] = useState(0);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (step !== "code") return;
    if (expiresRemaining <= 0 && resendRemaining <= 0) return;

    const timer = window.setInterval(() => {
      setExpiresRemaining((prev) => (prev > 0 ? prev - 1 : 0));
      setResendRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, expiresRemaining, resendRemaining]);

  const previewCanonical = normalizeIranianMobile(phoneInput);

  function resetToPhone(nextPurpose?: OtpPurpose) {
    if (nextPurpose) setPurpose(nextPurpose);
    setStep("phone");
    setChallengeId("");
    setCodeInput("");
    setExpiresRemaining(0);
    setResendRemaining(0);
    setError("");
    setStatusMsg("");
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatusMsg("");

    const canonical = normalizeIranianMobile(phoneInput);
    if (!canonical) {
      setError("شماره موبایل ایرانی معتبر وارد کنید (مثال: 09121234567 یا +989121234567).");
      return;
    }
    if (purpose === "register" && fullName.trim().length < 2) {
      setError("برای ثبت‌نام جدید، نام و نام خانوادگی (حداقل ۲ حرف) الزامی است.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/customer/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: canonical,
          purpose,
          fullName: purpose === "register" ? fullName.trim() : "",
          email: purpose === "register" ? email.trim() : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "درخواست کد تأیید انجام نشد.");
        return;
      }

      setNormalizedPhone(canonical);
      setChallengeId(String(data.challengeId));
      setExpiresRemaining(Number(data.expiresInSeconds ?? 120));
      setResendRemaining(Number(data.resendAfterSeconds ?? 30));
      setCodeInput("");
      setStep("code");
      setStatusMsg(data.message || "در صورت معتبر بودن شماره، کد تأیید ارسال شد.");
    } catch {
      setError("خطا در ارتباط با سرور. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResendOtp() {
    if (resendRemaining > 0 || !challengeId || !normalizedPhone) return;
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/customer/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId,
          phone: normalizedPhone,
          purpose,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ارسال مجدد کد انجام نشد.");
        return;
      }
      setChallengeId(String(data.challengeId));
      setExpiresRemaining(Number(data.expiresInSeconds ?? 120));
      setResendRemaining(Number(data.resendAfterSeconds ?? 30));
      setCodeInput("");
      setStatusMsg(data.message || "کد جدید صادر و ارسال شد.");
    } catch {
      setError("خطا در ارتباط با سرور. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatusMsg("");

    if (expiresRemaining <= 0) {
      setError("مدت اعتبار این کد به پایان رسیده است. کد جدید درخواست کنید.");
      return;
    }

    const cleaned = codeInput.trim();
    if (cleaned.length < 6) {
      setError("کد تأیید ۶ رقمی را کامل وارد کنید.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/customer/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId,
          phone: normalizedPhone,
          purpose,
          code: cleaned,
          fullName: purpose === "register" ? fullName.trim() : "",
          email: purpose === "register" ? email.trim() : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تأیید کد انجام نشد.");
        return;
      }
      setCodeInput("");
      setChallengeId("");
      onAuthenticated(data.customer, String(data.csrfToken ?? ""));
    } catch {
      setError("خطا در ارتباط با سرور. دوباره تلاش کنید.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`liquid-glass-strong rounded-[28px] ${compact ? "p-5 sm:p-6" : "p-6 sm:p-8"}`}
    >
      {(heading || subtitle) && (
        <div className="mb-5">
          {heading && (
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#13294b]">
              <Smartphone className="h-5 w-5 text-[#1769f5]" />
              <span>{heading}</span>
            </h2>
          )}
          {subtitle && (
            <p className="mt-1 text-xs leading-6 text-[#5b7294]">{subtitle}</p>
          )}
        </div>
      )}

      {!smsConfigured && (
        <div
          role="note"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs leading-6 text-amber-900"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>سرویس پیامک پیکربندی نشده است:</strong> ارسال کد یک‌بارمصرف
            در این محیط غیرفعال است. درخواست کد تا زمان تنظیم متغیرهای{" "}
            <code dir="ltr">SMS_PROVIDER</code> با خطای سرویس پاسخ داده می‌شود و
            هیچ ارسال جعلی انجام نمی‌گیرد.
          </div>
        </div>
      )}

      {step === "phone" && (
        <>
          <div
            role="tablist"
            aria-label="نوع احراز هویت"
            className="mb-5 flex gap-1 rounded-2xl bg-[#eaf4ff] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={purpose === "login"}
              onClick={() => resetToPhone("login")}
              className={`flex-1 cursor-pointer rounded-xl py-2.5 text-xs font-bold transition-colors ${
                purpose === "login"
                  ? "bg-white text-[#1769f5] shadow-sm"
                  : "text-[#3b5275]"
              }`}
            >
              ورود با شماره موبایل
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={purpose === "register"}
              onClick={() => resetToPhone("register")}
              className={`flex-1 cursor-pointer rounded-xl py-2.5 text-xs font-bold transition-colors ${
                purpose === "register"
                  ? "bg-white text-[#1769f5] shadow-sm"
                  : "text-[#3b5275]"
              }`}
            >
              ثبت‌نام جدید
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold leading-6 text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleRequestOtp} className="space-y-4">
            {purpose === "register" && (
              <>
                <div>
                  <label
                    htmlFor="otp-fullname"
                    className="mb-1.5 block text-xs font-bold text-[#3b5275]"
                  >
                    نام و نام خانوادگی
                  </label>
                  <input
                    id="otp-fullname"
                    required
                    minLength={2}
                    maxLength={80}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: علی رضایی"
                    className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="otp-email"
                    className="mb-1.5 block text-xs font-bold text-[#3b5275]"
                  >
                    ایمیل (اختیاری)
                  </label>
                  <input
                    id="otp-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="otp-phone"
                className="mb-1.5 block text-xs font-bold text-[#3b5275]"
              >
                شماره موبایل (ایران)
              </label>
              <input
                id="otp-phone"
                dir="ltr"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="09121234567"
                className="surface-input tabular-nums w-full rounded-xl px-3.5 py-2.5 text-start font-mono text-sm tracking-wide"
              />
              <p className="mt-1.5 text-[11px] text-[#5b7294]">
                فرمت‌های مجاز: <code dir="ltr">09xxxxxxxxx</code> یا{" "}
                <code dir="ltr">+989xxxxxxxxx</code>
                {previewCanonical && phoneInput.trim() !== previewCanonical && (
                  <span className="ms-2 font-bold text-[#1769f5]">
                    · نرمال‌شده: <code dir="ltr">{previewCanonical}</code>
                  </span>
                )}
              </p>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-55"
            >
              <Smartphone className="h-4 w-4" />
              <span>
                {busy
                  ? "در حال ارسال درخواست..."
                  : purpose === "register"
                    ? "دریافت کد تأیید ثبت‌نام"
                    : "دریافت کد تأیید ورود"}
              </span>
            </button>
          </form>
        </>
      )}

      {step === "code" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f5f9ff] px-3.5 py-2.5 text-xs">
            <span className="text-[#3b5275]">
              شماره:{" "}
              <strong dir="ltr" className="font-mono text-[#13294b]">
                {normalizedPhone}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => resetToPhone()}
              className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#1769f5] hover:underline"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>تغییر شماره</span>
            </button>
          </div>

          {statusMsg && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[#1769f5]/20 bg-[#eaf4ff]/70 px-3.5 py-2.5 text-xs font-semibold leading-6 text-[#13294b]"
            >
              {statusMsg}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold leading-6 text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label
                htmlFor="otp-code"
                className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#3b5275]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#1769f5]" />
                  <span>کد تأیید ۶ رقمی</span>
                </span>
                <span
                  aria-live="polite"
                  className={`tabular-nums inline-flex items-center gap-1 text-[11px] font-bold ${
                    expiresRemaining > 0 ? "text-[#1769f5]" : "text-rose-600"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {expiresRemaining > 0
                    ? `اعتبار: ${formatCountdown(expiresRemaining)}`
                    : "کد منقضی شده است"}
                </span>
              </label>
              <input
                id="otp-code"
                dir="ltr"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={codeInput}
                onChange={(e) =>
                  setCodeInput(
                    e.target.value
                      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
                      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
                      .replace(/\D/g, "")
                      .slice(0, 6)
                  )
                }
                placeholder="123456"
                className="surface-input tabular-nums w-full rounded-xl px-4 py-3 text-center font-mono text-base font-extrabold tracking-[0.35em]"
              />
            </div>

            <button
              type="submit"
              disabled={busy || expiresRemaining <= 0 || codeInput.length !== 6}
              className="btn-primary w-full cursor-pointer rounded-xl py-3 text-sm font-bold disabled:opacity-55"
            >
              {busy ? "در حال بررسی کد..." : "تأیید و ادامه"}
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-[#1769f5]/12 pt-3 text-xs">
            <span className="text-[#5b7294]">کدی دریافت نکردید؟</span>
            <button
              type="button"
              disabled={busy || resendRemaining > 0}
              onClick={handleResendOtp}
              className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-[#1769f5] disabled:cursor-not-allowed disabled:text-[#7c92b3]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {resendRemaining > 0
                  ? `ارسال مجدد تا ${formatCountdown(resendRemaining)}`
                  : "ارسال مجدد کد"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
