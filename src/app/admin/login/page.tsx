"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { BrandCrest } from "@/components/Navbar";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [requiresTotp, setRequiresTotp] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          totpCode: requiresTotp ? totpCode : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresTotp) setRequiresTotp(true);
        setError(data.error || "ورود ناموفق بود");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="hero-backdrop blueprint-grid-light flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3b5275] transition-colors hover:text-[#1769f5]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>بازگشت به فروشگاه</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13294b]">
            <ShieldCheck className="h-4 w-4 text-[#1769f5]" />
            <span>نشست محافظت‌شده</span>
          </span>
        </div>

        <div className="liquid-glass-strong rounded-[28px] p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <BrandCrest className="h-11 w-11" />
            <div>
              <h1 className="text-xl font-extrabold text-[#13294b]">
                ورود به پنل مدیریت فروشنده
              </h1>
              <p className="text-xs text-[#5b7294]">
                سپهر بدنه · مدیریت کاتالوگ، موجودی و تخفیف‌ها
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold leading-6 text-rose-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="mb-1.5 block text-xs font-bold text-[#3b5275]"
              >
                نام کاربری
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                dir="ltr"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-bold text-[#3b5275]"
              >
                رمز عبور
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                dir="ltr"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            {requiresTotp && (
              <div>
                <label
                  htmlFor="admin-totp"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#13294b]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#1769f5]" />
                  <span>کد تأیید دو مرحله‌ای یا کد بازیابی</span>
                </label>
                <input
                  id="admin-totp"
                  type="text"
                  autoComplete="one-time-code"
                  dir="ltr"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456 یا XXXX-XXXX-XXXX-XXXX"
                  className="surface-input tabular-nums w-full rounded-xl px-3.5 py-2.5 text-center text-sm tracking-[0.12em]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>{loading ? "در حال بررسی..." : "ورود به داشبورد"}</span>
            </button>
          </form>

          <p className="mt-5 border-t border-[#1769f5]/12 pt-4 text-[11px] leading-6 text-[#5b7294]">
            اطلاعات حساب مدیر اولیه در فایل محلی <code dir="ltr">.env.local</code>{" "}
            ذخیره شده است. رمز عبور با <code dir="ltr">scrypt</code> هش می‌شود.
          </p>
        </div>
      </div>
    </main>
  );
}
