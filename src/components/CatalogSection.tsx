"use client";

import { useMemo, useState } from "react";
import { LayoutGrid, Search } from "lucide-react";
import { PartCard } from "./PartCard";
import { CATEGORY_LIST, formatNumberFa } from "@/lib/format";
import type { Car, Part, PartCategory } from "@/lib/types";

interface CatalogSectionProps {
  cars: Car[];
  parts: Part[];
  selectedCar: string;
  onCarChange: (slug: string) => void;
  selectedCategory: PartCategory | "all";
  onCategoryChange: (cat: PartCategory | "all") => void;
}

export function CatalogSection({
  cars,
  parts,
  selectedCar,
  onCarChange,
  selectedCategory,
  onCategoryChange,
}: CatalogSectionProps) {
  const [query, setQuery] = useState("");
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sort, setSort] = useState<"bestseller" | "discount" | "price_asc" | "price_desc">(
    "bestseller"
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = parts.filter((p) => {
      if (selectedCar !== "all" && p.carSlug !== selectedCar) return false;
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      if (onlyDiscount && p.discountPercent <= 0) return false;
      if (onlyInStock && p.stockCount <= 0) return false;
      if (q) {
        const hay = `${p.nameFa} ${p.sku} ${p.carNameFa ?? ""} ${p.brandOrigin}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const out = [...list];
    if (sort === "discount") {
      out.sort((a, b) => b.discountPercent - a.discountPercent);
    } else if (sort === "price_asc") {
      out.sort((a, b) => a.finalPriceToman - b.finalPriceToman);
    } else if (sort === "price_desc") {
      out.sort((a, b) => b.finalPriceToman - a.finalPriceToman);
    } else {
      out.sort((a, b) => b.soldCount - a.soldCount);
    }
    return out;
  }, [parts, selectedCar, selectedCategory, query, onlyDiscount, onlyInStock, sort]);

  return (
    <section
      id="catalog"
      className="w-full border-t border-slate-200/80 bg-[#f8fafc] py-14 sm:py-20"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="inline-flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#0f172a] sm:text-3xl">
              <LayoutGrid className="h-6 w-6 text-[#2563eb]" />
              <span>کاتالوگ کامل قطعات بدنه</span>
            </h2>
            <p className="mt-1 text-sm text-[#64748b]">
              جستجو بر اساس نام قطعه، مدل خودرو، کد فنی و فیلتر تخفیف‌ها.
            </p>
          </div>
          <span className="tabular-nums text-xs font-semibold text-[#475569]">
            نمایش {formatNumberFa(filtered.length)} از {formatNumberFa(parts.length)} ردیف
          </span>
        </div>

        <div className="surface-card mb-6 space-y-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="نام قطعه، خودرو یا کد فنی..."
                className="surface-input w-full rounded-xl py-2.5 pe-3 ps-9 text-xs sm:text-sm"
              />
            </div>

            <select
              value={selectedCar}
              onChange={(e) => onCarChange(e.target.value)}
              aria-label="فیلتر خودرو"
              className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-medium"
            >
              <option value="all">همه خودروها</option>
              {cars.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.nameFa}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label="مرتب‌سازی"
              className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-medium"
            >
              <option value="bestseller">پرفروش‌ترین</option>
              <option value="discount">بیشترین تخفیف</option>
              <option value="price_asc">ارزان‌ترین</option>
              <option value="price_desc">گران‌ترین</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={onlyDiscount}
                onChange={(e) => setOnlyDiscount(e.target.checked)}
                className="accent-[#f97316]"
              />
              تخفیف‌دار
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-xs font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={onlyInStock}
                onChange={(e) => setOnlyInStock(e.target.checked)}
                className="accent-[#10b981]"
              />
              فقط موجود
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onCategoryChange("all")}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === "all"
                  ? "bg-[#2563eb] text-white shadow-sm"
                  : "border border-slate-200 bg-[#f8fafc] text-[#475569] hover:border-blue-300 hover:text-[#1d4ed8]"
              }`}
            >
              همه دسته‌ها
            </button>
            {CATEGORY_LIST.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => onCategoryChange(c.value)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === c.value
                    ? "bg-[#2563eb] text-white shadow-sm"
                    : "border border-slate-200 bg-[#f8fafc] text-[#475569] hover:border-blue-300 hover:text-[#1d4ed8]"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filtered.map((part) => (
              <PartCard key={part.id} part={part} />
            ))}
          </div>
        ) : (
          <div className="surface-card rounded-2xl p-12 text-center text-sm text-[#64748b]">
            هیچ قطعه‌ای با این فیلترها پیدا نشد.
          </div>
        )}
      </div>
    </section>
  );
}
