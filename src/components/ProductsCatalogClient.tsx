"use client";

import { useMemo, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Filter, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { PartCard } from "./PartCard";
import { CartDrawer } from "./CartDrawer";
import {
  CATEGORY_LABELS,
  SIDE_OPTIONS,
  STOREFRONT_CATEGORY_CARDS,
  formatNumberFa,
  formatToman,
} from "@/lib/format";
import type { Car, Part, PartCategory, StoreSettings } from "@/lib/types";

interface ProductsCatalogClientProps {
  cars: Car[];
  parts: Part[];
  settings: StoreSettings;
  initialFilters: {
    q: string;
    manufacturer: string;
    car: string;
    category: string;
    side: string;
    availability: string;
    discounted: boolean;
    sort: string;
  };
}

const PAGE_SIZE = 12;

export function ProductsCatalogClient({
  cars,
  parts,
  settings,
  initialFilters,
}: ProductsCatalogClientProps) {
  const [query, setQuery] = useState(initialFilters.q);
  const [manufacturer, setManufacturer] = useState(initialFilters.manufacturer);
  const [selectedCar, setSelectedCar] = useState(initialFilters.car);
  const [selectedCategory, setSelectedCategory] = useState(initialFilters.category);
  const [selectedSide, setSelectedSide] = useState(initialFilters.side);
  const [availability, setAvailability] = useState(initialFilters.availability);
  const [onlyDiscount, setOnlyDiscount] = useState(initialFilters.discounted);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState(initialFilters.sort);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const filteredCarsForSelect = useMemo(() => {
    if (manufacturer === "all") return cars;
    return cars.filter((c) => c.manufacturer === manufacturer);
  }, [cars, manufacturer]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice.replace(/[^\d]/g, "")) : NaN;
    const maxP = maxPrice ? Number(maxPrice.replace(/[^\d]/g, "")) : NaN;

    const list = parts.filter((p) => {
      if (manufacturer !== "all" && p.carManufacturer !== manufacturer) return false;
      if (
        selectedCar !== "all" &&
        p.carSlug !== selectedCar &&
        !p.compatibleCarSlugs.includes(selectedCar)
      ) {
        return false;
      }
      if (selectedCategory !== "all") {
        if (selectedCategory === "accessories_group") {
          if (!["trunk", "foglamp", "accessories"].includes(p.category)) return false;
        } else if (p.category !== selectedCategory) {
          return false;
        }
      }
      if (selectedSide !== "all" && !p.side.includes(selectedSide)) return false;
      if (availability === "available" && (!p.isAvailable || p.stockCount <= 0)) return false;
      if (availability === "unavailable" && p.isAvailable && p.stockCount > 0) return false;
      if (onlyDiscount && p.discountAmountToman <= 0 && p.discountPercent <= 0) return false;
      if (Number.isFinite(minP) && p.finalPriceToman < minP) return false;
      if (Number.isFinite(maxP) && maxP > 0 && p.finalPriceToman > maxP) return false;
      if (q) {
        const hay = `${p.nameFa} ${p.sku} ${p.carNameFa ?? ""} ${p.compatibleCarNames.join(" ")} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const out = [...list];
    if (sort === "discount") {
      out.sort((a, b) => b.discountPercent - a.discountPercent || b.soldCount - a.soldCount);
    } else if (sort === "price_asc") {
      out.sort((a, b) => a.finalPriceToman - b.finalPriceToman);
    } else if (sort === "price_desc") {
      out.sort((a, b) => b.finalPriceToman - a.finalPriceToman);
    } else if (sort === "newest") {
      out.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
    } else {
      out.sort((a, b) => b.soldCount - a.soldCount);
    }
    return out;
  }, [
    parts,
    query,
    manufacturer,
    selectedCar,
    selectedCategory,
    selectedSide,
    availability,
    onlyDiscount,
    minPrice,
    maxPrice,
    sort,
  ]);

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; clear: () => void }[] = [];
    if (query.trim()) chips.push({ key: "q", label: `جستجو: ${query.trim()}`, clear: () => setQuery("") });
    if (manufacturer !== "all")
      chips.push({ key: "m", label: `برند: ${manufacturer}`, clear: () => setManufacturer("all") });
    if (selectedCar !== "all") {
      const c = cars.find((x) => x.slug === selectedCar);
      chips.push({
        key: "car",
        label: `خودرو: ${c?.nameFa ?? selectedCar}`,
        clear: () => setSelectedCar("all"),
      });
    }
    if (selectedCategory !== "all") {
      const label =
        selectedCategory === "accessories_group"
          ? "متعلقات بدنه"
          : CATEGORY_LABELS[selectedCategory as PartCategory] ?? selectedCategory;
      chips.push({
        key: "cat",
        label: `دسته: ${label}`,
        clear: () => setSelectedCategory("all"),
      });
    }
    if (selectedSide !== "all")
      chips.push({ key: "side", label: `سمت: ${selectedSide}`, clear: () => setSelectedSide("all") });
    if (availability !== "all")
      chips.push({
        key: "avail",
        label: availability === "available" ? "فقط موجود" : "فقط ناموجود",
        clear: () => setAvailability("all"),
      });
    if (onlyDiscount)
      chips.push({ key: "disc", label: "فقط تخفیف‌دار", clear: () => setOnlyDiscount(false) });
    if (minPrice)
      chips.push({
        key: "min",
        label: `از ${formatToman(Number(minPrice.replace(/[^\d]/g, "")) || 0)}`,
        clear: () => setMinPrice(""),
      });
    if (maxPrice)
      chips.push({
        key: "max",
        label: `تا ${formatToman(Number(maxPrice.replace(/[^\d]/g, "")) || 0)}`,
        clear: () => setMaxPrice(""),
      });
    return chips;
  }, [
    query,
    manufacturer,
    selectedCar,
    cars,
    selectedCategory,
    selectedSide,
    availability,
    onlyDiscount,
    minPrice,
    maxPrice,
  ]);

  function clearAll() {
    setQuery("");
    setManufacturer("all");
    setSelectedCar("all");
    setSelectedCategory("all");
    setSelectedSide("all");
    setAvailability("all");
    setOnlyDiscount(false);
    setMinPrice("");
    setMaxPrice("");
    setSort("bestseller");
    setVisibleCount(PAGE_SIZE);
  }

  const pageItems = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  const filterPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#13294b]">
          <SlidersHorizontal className="h-4 w-4 text-[#1769f5]" />
          <span>فیلترهای تخصصی</span>
        </div>
        {activeChips.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#1769f5] hover:underline"
          >
            <RotateCcw className="h-3 w-3" />
            <span>پاک‌کردن همه</span>
          </button>
        )}
      </div>

      {/* Manufacturer */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">برند خودرو</label>
        <select
          value={manufacturer}
          onChange={(e) => {
            setManufacturer(e.target.value);
            setSelectedCar("all");
            setVisibleCount(PAGE_SIZE);
          }}
          className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
        >
          <option value="all">همه برندها</option>
          <option value="ایران‌خودرو">ایران‌خودرو</option>
          <option value="سایپا">سایپا</option>
        </select>
      </div>

      {/* Vehicle model */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">مدل خودرو</label>
        <select
          value={selectedCar}
          onChange={(e) => {
            setSelectedCar(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
        >
          <option value="all">همه خودروها</option>
          {filteredCarsForSelect.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.nameFa} ({formatNumberFa(c.partCount ?? 0)})
            </option>
          ))}
        </select>
      </div>

      {/* Category */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">دسته‌بندی قطعه</label>
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
        >
          <option value="all">همه دسته‌ها</option>
          {STOREFRONT_CATEGORY_CARDS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Side */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">سمت قطعه</label>
        <select
          value={selectedSide}
          onChange={(e) => {
            setSelectedSide(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
        >
          <option value="all">همه جهت‌ها</option>
          {SIDE_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Price Range */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">محدوده قیمت (تومان)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="از..."
            className="surface-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="تا..."
            className="surface-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
          />
        </div>
      </div>

      {/* Availability */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">وضعیت موجودی</label>
        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
          {[
            ["all", "همه"],
            ["available", "موجود"],
            ["unavailable", "ناموجود"],
          ].map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => setAvailability(val)}
              className={`cursor-pointer rounded-xl border py-2 transition-colors ${
                availability === val
                  ? "border-[#1769f5] bg-[#1769f5] text-white"
                  : "border-[#1769f5]/15 bg-white text-[#3b5275] hover:bg-[#eaf4ff]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Discount Toggle */}
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#1769f5]/15 bg-[#eaf4ff]/60 px-3.5 py-2.5 text-xs font-bold text-[#13294b]">
        <span>فقط محصولات تخفیف‌دار</span>
        <input
          type="checkbox"
          checked={onlyDiscount}
          onChange={(e) => setOnlyDiscount(e.target.checked)}
          className="h-4 w-4 accent-[#1769f5]"
        />
      </label>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-[#13294b]">
        <Navbar announcementText={settings.announcementText} />

        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          {/* Header Row */}
          <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-extrabold text-[#13294b] sm:text-3xl">
                کاتالوگ قطعات بدنه
              </h1>
              <p className="mt-1 text-xs text-[#5b7294] sm:text-sm">
                فقط قطعاتی که سازگاری آن‌ها با خودروی انتخابی ثبت شده نمایش داده می‌شوند.
              </p>
            </div>
            <span className="tabular-nums rounded-xl border border-[#1769f5]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#1769f5]">
              {formatNumberFa(filtered.length)} محصول از {formatNumberFa(parts.length)}
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Desktop Filter Sidebar */}
            <aside className="hidden lg:col-span-3 lg:block">
              <div className="liquid-glass-strong sticky top-28 rounded-3xl p-5">
                {filterPanel}
              </div>
            </aside>

            {/* Results Area */}
            <div className="lg:col-span-9">
              {/* Search + Sort Toolbar */}
              <div className="liquid-glass mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl p-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5b7294]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    placeholder="جستجوی نام قطعه، مدل یا کد فنی..."
                    className="surface-input w-full rounded-xl py-2.5 pe-3 ps-9 text-xs sm:text-sm"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="btn-outline inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold lg:hidden"
                >
                  <Filter className="h-4 w-4 text-[#1769f5]" />
                  <span>فیلترها</span>
                </button>

                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="مرتب‌سازی"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="bestseller">پرفروش‌ترین</option>
                  <option value="newest">جدیدترین</option>
                  <option value="discount">بیشترین تخفیف</option>
                  <option value="price_asc">ارزان‌ترین</option>
                  <option value="price_desc">گران‌ترین</option>
                </select>
              </div>

              {/* Active Filter Chips */}
              {activeChips.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  {activeChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={chip.clear}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#1769f5]/25 bg-[#eaf4ff] px-3 py-1 text-[11px] font-bold text-[#13294b] hover:bg-[#1769f5] hover:text-white"
                    >
                      <span>{chip.label}</span>
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearAll}
                    className="cursor-pointer px-2 text-[11px] font-bold text-[#1769f5] hover:underline"
                  >
                    حذف همه فیلترها
                  </button>
                </div>
              )}

              {/* Product Grid */}
              {pageItems.length > 0 ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {pageItems.map((part) => (
                      <PartCard key={part.id} part={part} />
                    ))}
                  </div>

                  {hasMore && (
                    <div className="mt-8 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                        className="btn-outline cursor-pointer rounded-2xl px-7 py-3 text-xs font-bold text-[#1769f5]"
                      >
                        نمایش محصولات بیشتر ({formatNumberFa(filtered.length - visibleCount)} باقی‌مانده)
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="liquid-glass rounded-3xl p-12 text-center">
                  <p className="text-sm font-extrabold text-[#13294b]">
                    محصولی با این فیلترها پیدا نشد.
                  </p>
                  <p className="mt-1.5 text-xs text-[#5b7294]">
                    فیلترها را ساده‌تر کنید یا عبارت جستجو را تغییر دهید.
                  </p>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="btn-primary mt-5 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-bold"
                  >
                    پاک‌کردن همه فیلترها
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Mobile Filter Drawer */}
        {mobileFiltersOpen && (
          <div
            onClick={() => setMobileFiltersOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-[#13294b]/40 backdrop-blur-sm lg:hidden"
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-80 max-w-[88vw] flex-col overflow-y-auto bg-white p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-[#1769f5]/12 pb-3">
                <span className="text-sm font-extrabold text-[#13294b]">فیلتر محصولات</span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="btn-outline flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterPanel}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="btn-primary mt-6 w-full cursor-pointer rounded-xl py-3 text-xs font-bold"
              >
                مشاهده {formatNumberFa(filtered.length)} محصول
              </button>
            </aside>
          </div>
        )}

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
