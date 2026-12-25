"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CarFront,
  ChevronLeft,
  Flame,
  Heart,
  LayoutGrid,
  Menu,
  Search,
  Settings,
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
          <stop offset="0%" stopColor="#268BFF" />
          <stop offset="100%" stopColor="#0E4AC2" />
        </linearGradient>
        <linearGradient id="sb-glass-sheen" x1="8" y1="4" x2="28" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Sculpted aerodynamic shield housing */}
      <rect x="2" y="2" width="40" height="40" rx="12" fill="url(#sb-crystal-bg)" />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="11.25" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="1.5" />
      <path d="M4 12C4 7.58172 7.58172 4 12 4H32C34 4 36 4.8 37.5 6C24 8 14 14 6 24V12Z" fill="url(#sb-glass-sheen)" />
      {/* Abstract sculpted fender/hood contour + crystalline headlight bevel */}
      <path
        d="M9 28.5C11.8 21.5 17.5 16.5 26.8 14.2L35 12.6L32.6 18.8C25.2 19.6 19.6 22.8 16.5 28.5H9Z"
        fill="#FFFFFF"
      />
      <path
        d="M21 28.5L23.8 23.6H34.5L31.7 28.5H21Z"
        fill="#EAF4FF"
        fillOpacity="0.9"
      />
      <path
        d="M11 32.2H31.8"
        stroke="#EAF4FF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.92"
      />
    </svg>
  );
}

interface NavbarProps {
  compact?: boolean;
  announcementText?: string;
}

