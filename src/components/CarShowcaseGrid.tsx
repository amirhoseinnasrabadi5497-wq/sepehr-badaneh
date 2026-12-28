"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { formatNumberFa } from "@/lib/format";
import type { Car } from "@/lib/types";

interface CarShowcaseGridProps {
  cars: Car[];
  onSelectCar: (car: Car) => void;
}

const STUDIO_GROUPS: {
  label: string;
  href: string;
  image: string;
  alt: string;
  slugs: string[];
  badge?: string;
}[] = [
  {
    label: "پژو ۲۰۶ و ۲۰۷",
    href: "/products?car=peugeot-206",
    image: "/images/cars/peugeot-206.jpg",
    alt: "پژو ۲۰۶ و ۲۰۷",
    slugs: ["peugeot-206"],
  },
  {
    label: "سمند و دنا پلاس",
    href: "/products?car=dena-plus",
    image: "/images/cars/dena-plus.jpg",
    alt: "سمند و دنا پلاس",
    slugs: ["samand", "dena", "dena-plus"],
  },
  {
    label: "پژو پارس و ۴۰۵",
    href: "/products?car=peugeot-pars",
    image: "/images/cars/peugeot-pars.jpg",
    alt: "پژو پارس و ۴۰۵",
    slugs: ["peugeot-pars", "peugeot-405"],
  },
  {
    label: "تیبا، ساینا و کوییک",
    href: "/products?car=quick",
    image: "/images/cars/quick.jpg",
    alt: "تیبا، ساینا و کوییک",
    slugs: ["tiba", "saina", "quick"],
  },
  {
    label: "تارا و شاهین",
    href: "/products?car=shahin",
    image: "/images/cars/shahin.jpg",
    alt: "تارا و شاهین",
    slugs: ["tara", "shahin"],
  },
  {
    label: "خودروهای چینی و وارداتی",
    href: "/products",
    image: "/images/cars/tara.jpg",
    alt: "سایر خودروها و مدل‌های جدید",
    slugs: ["pride"],
    badge: "به‌زودی",
  },
];

export function CarShowcaseGrid({ cars, onSelectCar }: CarShowcaseGridProps) {
  const [showAllModels, setShowAllModels] = useState(false);

  return (
    <section id="cars" className="w-full py-10 sm:py-14">
      <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            دسته‌بندی بر اساس خودروها
          </h2>
          <button
            type="button"
            onClick={() => setShowAllModels((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#2563EB] transition-colors hover:bg-[#EDF4FB]"
          >
            <span>
              {showAllModels
                ? "بستن فهرست کامل مدل‌ها"
                : `مشاهده همه ${formatNumberFa(cars.length)} مدل خودرو`}
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                showAllModels ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {/* 6-Column Studio Pedestal Grid */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6 sm:gap-4">
          {STUDIO_GROUPS.map((group, idx) => {
            const matchedCount = cars
              .filter((c) => group.slugs.includes(c.slug))
              .reduce((acc, c) => acc + (c.partCount ?? 0), 0);

            return (
              <motion.div
                key={group.label}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.035, 0.2),
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <Link
                  href={group.href}
                  className="surface-card-interactive group relative flex h-full flex-col overflow-hidden rounded-2xl p-2.5 text-center hover:-translate-y-1"
                >
                  <div className="studio-pedestal relative aspect-[4/3] w-full overflow-hidden rounded-xl p-1.5">
                    {group.badge && (
                      <span className="absolute start-2 top-2 z-20 rounded-full border border-white/80 bg-white/85 px-2 py-0.5 text-[9.5px] font-bold text-[#2563EB] backdrop-blur-sm">
                        {group.badge}
                      </span>
                    )}
                    <div className="relative h-full w-full overflow-hidden rounded-lg">
                      <img
                        src={group.image}
                        alt={group.alt}
                        loading="lazy"
                        className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#EDF4FB]/70 via-[#EDF4FB]/15 to-transparent"
                      />
                    </div>
                  </div>
                  <h3 className="mt-2.5 text-[12.5px] font-extrabold leading-5 text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
                    {group.label}
                  </h3>
                  <span className="tabular-nums mt-0.5 text-[10.5px] font-medium text-[#64748B]">
                    {group.badge
                      ? "تکمیل به‌زودی"
                      : `${formatNumberFa(matchedCount)} ردیف قطعه`}
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </div>

        {/* Expandable Quick Strip preserving direct access to all 12 database vehicles */}
        {showAllModels && (
          <div className="liquid-glass mt-4 rounded-2xl p-3.5 sm:p-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {cars.map((car) => (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectCar(car)}
                  className="chip-light flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs font-bold"
                >
                  <span className="truncate">{car.nameFa}</span>
                  <span className="tabular-nums inline-flex shrink-0 items-center gap-0.5 text-[10.5px] text-[#2563EB]">
                    {formatNumberFa(car.inStockCount ?? 0)}
                    <ChevronLeft className="h-3 w-3" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
