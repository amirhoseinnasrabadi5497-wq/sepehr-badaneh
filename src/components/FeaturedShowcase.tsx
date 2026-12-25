"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Flame, Percent, Sparkles, Star } from "lucide-react";
import { PartCard } from "./PartCard";
import type { Part } from "@/lib/types";

type ShowcaseTab = "featured" | "bestsellers" | "newest" | "discounted";

const TABS: { id: ShowcaseTab; label: string; icon: React.ReactNode }[] = [
  { id: "featured", label: "محصولات ویژه", icon: <Star className="h-3.5 w-3.5" /> },
  { id: "bestsellers", label: "پرفروش‌ترین‌ها", icon: <Flame className="h-3.5 w-3.5" /> },
  { id: "newest", label: "جدیدترین‌ها", icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: "discounted", label: "تخفیف‌دارها", icon: <Percent className="h-3.5 w-3.5" /> },
];

export function FeaturedShowcase({ parts }: { parts: Part[] }) {
  const [tab, setTab] = useState<ShowcaseTab>("featured");

  const items = useMemo(() => {
    const copy = [...parts];
    if (tab === "featured") {
      const f = copy.filter((p) => p.isFeatured);
      return (f.length >= 4 ? f : copy).slice(0, 8);
    }
    if (tab === "bestsellers") {
      return copy.sort((a, b) => b.soldCount - a.soldCount).slice(0, 8);
    }
    if (tab === "newest") {
      return copy
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
        .slice(0, 8);
    }
    return copy
      .filter((p) => p.discountAmountToman > 0 || p.discountPercent > 0)
      .sort((a, b) => b.discountPercent - a.discountPercent)
      .slice(0, 8);
  }, [parts, tab]);

  return (
    <section id="bestsellers" className="w-full py-14 sm:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="mb-1.5 text-xs font-bold text-[#1769f5]">ویترین سه بعدی کریستالی</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#13294b] sm:text-3xl">
              منتخب قطعات بدنه
            </h2>
          </div>

          <div className="liquid-glass flex flex-wrap gap-1 rounded-2xl p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                  tab === t.id
                    ? "bg-[#1769f5] text-white shadow-sm"
                    : "text-[#3b5275] hover:bg-[#eaf4ff] hover:text-[#1769f5]"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((part, idx) => (
            <PartCard
              key={part.id}
              part={part}
              rank={tab === "bestsellers" ? idx + 1 : undefined}
            />
          ))}
        </div>

        <div className="mt-8 flex justify-center">
          <Link
            href={tab === "discounted" ? "/products?discounted=1" : "/products"}
            className="btn-outline inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-[#1769f5]"
          >
            <span>مشاهده همه محصولات کاتالوگ</span>
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
