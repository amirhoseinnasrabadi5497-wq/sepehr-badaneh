"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PartCard } from "./PartCard";
import type { Part } from "@/lib/types";

type ShowcaseTab = "bestsellers" | "featured" | "discounted" | "newest";

const TABS: { id: ShowcaseTab; label: string }[] = [
  { id: "bestsellers", label: "پرفروش‌ترین" },
  { id: "featured", label: "ویژه" },
  { id: "discounted", label: "تخفیف‌دار" },
  { id: "newest", label: "جدیدترین" },
];

export function FeaturedShowcase({ parts }: { parts: Part[] }) {
  const [tab, setTab] = useState<ShowcaseTab>("bestsellers");

  const items = useMemo(() => {
    const copy = [...parts];
    if (tab === "bestsellers") {
      return copy.sort((a, b) => b.soldCount - a.soldCount).slice(0, 6);
    }
    if (tab === "featured") {
      const f = copy.filter((p) => p.isFeatured);
      return (f.length >= 6 ? f : copy).slice(0, 6);
    }
    if (tab === "discounted") {
      return copy
        .filter((p) => p.discountAmountToman > 0 || p.discountPercent > 0)
        .sort((a, b) => b.discountPercent - a.discountPercent)
        .slice(0, 6);
    }
    return copy
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
      .slice(0, 6);
  }, [parts, tab]);

  return (
    <section id="bestsellers" className="w-full py-10 sm:py-14">
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
              پرفروش‌ترین قطعات بدنه
            </h2>
            <div className="liquid-glass inline-flex gap-0.5 rounded-xl p-1">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                    tab === t.id
                      ? "bg-[#2563EB] text-white shadow-sm"
                      : "text-[#475569] hover:bg-[#EDF4FB] hover:text-[#2563EB]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <Link
            href={tab === "discounted" ? "/products?discounted=1" : "/products"}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            <span>مشاهده همه محصولات</span>
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>

        {/* Horizontally scrollable on tablet/mobile, crisp 6-column grid on desktop */}
        <div className="scroll-row-snap no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:pb-0 sm:gap-3.5">
          {items.map((part) => (
            <div
              key={part.id}
              className="w-[210px] shrink-0 sm:w-[225px] lg:w-auto"
            >
              <PartCard part={part} compact />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
