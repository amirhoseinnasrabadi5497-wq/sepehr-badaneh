"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  Menu,
  Search,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";
import { formatToman, toPersianDigits } from "@/lib/format";
import type { Part } from "@/lib/types";

export function BrandCrest({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sb-crystal-bg" x1="4" y1="2" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id="sb-glass-sheen" x1="8" y1="4" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#sb-crystal-bg)" />
      <rect
        x="2.75"
        y="2.75"
        width="38.5"
        height="38.5"
        rx="11.25"
        stroke="#FFFFFF"
        strokeOpacity="0.38"
        strokeWidth="1.5"
      />
      <path
        d="M4 12C4 7.58172 7.58172 4 12 4H32C34 4 36 4.8 37.5 6C24 8 14 14 6 24V12Z"
        fill="url(#sb-glass-sheen)"
      />
      <path
        d="M9 28.5C11.8 21.5 17.5 16.5 26.8 14.2L35 12.6L32.6 18.8C25.2 19.6 19.6 22.8 16.5 28.5H9Z"
        fill="#FFFFFF"
      />
      <path
        d="M21 28.5L23.8 23.6H34.5L31.7 28.5H21Z"
        fill="#E0F2FE"
        fillOpacity="0.92"
      />
      <path
        d="M11 32.2H31.8"
        stroke="#E0F2FE"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.95"
      />
    </svg>
  );
}

interface NavbarProps {
  compact?: boolean;
  announcementText?: string;
}

const NAV_LINKS = [
  { href: "/", label: "صفحه اصلی", match: (p: string) => p === "/" },
  { href: "/products", label: "قطعات بدنه", match: (p: string) => p.startsWith("/products") },
  { href: "/#cars", label: "برندهای خودرو", match: (p: string) => p.startsWith("/cars") },
  { href: "/#anatomy", label: "آناتومی تعاملی", match: () => false },
  { href: "/account?tab=orders", label: "پیگیری سفارش", match: () => false },
  { href: "/contact", label: "پشتیبانی و مشاوره", match: (p: string) => p === "/contact" },
];

