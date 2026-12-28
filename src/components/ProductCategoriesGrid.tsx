"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { formatNumberFa } from "@/lib/format";
import type { Part, PartCategory } from "@/lib/types";

const PART_GROUPS: {
  label: string;
  href: string;
  image: string;
  alt: string;
  categories: PartCategory[];
}[] = [
  {
    label: "سپر و متعلقات",
    href: "/products?category=bumper",
    image: "/images/parts/bumper-pars-front.webp",
    alt: "سپر جلو خودرو",
    categories: ["bumper", "foglamp"],
  },
  {
    label: "چراغ و روشنایی",
    href: "/products?category=headlight",
    image: "/images/parts/headlight-206.webp",
    alt: "چراغ جلو کریستالی",
    categories: ["headlight", "taillight"],
  },
  {
    label: "درب و گلگیر",
    href: "/products?category=door",
    image: "/images/parts/door-206.webp",
    alt: "درب خودرو و گلگیر",
    categories: ["door", "fender"],
  },
  {
    label: "کاپوت و درب صندوق",
    href: "/products?category=hood",
    image: "/images/parts/hood-206.webp",
    alt: "کاپوت و درب صندوق",
    categories: ["hood", "trunk"],
  },
  {
    label: "آینه و شیشه",
    href: "/products?category=mirror",
    image: "/images/parts/mirror-pars.webp",
    alt: "آینه بغل خودرو",
    categories: ["mirror"],
  },
  {
    label: "جلوپنجره و فلاپ",
    href: "/products?category=grille",
    image: "/images/parts/peugeot-pars-front-grille.webp",
    alt: "جلوپنجره فابریک خودرو",
    categories: ["grille", "accessories"],
  },
];

export function ProductCategoriesGrid({ parts }: { parts: Part[] }) {
  return (
    <section id="categories" className="w-full py-10 sm:py-14">
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            گروه‌های قطعات بدنه
          </h2>
          <Link
            href="/products"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            <span>همه قطعات</span>
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 sm:gap-4">
          {PART_GROUPS.map((group) => {
            const count = parts.filter((p) =>
              group.categories.includes(p.category)
            ).length;
            return (
              <Link
                key={group.label}
                href={group.href}
                className="surface-card-interactive group flex flex-col items-center rounded-2xl p-3 text-center hover:-translate-y-1"
              >
                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-[#FFFFFF] via-[#F8FBFF] to-[#EDF4FB]">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 bottom-2 h-2.5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.14),transparent_72%)]"
                  />
                  <img
                    src={group.image}
                    alt={group.alt}
                    loading="lazy"
                    className="part-cutout relative z-10 h-full w-full object-contain p-2.5 transition-transform duration-300 ease-out group-hover:scale-105"
                  />
                </div>
                <h3 className="mt-3 text-[13px] font-extrabold text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
                  {group.label}
                </h3>
                <span className="tabular-nums mt-0.5 text-[11px] font-medium text-[#64748B]">
                  {formatNumberFa(count)} قطعه
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
