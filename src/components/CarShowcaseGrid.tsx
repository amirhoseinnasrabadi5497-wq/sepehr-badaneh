"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, CarFront } from "lucide-react";
import { formatNumberFa } from "@/lib/format";
import type { Car } from "@/lib/types";

interface CarShowcaseGridProps {
  cars: Car[];
  onSelectCar: (car: Car) => void;
}

export function CarShowcaseGrid({ cars, onSelectCar }: CarShowcaseGridProps) {
  const [brand, setBrand] = useState<"all" | "ایران‌خودرو" | "سایپا">("all");

  const visibleCars =
    brand === "all" ? cars : cars.filter((c) => c.manufacturer === brand);

  return (
    <section id="cars" className="w-full overflow-x-clip py-14 sm:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#1769f5]">
              <CarFront className="h-4 w-4" />
              <span>انتخاب دقیق بر اساس مدل</span>
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#13294b] sm:text-3xl">
              دسته‌بندی خودروها
            </h2>
            <p className="mt-1.5 text-sm text-[#5b7294]">
              هر خودرو فقط قطعاتی را نمایش می‌دهد که سازگاری آن در اطلاعات محصول ثبت شده است.
            </p>
          </div>

          <div className="liquid-glass inline-flex w-fit items-center gap-1 rounded-2xl p-1">
            {(["all", "ایران‌خودرو", "سایپا"] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBrand(b)}
                className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                  brand === b
                    ? "bg-[#1769f5] text-white shadow-sm"
                    : "text-[#3b5275] hover:bg-[#eaf4ff] hover:text-[#1769f5]"
                }`}
              >
                {b === "all" ? "همه برندها" : b}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable horizontal row on small mobile, clean responsive grid on md+ */}
        <div className="scroll-row-snap -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {visibleCars.map((car, idx) => (
            <motion.article
              key={car.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.28,
                delay: Math.min(idx * 0.03, 0.22),
                ease: [0.22, 1, 0.36, 1],
              }}
              className="surface-card-interactive group flex w-[268px] shrink-0 flex-col rounded-[22px] p-3 sm:w-auto"
            >
              <Link
                href={`/products?car=${car.slug}`}
                className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#eaf4ff]"
              >
                <img
                  src={car.imageUrl}
                  alt={car.nameFa}
                  loading="lazy"
                  className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.06]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#13294b]/75 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 start-2.5 rounded-lg border border-white/20 bg-white/18 px-2.5 py-0.5 text-[10.5px] font-bold text-white backdrop-blur-md">
                  {car.manufacturer}
                </span>
                <span className="tabular-nums absolute bottom-2.5 end-2.5 rounded-lg bg-[#1769f5] px-2.5 py-0.5 text-[10.5px] font-bold text-white shadow-sm">
                  {formatNumberFa(car.inStockCount ?? 0)} موجود
                </span>
              </Link>

              <div className="mt-3 px-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Link href={`/products?car=${car.slug}`}>
                    <h3 className="text-base font-extrabold text-[#13294b] transition-colors hover:text-[#1769f5]">
                      {car.nameFa}
                    </h3>
                  </Link>
                  <span className="text-[11px] font-semibold text-[#5b7294]" dir="ltr">
                    {car.nameEn}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-[#5b7294]">
                  {formatNumberFa(car.partCount ?? 0)} ردیف قطعه ثبت‌شده · {car.years}
                </p>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#1769f5]/10 px-0.5 pt-3">
                <Link
                  href={`/products?car=${car.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769f5] hover:text-[#0e4ac2]"
                >
                  <span>مشاهده قطعات</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => onSelectCar(car)}
                  className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-[#5b7294] transition-colors hover:bg-[#eaf4ff] hover:text-[#1769f5]"
                >
                  پیش‌نمایش سریع
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