export function Navbar({ compact = false }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { totalCount, setOpen } = useCart();
  const { count: wishlistCount } = useWishlist();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Part[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/parts?q=${encodeURIComponent(trimmed)}&limit=5`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResults(Array.isArray(data.parts) ? data.parts : []);
        }
      } catch {
        // aborted or transient failure
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchFocused(false);
    setMobileOpen(false);
    if (!trimmed) {
      router.push("/products");
      return;
    }
    router.push(`/products?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-[1380px] px-3 sm:top-4 sm:px-5">
      <nav
        aria-label="منوی اصلی"
        className="glass-pill-nav flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2 sm:gap-3 sm:px-4"
      >
        {/* Right: Logo & Wordmark */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="btn-outline inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl lg:hidden"
            aria-label="باز کردن منو"
          >
            <Menu className="h-4 w-4 text-[#0F172A]" />
          </button>
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-90"
          >
            <BrandCrest className="h-9 w-9 shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-[15px] font-extrabold tracking-tight text-[#0F172A]">
                سپهر بدنه
              </span>
              <span
                className="text-[9px] font-bold tracking-[0.14em] text-[#2563EB]"
                dir="ltr"
              >
                SEPEHR BADANEH
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Navigation links */}
        {!compact && (
          <div className="hidden items-center gap-0.5 lg:flex">
            {NAV_LINKS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative whitespace-nowrap rounded-xl px-2.5 py-2 text-[12.5px] font-bold transition-colors xl:px-3 ${
                    active
                      ? "bg-[#EFF6FF] text-[#2563EB]"
                      : "text-[#475569] hover:bg-[#EDF4FB] hover:text-[#0F172A]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-1 h-[2px] rounded-full bg-gradient-to-l from-[#0EA5E9] to-[#2563EB]"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        )}

        {/* Left: Search, Cart, Login Pill */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div ref={searchWrapRef} className="relative hidden w-48 md:block xl:w-56">
            <form onSubmit={submitSearch}>
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={query}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim().length < 2) setResults([]);
                }}
                placeholder="جستجوی قطعه یا کد فنی..."
                className="w-full rounded-xl border border-[#CBD5E1]/55 bg-[#F8FBFF]/80 py-2 pe-3 ps-8 text-[11.5px] text-[#0F172A] placeholder:text-[#64748B] transition-all focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </form>

            <AnimatePresence>
              {searchFocused && query.trim().length >= 2 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="liquid-glass-strong absolute inset-x-0 top-full z-50 mt-2.5 min-w-[260px] overflow-hidden rounded-2xl p-1.5"
                >
                  {results.length > 0 ? (
                    <div className="divide-y divide-[#94A3B8]/15">
                      {results.map((item) => (
                        <Link
                          key={item.id}
                          href={`/products/${item.id}`}
                          onClick={() => setSearchFocused(false)}
                          className="flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-[#EDF4FB]"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.nameFa}
                            className="part-cutout h-10 w-10 shrink-0 rounded-lg bg-[#F8FBFF] object-contain p-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#0F172A]">
                              {item.nameFa}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {item.carNameFa} ·{" "}
                              <span className="tabular-nums font-bold text-[#2563EB]">
                                {formatToman(item.finalPriceToman)}
                              </span>
                            </p>
                          </div>
                        </Link>
                      ))}
                      <button
                        type="button"
                        onClick={submitSearch}
                        className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold text-[#2563EB] hover:bg-[#EDF4FB]"
                      >
                        <span>مشاهده همه نتایج</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="px-3 py-4 text-center text-xs text-[#64748B]">
                      نتیجه‌ای یافت نشد.
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="btn-outline relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl"
            aria-label="باز کردن سبد خرید"
          >
            <ShoppingCart className="h-4 w-4 text-[#0F172A]" />
            <span className="tabular-nums absolute -end-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white shadow-[0_2px_8px_rgba(37,99,235,0.4)]">
              {toPersianDigits(totalCount)}
            </span>
          </button>

          <Link
            href="/account"
            className="btn-primary inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold sm:px-4"
          >
            <User className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">ورود / ثبت‌نام</span>
            <span className="sm:hidden">ورود</span>
          </Link>
        </div>
      </nav>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-50 bg-[#0F172A]/35 backdrop-blur-sm lg:hidden"
          >
            <motion.aside
              initial={{ x: 300 }}
              animate={{ x: 0 }}
              exit={{ x: 300 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-80 max-w-[86vw] flex-col border-e border-white/80 bg-[#F8FBFF]/95 p-5 shadow-2xl backdrop-blur-xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BrandCrest className="h-9 w-9" />
                  <div>
                    <div className="text-sm font-extrabold text-[#0F172A]">سپهر بدنه</div>
                    <div
                      className="text-[9.5px] font-bold tracking-[0.12em] text-[#2563EB]"
                      dir="ltr"
                    >
                      SEPEHR BADANEH
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="btn-outline flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl"
                  aria-label="بستن منو"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={submitSearch} className="relative mb-5">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    if (val.trim().length < 2) setResults([]);
                  }}
                  placeholder="جستجوی قطعه یا کد فنی..."
                  className="surface-input w-full rounded-xl py-2.5 pe-3 ps-9 text-xs"
                />
              </form>

              <div className="flex flex-col gap-1 text-sm font-bold text-[#0F172A]">
                {[
                  { href: "/", label: "صفحه اصلی" },
                  { href: "/products", label: "قطعات بدنه" },
                  { href: "/#cars", label: "برندهای خودرو" },
                  { href: "/#anatomy", label: "آناتومی تعاملی" },
                  { href: "/account?tab=orders", label: "پیگیری سفارش" },
                  { href: "/contact", label: "پشتیبانی و مشاوره" },
                  { href: "/checkout", label: "سبد خرید و تسویه‌حساب" },
                  {
                    href: "/account?tab=wishlist",
                    label: `علاقه‌مندی‌ها (${toPersianDigits(wishlistCount)})`,
                  },
                  { href: "/admin", label: "پنل مدیریت فروشنده" },
                ].map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 transition-colors hover:bg-[#EDF4FB] hover:text-[#2563EB]"
                  >
                    <span>{link.label}</span>
                    <ChevronLeft className="h-4 w-4 text-[#64748B]" />
                  </Link>
                ))}
              </div>

              <div className="mt-auto rounded-2xl border border-[#0EA5E9]/20 bg-[#EDF4FB]/80 p-3.5 text-[11px] leading-6 text-[#475569]">
                نسخه پیش‌نمایش کاتالوگ سپهر بدنه؛ قیمت‌ها، موجودی‌ها و سفارش‌ها صرفاً آزمایشی هستند.
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
