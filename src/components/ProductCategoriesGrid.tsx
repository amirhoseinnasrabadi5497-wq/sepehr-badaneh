"use client";

import Link from "next/link";
import {
  Box,
  ChevronLeft,
  Compass,
  DoorClosed,
  Eye,
  Grid2x2,
  Lamp,
  Lightbulb,
  Shield,
  Square,
} from "lucide-react";
import { STOREFRONT_CATEGORY_CARDS, formatNumberFa } from "@/lib/format";
import type { Part } from "@/lib/types";

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  bumper: <Shield className="h-5 w-5" />,
  fender: <Compass className="h-5 w-5" />,
  hood: <Square className="h-5 w-5" />,
  door: <DoorClosed className="h-5 w-5" />,
  headlight: <Lightbulb className="h-5 w-5" />,
  taillight: <Lamp className="h-5 w-5" />,
  mirror: <Eye className="h-5 w-5" />,
  grille: <Grid2x2 className="h-5 w-5" />,
  accessories_group: <Box className="h-5 w-5" />,
};

export function ProductCategoriesGrid({ parts }: { parts: Part[] }) {
  return (
    <section
      id="categories"
      className="w-full border-y border-[#1769f5]/12 bg-white/70 py-14 sm:py-20"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="mb-1.5 text-xs font-bold text-[#1769f5]">دسته‌بندی تخصصی بدنه</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#13294b] sm:text-3xl">
              گروه‌های قطعات بدنه
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1769f5] hover:text-[#0e4ac2]"
          >
            <span>همه محصولات</span>
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {STOREFRONT_CATEGORY_CARDS.map((cat) => {
            const count = parts.filter((p) =>
              cat.filterCategories.includes(p.category)
            ).length;
            return (
              <Link
                key={cat.value}
                href={`/products?category=${cat.value}`}
                className="liquid-glass-ice group flex items-center gap-4 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1769f5]/35 hover:shadow-[0_16px_30px_-18px_rgba(23,105,245,0.3)]"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#1769f5]/18 bg-white text-[#1769f5] shadow-sm transition-colors group-hover:bg-[#1769f5] group-hover:text-white">
                  {CATEGORY_ICONS[cat.value] ?? <Box className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#13294b]">{cat.label}</h3>
                    <span className="tabular-nums rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-[#1769f5] border border-[#1769f5]/15">
                      {formatNumberFa(count)} قطعه
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#5b7294]">{cat.shortDesc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
