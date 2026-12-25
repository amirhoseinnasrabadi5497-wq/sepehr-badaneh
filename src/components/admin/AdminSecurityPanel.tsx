"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { formatDateFa, formatNumberFa } from "@/lib/format";
import type { AdminUserPublic, AuditLog } from "@/lib/types";

interface AdminSecurityPanelProps {
  user: AdminUserPublic;
  csrfToken: string;
  logs: AuditLog[];
  onUserUpdated: (patch: Partial<AdminUserPublic>) => void;
  onCsrfRotated: (nextCsrfToken: string) => void;
  onRefreshLogs: () => void;
  toast: (message: string, tone?: "success" | "error" | "info") => void;
}

interface TotpSetupState {
  secret: string;
  otpauthUri: string;
  qrDataUrl: string;
}

export function AdminSecurityPanel({
  user,
  csrfToken,
  logs,
  onUserUpdated,
  onCsrfRotated,
  onRefreshLogs,
  toast,
}: AdminSecurityPanelProps) {
  const remainingCodes = user.remainingRecoveryCodesCount ?? 0;

  // TOTP Setup state (kept only in memory during active enrollment)
  const [setupData, setSetupData] = useState<TotpSetupState | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpErr, setTotpErr] = useState("");
  const [totpMsg, setTotpMsg] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);

  // One-time recovery codes display state (cleared on acknowledgement)
  const [oneTimeCodes, setOneTimeCodes] = useState<string[] | null>(null);
  const [copiedAllCodes, setCopiedAllCodes] = useState(false);

  // Regenerate / Disable panels (re-authenticated with current password)
  const [activeDangerFlow, setActiveDangerFlow] = useState<
    "none" | "regenerate" | "disable"
  >("none");
  const [reauthPassword, setReauthPassword] = useState("");
  const [showReauthPw, setShowReauthPw] = useState(false);
  const [confirmDisableChecked, setConfirmDisableChecked] = useState(false);

  // Password Change state
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confPw, setConfPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  async function handleStartSetup() {
    setTotpErr("");
    setTotpMsg("");
    setTotpBusy(true);
    try {
      const res = await fetch("/api/admin/security/totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ action: "setup" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTotpErr(data.error || "شروع راه‌اندازی ناموفق بود");
        return;
      }
      setSetupData({
        secret: data.secret,
        otpauthUri: data.otpauthUri,
        qrDataUrl: data.qrDataUrl,
      });
      setSetupCode("");
      onRefreshLogs();
    } catch {
      setTotpErr("خطا در ارتباط با سرور");
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleCancelSetup() {
    setTotpErr("");
    setTotpBusy(true);
    try {
      await fetch("/api/admin/security/totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ action: "cancel_setup" }),
      });
    } finally {
      setSetupData(null);
      setSetupCode("");
      setCopiedSecret(false);
      setTotpBusy(false);
    }
  }

  async function handleConfirmEnable(e: React.FormEvent) {
    e.preventDefault();
    setTotpErr("");
    setTotpMsg("");
    const cleaned = setupCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setTotpErr("کد ۶ رقمی نمایش‌داده‌شده در اپلیکیشن احراز هویت را وارد کنید");
      return;
    }
    setTotpBusy(true);
    try {
      const res = await fetch("/api/admin/security/totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ action: "enable", code: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTotpErr(data.error || "تأیید کد ناموفق بود");
        return;
      }
      // Immediately clear provisioning secret & QR code from client state
      setSetupData(null);
      setSetupCode("");
      setCopiedSecret(false);
      setOneTimeCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : null);
      onUserUpdated({
        totpEnabled: true,
        remainingRecoveryCodesCount: data.remainingRecoveryCodesCount ?? 8,
      });
      setTotpMsg("ورود دو مرحله‌ای (TOTP) با موفقیت فعال شد.");
      toast("ورود دو مرحله‌ای فعال شد");
      onRefreshLogs();
    } catch {
      setTotpErr("خطا در ارتباط با سرور");
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleRegenerateCodes(e: React.FormEvent) {
    e.preventDefault();
    setTotpErr("");
    setTotpMsg("");
    if (!reauthPassword) {
      setTotpErr("برای تولید مجدد کدها، رمز عبور فعلی الزامی است");
      return;
    }
    setTotpBusy(true);
    try {
      const res = await fetch("/api/admin/security/totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          action: "regenerate_recovery_codes",
          currentPassword: reauthPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTotpErr(data.error || "تولید مجدد کدهای بازیابی ناموفق بود");
        return;
      }
      setReauthPassword("");
      setShowReauthPw(false);
      setActiveDangerFlow("none");
      setOneTimeCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : null);
      onUserUpdated({
        remainingRecoveryCodesCount: data.remainingRecoveryCodesCount ?? 8,
      });
      setTotpMsg("کدهای بازیابی جدید صادر و کدهای قبلی باطل شدند.");
      toast("کدهای بازیابی بازتولید شدند");
      onRefreshLogs();
    } catch {
      setTotpErr("خطا در ارتباط با سرور");
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleDisableTotp(e: React.FormEvent) {
    e.preventDefault();
    setTotpErr("");
    setTotpMsg("");
    if (!confirmDisableChecked) {
      setTotpErr("لطفاً ابتدا تیک تأیید کاهش سطح امنیت را بزنید");
      return;
    }
    if (!reauthPassword) {
      setTotpErr("رمز عبور فعلی الزامی است");
      return;
    }
    setTotpBusy(true);
    try {
      const res = await fetch("/api/admin/security/totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          action: "disable",
          currentPassword: reauthPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTotpErr(data.error || "غیرفعال‌سازی انجام نشد");
        return;
      }
      setReauthPassword("");
      setShowReauthPw(false);
      setConfirmDisableChecked(false);
      setActiveDangerFlow("none");
      setOneTimeCodes(null);
      onUserUpdated({
        totpEnabled: false,
        remainingRecoveryCodesCount: 0,
      });
      setTotpMsg("ورود دو مرحله‌ای غیرفعال و کدهای بازیابی پاک‌سازی شدند.");
      toast("ورود دو مرحله‌ای غیرفعال شد", "info");
      onRefreshLogs();
    } catch {
      setTotpErr("خطا در ارتباط با سرور");
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwErr("");
    setPwMsg("");
    if (newPw !== confPw) {
      setPwErr("تکرار رمز عبور جدید مطابقت ندارد");
      return;
    }
    if (newPw.length < 10 || !/[a-z]/.test(newPw) || !/[A-Z]/.test(newPw) || !/\d/.test(newPw)) {
      setPwErr("رمز جدید باید حداقل ۱۰ کاراکتر و شامل حروف بزرگ، کوچک و عدد باشد");
      return;
    }
    if (newPw === curPw) {
      setPwErr("رمز عبور جدید باید با رمز عبور فعلی متفاوت باشد");
      return;
    }

    setPwBusy(true);
    try {
      const res = await fetch("/api/admin/security/password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          currentPassword: curPw,
          newPassword: newPw,
          confirmPassword: confPw,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwErr(data.error || "تغییر رمز عبور ناموفق بود");
        return;
      }
      if (typeof data.csrfToken === "string" && data.csrfToken.length > 0) {
        onCsrfRotated(data.csrfToken);
      }
      setCurPw("");
      setNewPw("");
      setConfPw("");
      setPwMsg("رمز عبور تغییر کرد، نشست‌های قبلی باطل شدند و نشست جدید صادر گردید.");
      toast("رمز عبور تغییر کرد");
      onRefreshLogs();
    } catch {
      setPwErr("خطا در ارتباط با سرور");
    } finally {
      setPwBusy(false);
    }
  }

  function handleCopyText(text: string, onCopied: () => void) {
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        onCopied();
        setTimeout(() => {
          setCopiedSecret(false);
          setCopiedAllCodes(false);
        }, 2500);
      })
      .catch(() => {
        toast("کپی خودکار توسط مرورگر مسدود شد", "info");
      });
  }

  function handleDownloadRecoveryCodes() {
    if (!oneTimeCodes) return;
    const content = [
      "سپهر بدنه - کدهای بازیابی یک‌بارمصرف پنل مدیریت",
      `نام کاربری: ${user.username}`,
      `تاریخ صدور: ${new Date().toISOString()}`,
      "",
      "هر کد تنها یک بار قابل استفاده است. این فایل را در جای امن نگهداری کنید.",
      "",
      ...oneTimeCodes.map((c, idx) => `${idx + 1}. ${c}`),
      "",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sepehr-badaneh-recovery-codes.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const securityBadgeTone = user.totpEnabled
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : "bg-amber-50 text-amber-800 border-amber-200";

  const recoveryTone = !user.totpEnabled
    ? "text-[#5b7294]"
    : remainingCodes >= 4
      ? "text-emerald-700"
      : remainingCodes >= 1
        ? "text-amber-700"
        : "text-rose-700";

  return (
    <div className="space-y-6">
      {/* Status Overview Row */}
      <div className="grid gap-3.5 md:grid-cols-3">
        <div className="liquid-glass-strong rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#5b7294]">
              ورود دو مرحله‌ای (TOTP)
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${securityBadgeTone}`}
            >
              {user.totpEnabled ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>فعال</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>غیرفعال</span>
                </>
              )}
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-6 text-[#3b5275]">
            استاندارد <code dir="ltr">RFC 6238</code> با کلید رمزگذاری‌شده{" "}
            <code dir="ltr">AES-256-GCM</code> و جلوگیری از استفاده مجدد کد.
          </p>
        </div>

        <div className="liquid-glass-strong rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#5b7294]">
              کدهای بازیابی باقی‌مانده
            </span>
            <span className={`tabular-nums text-lg font-extrabold ${recoveryTone}`}>
              {formatNumberFa(remainingCodes)}
            </span>
          </div>
          <p className="mt-2 text-xs leading-6 text-[#3b5275]">
            هر کد ۶۴ بیتی فقط یک‌بار مصرف است و تنها هش{" "}
            <code dir="ltr">HMAC-SHA256</code> آن نگهداری می‌شود.
          </p>
        </div>

        <div className="liquid-glass-strong rounded-2xl p-5">
          <span className="text-xs font-semibold text-[#5b7294]">
            محافظت نشست و دسترسی
          </span>
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold text-[#1769f5]">
            <span className="rounded-lg bg-[#eaf4ff] px-2 py-1">HttpOnly</span>
            <span className="rounded-lg bg-[#eaf4ff] px-2 py-1">SameSite=Strict</span>
            <span className="rounded-lg bg-[#eaf4ff] px-2 py-1">CSRF</span>
            <span className="rounded-lg bg-[#eaf4ff] px-2 py-1">چرخش نشست</span>
            <span className="rounded-lg bg-[#eaf4ff] px-2 py-1">نرخ‌سنجی پیش‌رونده</span>
          </div>
        </div>
      </div>

      {/* One-time Recovery Codes Reveal Card */}
      {oneTimeCodes && (
        <div
          role="region"
          aria-label="کدهای بازیابی یک‌بارمصرف"
          className="liquid-glass-strong rounded-[26px] border border-amber-300/80 bg-amber-50/70 p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-[#13294b]">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <span>کدهای بازیابی یک‌بارمصرف (نمایش فقط یک بار)</span>
              </h2>
              <p className="mt-1.5 text-xs leading-6 text-[#3b5275]">
                این کدها پس از بستن این بخش دیگر قابل نمایش نخواهند بود. در صورت
                دسترسی نداشتن به اپلیکیشن احراز هویت می‌توانید با هر کد فقط یک
                بار وارد شوید.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopyText(oneTimeCodes.join("\n"), () => setCopiedAllCodes(true))
                }
                className="btn-outline inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                {copiedAllCodes ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>کپی همه</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadRecoveryCodes}
                className="btn-outline inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>دانلود فایل</span>
              </button>
            </div>
          </div>

          <div
            dir="ltr"
            className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
          >
            {oneTimeCodes.map((code) => (
              <div
                key={code}
                className="tabular-nums rounded-xl border border-[#1769f5]/15 bg-white px-3 py-2.5 text-center font-mono text-xs font-bold tracking-wider text-[#13294b]"
              >
                {code}
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setOneTimeCodes(null);
                setCopiedAllCodes(false);
              }}
              className="btn-primary cursor-pointer rounded-xl px-5 py-2.5 text-xs font-bold"
            >
              کدها را در جای امن ذخیره کردم
            </button>
          </div>
        </div>
      )}

      {/* TOTP Management Panel */}
      <div className="liquid-glass-strong rounded-[26px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1769f5]/12 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf4ff] text-[#1769f5]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#13294b]">
                احراز هویت دو مرحله‌ای (TOTP)
              </h2>
              <p className="text-xs text-[#5b7294]">
                حساب مدیر: <code dir="ltr">{user.username}</code> · بازه کدها ۳۰
                ثانیه با تحمل ساعت ±۱ گام
              </p>
            </div>
          </div>
        </div>

        {totpErr && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700"
          >
            {totpErr}
          </div>
        )}
        {totpMsg && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700"
          >
            {totpMsg}
          </div>
        )}

        {!user.totpEnabled && !setupData && (
          <div className="mt-5 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <p className="max-w-2xl text-xs leading-6 text-[#3b5275]">
              برای محافظت بیشتر از پنل مدیریت در برابر افشای رمز عبور، ورود دو
              مرحله‌ای را با یکی از اپلیکیشن‌های استاندارد (مانند Google
              Authenticator، Aegis یا Bitwarden) فعال کنید. تا زمانی که کد ۶
              رقمی تأیید نشود، ورود دو مرحله‌ای فعال نخواهد شد.
            </p>
            <button
              type="button"
              onClick={handleStartSetup}
              disabled={totpBusy}
              className="btn-primary inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{totpBusy ? "در حال آماده‌سازی..." : "شروع راه‌اندازی"}</span>
            </button>
          </div>
        )}

        {!user.totpEnabled && setupData && (
          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#1769f5]/15 bg-white p-5 lg:col-span-5">
              <img
                src={setupData.qrDataUrl}
                alt="کد QR برای افزودن به اپلیکیشن احراز هویت"
                width={216}
                height={216}
                className="rounded-xl border border-[#1769f5]/10 bg-white p-2"
              />
              <span className="text-[11px] font-semibold text-[#5b7294]">
                اسکن با اپلیکیشن احراز هویت
              </span>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                  یا کلید دستی را وارد کنید (Base32)
                </span>
                <div className="flex items-center gap-2">
                  <code
                    dir="ltr"
                    className="flex-1 overflow-x-auto rounded-xl border border-[#1769f5]/15 bg-[#f5f9ff] px-3.5 py-2.5 font-mono text-xs font-bold tracking-wider text-[#13294b]"
                  >
                    {setupData.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(setupData.secret, () => setCopiedSecret(true))
                    }
                    className="btn-outline inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold"
                  >
                    {copiedSecret ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>کپی</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <form onSubmit={handleConfirmEnable} className="space-y-3">
                <div>
                  <label
                    htmlFor="totp-confirm-code"
                    className="mb-1.5 block text-xs font-bold text-[#3b5275]"
                  >
                    کد ۶ رقمی نمایش‌داده‌شده در اپلیکیشن
                  </label>
                  <input
                    id="totp-confirm-code"
                    dir="ltr"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="surface-input tabular-nums w-full max-w-xs rounded-xl px-4 py-2.5 text-center font-mono text-sm font-bold tracking-[0.25em]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={totpBusy || setupCode.length !== 6}
                    className="btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4" />
                    <span>{totpBusy ? "در حال بررسی..." : "تأیید و فعال‌سازی"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={totpBusy}
                    onClick={handleCancelSetup}
                    className="btn-outline inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                  >
                    <X className="h-4 w-4" />
                    <span>انصراف</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {user.totpEnabled && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  ورود دو مرحله‌ای فعال است. کدهای بازیابی باقی‌مانده:{" "}
                  {formatNumberFa(remainingCodes)} عدد
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTotpErr("");
                    setTotpMsg("");
                    setReauthPassword("");
                    setConfirmDisableChecked(false);
                    setActiveDangerFlow(
                      activeDangerFlow === "regenerate" ? "none" : "regenerate"
                    );
                  }}
                  className="btn-outline inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#13294b]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#1769f5]" />
                  <span>تولید مجدد کدهای بازیابی</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTotpErr("");
                    setTotpMsg("");
                    setReauthPassword("");
                    setConfirmDisableChecked(false);
                    setActiveDangerFlow(
                      activeDangerFlow === "disable" ? "none" : "disable"
                    );
                  }}
                  className="cursor-pointer rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  غیرفعال‌سازی TOTP
                </button>
              </div>
            </div>

            {activeDangerFlow === "regenerate" && (
              <form
                onSubmit={handleRegenerateCodes}
                className="space-y-3 rounded-2xl border border-[#1769f5]/20 bg-[#f5f9ff] p-4"
              >
                <h3 className="text-sm font-extrabold text-[#13294b]">
                  تولید مجدد کدهای بازیابی
                </h3>
                <p className="text-xs leading-6 text-[#3b5275]">
                  با ادامه این عملیات، تمام کدهای بازیابی قبلی باطل شده و ۸ کد
                  جدید یک‌بارمصرف صادر می‌شود. برای تأیید هویت رمز عبور فعلی خود
                  را وارد کنید.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    dir="ltr"
                    type={showReauthPw ? "text" : "password"}
                    required
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    placeholder="رمز عبور فعلی"
                    className="surface-input w-full max-w-xs rounded-xl px-3.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowReauthPw((v) => !v)}
                    className="btn-outline flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl"
                    aria-label={showReauthPw ? "مخفی کردن رمز" : "نمایش رمز"}
                  >
                    {showReauthPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={totpBusy}
                    className="btn-primary cursor-pointer rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
                  >
                    {totpBusy ? "در حال صدور..." : "صدور کدهای جدید"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDangerFlow("none");
                      setReauthPassword("");
                    }}
                    className="btn-outline cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            )}

            {activeDangerFlow === "disable" && (
              <form
                onSubmit={handleDisableTotp}
                className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4"
              >
                <h3 className="text-sm font-extrabold text-rose-800">
                  تأیید غیرفعال‌سازی ورود دو مرحله‌ای
                </h3>
                <p className="text-xs leading-6 text-rose-900/80">
                  غیرفعال‌سازی TOTP باعث می‌شود ورود به پنل مدیریت تنها با نام
                  کاربری و رمز عبور انجام شود و تمامی کدهای بازیابی حذف شوند.
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-rose-800">
                  <input
                    type="checkbox"
                    checked={confirmDisableChecked}
                    onChange={(e) => setConfirmDisableChecked(e.target.checked)}
                    className="h-4 w-4 rounded accent-rose-600"
                  />
                  <span>از کاهش سطح امنیت حساب مطمئن هستم</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    dir="ltr"
                    type={showReauthPw ? "text" : "password"}
                    required
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    placeholder="رمز عبور فعلی"
                    className="surface-input w-full max-w-xs rounded-xl bg-white px-3.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowReauthPw((v) => !v)}
                    className="btn-outline flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white"
                    aria-label={showReauthPw ? "مخفی کردن رمز" : "نمایش رمز"}
                  >
                    {showReauthPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={totpBusy || !confirmDisableChecked}
                    className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    {totpBusy ? "در حال بررسی..." : "تأیید و غیرفعال‌سازی"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDangerFlow("none");
                      setReauthPassword("");
                      setConfirmDisableChecked(false);
                    }}
                    className="btn-outline cursor-pointer rounded-xl bg-white px-4 py-2 text-xs font-bold"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Password Change + Audit Log */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleChangePassword}
          className="liquid-glass-strong space-y-4 rounded-[26px] p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#1769f5]" />
            <h2 className="text-lg font-extrabold text-[#13294b]">
              تغییر رمز عبور مدیر
            </h2>
          </div>
          <p className="text-xs leading-6 text-[#5b7294]">
            رمز جدید باید حداقل ۱۰ کاراکتر و شامل حروف بزرگ، کوچک و عدد باشد. پس
            از تغییر، همه نشست‌های قبلی باطل و نشست جدید صادر می‌شود.
          </p>

          {pwErr && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700"
            >
              {pwErr}
            </div>
          )}
          {pwMsg && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700"
            >
              {pwMsg}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-cur-pw"
              className="mb-1.5 block text-xs font-bold text-[#3b5275]"
            >
              رمز عبور فعلی
            </label>
            <input
              id="admin-cur-pw"
              dir="ltr"
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              required
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="admin-new-pw"
              className="mb-1.5 block text-xs font-bold text-[#3b5275]"
            >
              رمز عبور جدید
            </label>
            <input
              id="admin-new-pw"
              dir="ltr"
              type={showPw ? "text" : "password"}
              autoComplete="new-password"
              required
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="admin-conf-pw"
              className="mb-1.5 block text-xs font-bold text-[#3b5275]"
            >
              تکرار رمز عبور جدید
            </label>
            <input
              id="admin-conf-pw"
              dir="ltr"
              type={showPw ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confPw}
              onChange={(e) => setConfPw(e.target.value)}
              className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#1769f5]"
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span>{showPw ? "مخفی کردن" : "نمایش رمز عبور"}</span>
          </button>

          <div>
            <button
              type="submit"
              disabled={pwBusy}
              className="btn-primary cursor-pointer rounded-xl px-6 py-3 text-xs font-bold disabled:opacity-50"
            >
              {pwBusy ? "در حال ثبت..." : "ثبت رمز عبور جدید"}
            </button>
          </div>
        </form>

        <div className="liquid-glass-strong rounded-[26px] p-6 lg:col-span-7">
          <h2 className="mb-4 text-base font-extrabold text-[#13294b]">
            گزارش رویدادهای اخیر پنل
          </h2>
          <div className="max-h-96 space-y-2 overflow-y-auto text-xs">
            {logs.slice(0, 25).map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-[#1769f5]/12 bg-white px-3.5 py-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="font-mono text-[11px] font-bold text-[#1769f5]"
                    dir="ltr"
                  >
                    {log.action}
                  </span>
                  <span className="text-[11px] text-[#5b7294]">
                    {formatDateFa(log.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-[#3b5275]">{log.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
