"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import {
  CheckCircle2,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { PartCard } from "./PartCard";
import { CartDrawer } from "./CartDrawer";
import {
  CustomerOtpAuthCard,
  type AuthenticatedCustomer,
} from "./CustomerOtpAuthCard";
import { useWishlist } from "./WishlistContext";
import { useToast } from "./ToastContext";
import {
  IRAN_PROVINCES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDateFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import type { CustomerAddress, Part, StoreSettings } from "@/lib/types";

type AccountTab = "profile" | "orders" | "wishlist" | "addresses" | "security";

export function AccountClient({
  settings,
  allParts,
}: {
  settings: StoreSettings;
  allParts: Part[];
}) {
  const { ids: wishlistIds } = useWishlist();
  const { toast } = useToast();

  const [tab, setTab] = useState<AccountTab>("profile");
  const [customer, setCustomer] = useState<AuthenticatedCustomer | null>(null);
  const [csrfToken, setCsrfToken] = useState<string>("");
  const [smsConfigured, setSmsConfigured] = useState<boolean>(false);
  const [loadingSession, setLoadingSession] = useState(true);

  const [profName, setProfName] = useState("");
  const [profEmail, setProfEmail] = useState("");

  const [newAddrLabel, setNewAddrLabel] = useState("");
  const [newAddrProvince, setNewAddrProvince] = useState("تهران");
  const [newAddrCity, setNewAddrCity] = useState("");
  const [newAddrText, setNewAddrText] = useState("");
  const [newAddrPostal, setNewAddrPostal] = useState("");

  const [actionError, setActionError] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("tab");
    const raf = window.requestAnimationFrame(() => {
      if (t === "wishlist" || t === "orders" || t === "addresses" || t === "security") {
        setTab(t);
      }
    });

    fetch("/api/auth/customer/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setSmsConfigured(Boolean(d.smsConfigured));
        if (d.customer) {
          setCustomer(d.customer);
          setCsrfToken(String(d.csrfToken ?? ""));
          setProfName(d.customer.fullName);
          setProfEmail(d.customer.email);
        }
      })
      .finally(() => setLoadingSession(false));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  function handleAuthenticated(nextCustomer: AuthenticatedCustomer, nextCsrf: string) {
    setCustomer(nextCustomer);
    setCsrfToken(nextCsrf);
    setProfName(nextCustomer.fullName);
    setProfEmail(nextCustomer.email);
    setActionError("");
    toast("شماره موبایل تأیید و وارد حساب شدید");
  }

  async function handleLogout() {
    await fetch("/api/auth/customer/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    setCustomer(null);
    setCsrfToken("");
    toast("از حساب کاربری خارج شدید", "info");
  }

  async function handleLogoutAll() {
    const res = await fetch("/api/account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ mode: "logout_all" }),
    });
    if (res.ok) {
      setCustomer(null);
      setCsrfToken("");
      toast("نشست شما در تمام دستگاه‌ها لغو شد", "info");
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!customer) return;
    setActionError("");
    const res = await fetch("/api/account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        mode: "update_profile",
        fullName: profName,
        email: profEmail,
      }),
    });
    const d = await res.json();
    if (res.status === 401) {
      setCustomer(null);
      setCsrfToken("");
      return;
    }
    if (!res.ok) {
      setActionError(d.error || "ذخیره پروفایل انجام نشد");
      return;
    }
    if (d.customer) {
      setCustomer(d.customer);
      toast("پروفایل ذخیره شد");
    }
  }

  async function addAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!customer) return;
    setActionError("");
    const next: CustomerAddress[] = [
      ...customer.addresses,
      {
        id: `addr-${Date.now()}`,
        label: newAddrLabel || "نشانی جدید",
        province: newAddrProvince,
        city: newAddrCity,
        address: newAddrText,
        postalCode: newAddrPostal,
        isDefault: customer.addresses.length === 0,
      },
    ];
    const res = await fetch("/api/account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        mode: "update_addresses",
        addresses: next,
      }),
    });
    const d = await res.json();
    if (res.status === 401) {
      setCustomer(null);
      setCsrfToken("");
      return;
    }
    if (!res.ok) {
      setActionError(d.error || "ثبت نشانی انجام نشد");
      return;
    }
    if (d.customer) {
      setCustomer(d.customer);
      setNewAddrLabel("");
      setNewAddrCity("");
      setNewAddrText("");
      setNewAddrPostal("");
      toast("نشانی اضافه شد");
    }
  }

  async function removeAddress(id: string) {
    if (!customer) return;
    setActionError("");
    const next = customer.addresses.filter((a) => a.id !== id);
    const res = await fetch("/api/account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        mode: "update_addresses",
        addresses: next,
      }),
    });
    const d = await res.json();
    if (res.status === 401) {
      setCustomer(null);
      setCsrfToken("");
      return;
    }
    if (res.ok && d.customer) {
      setCustomer(d.customer);
      toast("نشانی حذف شد", "info");
    }
  }

  const wishlistParts = allParts.filter((p) => wishlistIds.includes(p.id));

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-[#13294b]">
        <Navbar announcementText={settings.announcementText} />

        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          {!customer && !loadingSession && tab !== "wishlist" ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 lg:col-start-4">
                <CustomerOtpAuthCard
                  smsConfigured={smsConfigured}
                  heading="حساب کاربری با تأیید موبایل"
                  subtitle="برای دسترسی به پروفایل، نشانی‌ها، سوابق سفارش و تکمیل خرید، شماره موبایل خود را با کد یک‌بارمصرف پیامکی تأیید کنید."
                  onAuthenticated={handleAuthenticated}
                />

                {wishlistParts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("wishlist")}
                    className="btn-outline mt-4 w-full cursor-pointer rounded-xl py-2.5 text-xs font-bold text-[#1769f5]"
                  >
                    مشاهده علاقه‌مندی‌های ذخیره‌شده ({toPersianDigits(wishlistParts.length)})
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Sidebar Nav */}
              <aside className="lg:col-span-3">
                <div className="liquid-glass-strong rounded-3xl p-4">
                  {customer && (
                    <div className="mb-4 border-b border-[#1769f5]/12 px-2 pb-3">
                      <div className="text-sm font-extrabold text-[#13294b]">
                        {customer.fullName}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#5b7294]" dir="ltr">
                          {customer.phone}
                        </span>
                        {customer.phoneVerified && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            تأییدشده
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <nav className="flex flex-col gap-1 text-xs font-bold">
                    {[
                      { id: "profile" as const, label: "اطلاعات پروفایل", icon: <User className="h-4 w-4" /> },
                      { id: "orders" as const, label: "سوابق سفارش‌ها", icon: <Package className="h-4 w-4" /> },
                      {
                        id: "wishlist" as const,
                        label: `علاقه‌مندی‌ها (${toPersianDigits(wishlistParts.length)})`,
                        icon: <Heart className="h-4 w-4" />,
                      },
                      { id: "addresses" as const, label: "نشانی‌های من", icon: <MapPin className="h-4 w-4" /> },
                      { id: "security" as const, label: "امنیت حساب", icon: <ShieldCheck className="h-4 w-4" /> },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-start transition-colors ${
                          tab === item.id
                            ? "bg-[#1769f5] text-white shadow-sm"
                            : "text-[#3b5275] hover:bg-[#eaf4ff] hover:text-[#1769f5]"
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    ))}
                    {customer && (
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-2 flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-start text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>خروج</span>
                      </button>
                    )}
                  </nav>
                </div>
              </aside>

              {/* Main Content */}
              <div className="space-y-4 lg:col-span-9">
                {actionError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                  >
                    {actionError}
                  </div>
                )}

                {tab === "wishlist" && (
                  <div className="liquid-glass-strong rounded-3xl p-6">
                    <h2 className="mb-5 text-lg font-extrabold text-[#13294b]">
                      فهرست علاقه‌مندی‌ها
                    </h2>
                    {wishlistParts.length > 0 ? (
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {wishlistParts.map((p) => (
                          <PartCard key={p.id} part={p} />
                        ))}
                      </div>
                    ) : (
                      <div className="py-12 text-center text-xs text-[#5b7294]">
                        هنوز محصولی به علاقه‌مندی‌ها اضافه نکرده‌اید.
                        <div className="mt-4">
                          <Link
                            href="/products"
                            className="btn-primary rounded-xl px-5 py-2.5 text-xs font-bold"
                          >
                            مشاهده محصولات
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {tab === "profile" && customer && (
                  <form
                    onSubmit={saveProfile}
                    className="liquid-glass-strong space-y-4 rounded-3xl p-6"
                  >
                    <h2 className="text-lg font-extrabold text-[#13294b]">
                      اطلاعات پروفایل
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                          نام و نام خانوادگی
                        </label>
                        <input
                          required
                          minLength={2}
                          maxLength={80}
                          value={profName}
                          onChange={(e) => setProfName(e.target.value)}
                          className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                          ایمیل
                        </label>
                        <input
                          dir="ltr"
                          type="email"
                          value={profEmail}
                          onChange={(e) => setProfEmail(e.target.value)}
                          className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <span className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                          شماره موبایل تأییدشده
                        </span>
                        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
                          <span dir="ltr" className="font-mono font-bold text-[#13294b]">
                            {customer.phone}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>تأییدشده با پیامک</span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="btn-primary cursor-pointer rounded-xl px-6 py-2.5 text-xs font-bold"
                    >
                      ذخیره تغییرات
                    </button>
                  </form>
                )}

                {tab === "orders" && customer && (
                  <div className="liquid-glass-strong space-y-4 rounded-3xl p-6">
                    <h2 className="text-lg font-extrabold text-[#13294b]">
                      سوابق سفارش‌ها
                    </h2>
                    {customer.orders.length === 0 ? (
                      <p className="py-8 text-center text-xs text-[#5b7294]">
                        هنوز سفارشی برای حساب شما ثبت نشده است.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {customer.orders.map((o) => {
                          const open = expandedOrderId === o.id;
                          return (
                            <div
                              key={o.id}
                              className="overflow-hidden rounded-2xl border border-[#1769f5]/15 bg-white"
                            >
                              <button
                                type="button"
                                onClick={() => setExpandedOrderId(open ? null : o.id)}
                                className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-start text-xs hover:bg-[#f5f9ff]"
                              >
                                <span
                                  className="font-mono font-extrabold text-[#1769f5]"
                                  dir="ltr"
                                >
                                  {o.trackingCode}
                                </span>
                                <span className="rounded-lg bg-[#eaf4ff] px-2.5 py-1 font-bold text-[#13294b]">
                                  {ORDER_STATUS_LABELS[o.status] ?? o.status}
                                </span>
                                <span className="text-[#5b7294]">
                                  {formatDateFa(o.createdAt)}
                                </span>
                                <span className="tabular-nums font-extrabold text-[#13294b]">
                                  {formatToman(o.totalToman)}
                                </span>
                              </button>
                              {open && (
                                <div className="space-y-2 border-t border-[#1769f5]/10 bg-[#f5f9ff]/60 p-4 text-xs">
                                  <div className="text-[#3b5275]">
                                    روش پرداخت:{" "}
                                    <strong>{PAYMENT_METHOD_LABELS[o.paymentMethod]}</strong> ·
                                    شهر: <strong>{o.city}</strong>
                                  </div>
                                  <ul className="space-y-1">
                                    {o.items.map((it) => (
                                      <li key={it.id} className="flex justify-between">
                                        <span>
                                          {it.partName} × {toPersianDigits(it.quantity)}
                                        </span>
                                        <span className="tabular-nums font-bold">
                                          {formatToman(it.lineTotalToman)}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tab === "addresses" && customer && (
                  <div className="liquid-glass-strong space-y-5 rounded-3xl p-6">
                    <h2 className="text-lg font-extrabold text-[#13294b]">
                      نشانی‌های من
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {customer.addresses.map((addr) => (
                        <div
                          key={addr.id}
                          className="rounded-2xl border border-[#1769f5]/14 bg-white p-4 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-[#13294b]">
                              {addr.label}
                            </span>
                            <button
                              type="button"
                              aria-label={`حذف نشانی ${addr.label}`}
                              onClick={() => removeAddress(addr.id)}
                              className="cursor-pointer rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="mt-1.5 text-[#3b5275]">
                            {addr.province}، {addr.city} — {addr.address}
                          </p>
                          {addr.postalCode && (
                            <p
                              className="mt-1 font-mono text-[11px] text-[#5b7294]"
                              dir="ltr"
                            >
                              کد پستی: {addr.postalCode}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={addAddress}
                      className="space-y-3 border-t border-[#1769f5]/12 pt-4"
                    >
                      <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#13294b]">
                        <Plus className="h-4 w-4 text-[#1769f5]" />
                        <span>افزودن نشانی جدید</span>
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          required
                          placeholder="عنوان (مثلاً خانه یا گاراژ)"
                          value={newAddrLabel}
                          onChange={(e) => setNewAddrLabel(e.target.value)}
                          className="surface-input rounded-xl px-3 py-2 text-xs"
                        />
                        <select
                          value={newAddrProvince}
                          onChange={(e) => setNewAddrProvince(e.target.value)}
                          className="surface-input rounded-xl px-3 py-2 text-xs"
                        >
                          {IRAN_PROVINCES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <input
                          required
                          placeholder="شهر"
                          value={newAddrCity}
                          onChange={(e) => setNewAddrCity(e.target.value)}
                          className="surface-input rounded-xl px-3 py-2 text-xs"
                        />
                        <input
                          dir="ltr"
                          maxLength={10}
                          placeholder="کد پستی ۱۰ رقمی (اختیاری)"
                          value={newAddrPostal}
                          onChange={(e) => setNewAddrPostal(e.target.value)}
                          className="surface-input rounded-xl px-3 py-2 text-xs"
                        />
                        <input
                          required
                          minLength={5}
                          placeholder="آدرس کامل"
                          value={newAddrText}
                          onChange={(e) => setNewAddrText(e.target.value)}
                          className="surface-input rounded-xl px-3 py-2 text-xs sm:col-span-2"
                        />
                      </div>
                      <button
                        type="submit"
                        className="btn-primary cursor-pointer rounded-xl px-5 py-2.5 text-xs font-bold"
                      >
                        ثبت نشانی
                      </button>
                    </form>
                  </div>
                )}

                {tab === "security" && customer && (
                  <div className="liquid-glass-strong max-w-xl space-y-4 rounded-3xl p-6">
                    <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#13294b]">
                      <ShieldCheck className="h-5 w-5 text-[#1769f5]" />
                      <span>امنیت حساب کاربری</span>
                    </h2>
                    <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
                      <p className="font-bold">
                        احراز هویت بدون رمز عبور با کد یک‌بارمصرف پیامکی (OTP)
                      </p>
                      <p className="leading-6">
                        نشست کاربری شما با کوکی <code dir="ltr">HttpOnly</code>،{" "}
                        <code dir="ltr">SameSite=Strict</code> و توکن ضد جعل{" "}
                        <code dir="ltr">CSRF</code> در سمت سرور محافظت می‌شود.
                      </p>
                      {customer.phoneVerifiedAt && (
                        <p className="text-[11px] text-emerald-800">
                          آخرین تأیید شماره: {formatDateFa(customer.phoneVerifiedAt)}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={handleLogoutAll}
                        className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white"
                      >
                        خروج از تمام دستگاه‌ها
                      </button>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="btn-outline cursor-pointer rounded-xl px-5 py-2.5 text-xs font-bold"
                      >
                        خروج از این مرورگر
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>

        <Footer
          contactPhone={settings.contactPhone}
          contactAddress={settings.contactAddress}
          contactHours={settings.contactHours}
        />
        <CartDrawer />
      </div>
    </MotionConfig>
  );
}
