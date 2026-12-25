"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { PartCard } from "./PartCard";
import { CATEGORY_LIST, formatNumberFa } from "@/lib/format";
import type { Car, Part, PartCategory } from "@/lib/types";

interface CarPartsViewProps {
  car: Car;
  parts: Part[];
  initialCategory?: PartCategory | "all";
}

export function CarPartsView({
  car,
  parts,
  initialCategory = "all",
}: CarPartsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<PartCategory | "all">(
    initialCategory
  );
  const [query, setQuery] = useState("");
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sort, setSort] = useState<"bestseller" | "price_asc" | "price_desc" | "discount">(
    "bestseller"
  );

  const availableCategories = useMemo(() => {
    const counts = new Map<PartCategory, number>();
    for (const p of parts) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    }
    return CATEGORY_LIST.filter((c) => (counts.get(c.value) ?? 0) > 0).map((c) => ({
      ...c,
      count: counts.get(c.value) ?? 0,
    }));
  }, [parts]);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const list = parts.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      if (onlyDiscount && p.discountPercent <= 0) return false;
      if (onlyInStock && p.stockCount <= 0) return false;
      if (trimmed) {
        const hay = `${p.nameFa} ${p.sku} ${p.brandOrigin} ${p.side}`.toLowerCase();
        if (!hay.includes(trimmed)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sort === "price_asc") {
      sorted.sort((a, b) => a.finalPriceToman - b.finalPriceToman);
    } else if (sort === "price_desc") {
      sorted.sort((a, b) => b.finalPriceToman - a.finalPriceToman);
    } else if (sort === "discount") {
      sorted.sort((a, b) => b.discountPercent - a.discountPercent);
    } else {
      sorted.sort((a, b) => b.soldCount - a.soldCount);
    }
    return sorted;
  }, [parts, selectedCategory, query, onlyDiscount, onlyInStock, sort]);

  return (
    <div className="space-y-5">
      {/* Car Header Banner */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid items-center gap-0 md:grid-cols-12">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 md:col-span-5 md:aspect-auto md:h-full md:min-h-[200px]">
            <img
              src={car.imageUrl}
              alt={`خودروی ${car.nameFa}`}
              className="h-full w-full object-cover object-center"
            />
          </div>

          <div className="p-5 sm:p-6 md:col-span-7">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#2563eb]">
              <span>{car.manufacturer}</span>
              <span className="text-slate-300">·</span>
              <span>{car.bodyStyle}</span>
              <span className="text-slate-300">·</span>
              <span className="text-[#64748b]">{car.years}</span>
            </div>
            <h2 className="mt-1.5 text-2xl font-extrabold text-[#0f172a] sm:text-3xl">
              قطعات بدنه {car.nameFa}
            </h2>
            <p className="mt-2 text-sm text-[#475569]">{car.tagline}</p>

            <div className="mt-4 flex flex-wrap gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-1.5 text-[#334155]">
                تنوع ثبت‌شده:{" "}
                <strong className="tabular-nums text-[#0f172a]">
                  {formatNumberFa(parts.length)}
                </strong>{" "}
                قطعه
              </div>
              <div className="rounded-xl border border-[#10b981]/30 bg-[#ecfdf5] px-3 py-1.5 text-[#047857]">
                آماده ارسال:{" "}
                <strong className="tabular-nums">
                  {formatNumberFa(parts.filter((p) => p.stockCount > 0).length)}
                </strong>{" "}
                قطعه
              </div>
              <div className="rounded-xl border border-[#f97316]/30 bg-orange-50 px-3 py-1.5 text-[#c2410c]">
                تخفیف‌دار:{" "}
                <strong className="tabular-nums">
                  {formatNumberFa(parts.filter((p) => p.discountPercent > 0).length)}
                </strong>{" "}
                قطعه
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`جستجو در قطعات ${car.nameFa} یا کد فنی...`}
              className="surface-input w-full rounded-xl py-2 pe-3 ps-9 text-xs sm:text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#64748b]" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label="مرتب‌سازی"
              className="surface-input cursor-pointer rounded-xl px-3 py-2 text-xs font-medium"
            >
              <option value="bestseller">پرفروش‌ترین</option>
              <option value="discount">بیشترین تخفیف</option>
              <option value="price_asc">ارزان‌ترین</option>
              <option value="price_desc">گران‌ترین</option>
            </select>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-xs font-medium text-[#334155]">
            <input
              type="checkbox"
              checked={onlyDiscount}
              onChange={(e) => setOnlyDiscount(e.target.checked)}
              className="accent-[#f97316]"
            />
            فقط تخفیف‌دار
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
            onClick={() => setSelectedCategory("all")}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === "all"
                ? "bg-[#2563eb] text-white"
                : "border border-slate-200 bg-[#f8fafc] text-[#475569] hover:border-blue-300"
            }`}
          >
            همه ({formatNumberFa(parts.length)})
          </button>
          {availableCategories.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setSelectedCategory(c.value)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === c.value
                  ? "bg-[#2563eb] text-white"
                  : "border border-slate-200 bg-[#f8fafc] text-[#475569] hover:border-blue-300"
              }`}
            >
              {c.label} ({formatNumberFa(c.count)})
            </button>
          ))}
        </div>
      </div>

      {/* Parts Grid */}
      {filtered.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((part) => (
            <PartCard key={part.id} part={part} showCar={false} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-[#64748b]">
          قطعه‌ای با فیلترهای انتخابی پیدا نشد. فیلترها را تغییر دهید.
        </div>
      )}
    </div>
  );
}