export function Navbar({ compact = false, announcementText }: NavbarProps) {
  const router = useRouter();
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
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip">
      {/* Compact crystal navy notice strip */}
      <div className="w-full bg-[#13294b] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 py-1 text-[11px] font-medium sm:px-6">
          <span className="truncate text-[#eaf4ff]">
            {announcementText ||
              "نسخه نمایشی کاتالوگ قطعات بدنه خودرو · قیمت‌ها و موجودی‌ها صرفاً آزمایشی هستند"}
          </span>
        </div>
      </div>

      {/* Main sticky Liquid Glass Header */}
      <div className="border-b border-[#1769f5]/15 bg-white/80 backdrop-blur-xl shadow-[0_8px_24px_-20px_rgba(19,41,75,0.28)]">
        <nav
          className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6"
          aria-label="منوی اصلی"
        >
          {/* Brand Logo */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="btn-outline inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl lg:hidden"
              aria-label="باز کردن منو"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-90"
            >
              <BrandCrest className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
              <div className="flex flex-col leading-tight">
                <span className="text-[15px] font-extrabold tracking-tight text-[#13294b] sm:text-base">
                  سپهر بدنه
                </span>
                <span
                  className="text-[9.5px] font-bold tracking-[0.14em] text-[#1769f5]"
                  dir="ltr"
                >
                  SEPEHR BADANEH
                </span>
              </div>
            </Link>
          </div>

          {/* Primary navigation (Desktop) */}
          {!compact && (
            <div className="hidden items-center gap-0.5 lg:flex">
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[#13294b] transition-colors hover:bg-[#eaf4ff] hover:text-[#1769f5]"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-[#1769f5]" />
                <span>محصولات</span>
              </Link>
              <Link
                href="/#cars"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[#3b5275] transition-colors hover:bg-[#eaf4ff] hover:text-[#1769f5]"
              >
                <CarFront className="h-3.5 w-3.5 text-[#1769f5]" />
                <span>خودروها</span>
              </Link>
              <Link
                href="/#categories"
                className="rounded-xl px-3 py-2 text-xs font-bold text-[#3b5275] transition-colors hover:bg-[#eaf4ff] hover:text-[#1769f5]"
              >
                دسته‌بندی‌ها
              </Link>
              <Link
                href="/#bestsellers"
                className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-[#3b5275] transition-colors hover:bg-[#eaf4ff] hover:text-[#1769f5]"
              >
                <Flame className="h-3.5 w-3.5 text-[#1769f5]" />
                <span>پرفروش‌ترین</span>
              </Link>
            </div>
          )}

          {/* Instant Search Bar (Desktop/Tablet) */}
          <div ref={searchWrapRef} className="relative hidden max-w-xs flex-1 md:block lg:max-w-sm">
            <form onSubmit={submitSearch}>
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5b7294]" />
              <input
                type="text"
                value={query}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim().length < 2) setResults([]);
                }}
                placeholder="جستجوی قطعه، خودرو یا کد فنی..."
                className="surface-input w-full rounded-xl py-2 pe-3 ps-9 text-xs"
              />
            </form>

            <AnimatePresence>
              {searchFocused && query.trim().length >= 2 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="liquid-glass-strong absolute inset-x-0 top-full mt-2 overflow-hidden rounded-2xl p-1.5 z-50"
                >
                  {results.length > 0 ? (
                    <div className="divide-y divide-[#1769f5]/10">
                      {results.map((item) => (
                        <Link
                          key={item.id}
                          href={`/products/${item.id}`}
                          onClick={() => setSearchFocused(false)}
                          className="flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-[#eaf4ff]"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.nameFa}
                            className="h-10 w-10 shrink-0 rounded-lg border border-blue-100 bg-white object-contain p-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#13294b]">
                              {item.nameFa}
                            </p>
                            <p className="text-[11px] text-[#5b7294]">
                              {item.carNameFa} ·{" "}
                              <span className="tabular-nums font-semibold text-[#1769f5]">
                                {formatToman(item.finalPriceToman)}
                              </span>
                            </p>
                          </div>
                        </Link>
                      ))}
                      <button
                        type="button"
                        onClick={submitSearch}
                        className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold text-[#1769f5] hover:bg-[#eaf4ff]"
                      >
                        <span>مشاهده همه نتایج</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="px-3 py-4 text-center text-xs text-[#5b7294]">
                      نتیجه‌ای یافت نشد.
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action Buttons */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/account?tab=wishlist"
              className="btn-outline relative hidden h-9 w-9 items-center justify-center rounded-xl sm:inline-flex"
              aria-label="علاقه‌مندی‌ها"
              title="علاقه‌مندی‌ها"
            >
              <Heart className="h-4 w-4 text-[#1769f5]" />
              {wishlistCount > 0 && (
                <span className="tabular-nums absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1769f5] px-1 text-[10px] font-bold text-white">
                  {toPersianDigits(wishlistCount)}
                </span>
              )}
            </Link>

            <Link
              href="/account"
              className="btn-outline hidden h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold sm:inline-flex"
              aria-label="حساب کاربری"
            >
              <User className="h-4 w-4 text-[#1769f5]" />
              <span className="hidden xl:inline">حساب کاربری</span>
            </Link>

            <Link
              href="/admin"
              className="btn-outline hidden h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold xl:inline-flex"
              aria-label="پنل فروشنده"
            >
              <Settings className="h-4 w-4 text-[#1769f5]" />
              <span>پنل فروشنده</span>
            </Link>

            <button
              type="button"
              onClick={() => setOpen(true)}
              className="btn-primary inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold sm:px-3.5"
              aria-label="باز کردن سبد خرید"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">سبد خرید</span>
              <span className="tabular-nums inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/24 px-1.5 text-[11px] font-bold text-white">
                {toPersianDigits(totalCount)}
              </span>
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-50 bg-[#13294b]/40 backdrop-blur-sm lg:hidden"
          >
            <motion.aside
              initial={{ x: 300 }}
              animate={{ x: 0 }}
              exit={{ x: 300 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-80 max-w-[86vw] flex-col border-e border-[#1769f5]/15 bg-white/95 backdrop-blur-xl p-5 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BrandCrest className="h-9 w-9" />
                  <div>
                    <div className="text-sm font-extrabold text-[#13294b]">سپهر بدنه</div>
                    <div className="text-[9.5px] font-bold tracking-[0.12em] text-[#1769f5]" dir="ltr">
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
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5b7294]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim().length < 2) setResults([]);
                }}
                  placeholder="جستجوی قطعه یا خودرو..."
                  className="surface-input w-full rounded-xl py-2.5 pe-3 ps-9 text-xs"
                />
              </form>

              <div className="flex flex-col gap-1 text-sm font-bold text-[#13294b]">
                {[
                  { href: "/", label: "صفحه اصلی" },
                  { href: "/products", label: "کاتالوگ کامل محصولات" },
                  { href: "/#cars", label: "دسته‌بندی خودروها" },
                  { href: "/#categories", label: "دسته‌بندی قطعات" },
                  { href: "/#bestsellers", label: "پرفروش‌ترین‌ها" },
                  { href: "/checkout", label: "سبد خرید و تسویه‌حساب" },
                  { href: "/account", label: "حساب کاربری (نمایشی)" },
                  { href: "/account?tab=wishlist", label: `علاقه‌مندی‌ها (${toPersianDigits(wishlistCount)})` },
                  { href: "/admin", label: "پنل مدیریت فروشنده" },
                ].map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 transition-colors hover:bg-[#eaf4ff] hover:text-[#1769f5]"
                  >
                    <span>{link.label}</span>
                    <ChevronLeft className="h-4 w-4 text-[#5b7294]" />
                  </Link>
                ))}
              </div>

              <div className="mt-auto rounded-2xl border border-[#1769f5]/15 bg-[#eaf4ff]/70 p-3.5 text-[11px] leading-6 text-[#3b5275]">
                تمامی قیمت‌ها، سفارش‌ها و حساب‌های کاربری در این محیط نمونه آزمایشی هستند.
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
