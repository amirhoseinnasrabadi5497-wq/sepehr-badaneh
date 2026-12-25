"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowLeft,
  CarFront,
  ChevronLeft,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CATEGORY_LIST, formatNumberFa } from "@/lib/format";
import type { Car, PartCategory } from "@/lib/types";

interface HeroSectionProps {
  stats: {
    totalParts: number;
    inStockParts: number;
    discountedParts: number;
    totalUnits: number;
    totalSold: number;
    totalCars: number;
    allOutOfStock?: boolean;
  };
  cars: Car[];
  onSelectCar: (car: Car, category?: PartCategory | "all") => void;
  onQuickSearch: (filters: {
    manufacturer: "all" | "ایران‌خودرو" | "سایپا";
    carSlug: string;
    category: PartCategory | "all";
  }) => void;
}

export function HeroSection({
  stats,
  cars,
  onSelectCar,
  onQuickSearch,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const mediaY = useTransform(scrollYProgress, [0, 1], [0, 42]);
  const mediaScale = useTransform(scrollYProgress, [0, 1], [1, 1.06]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -14]);

  const [manufacturer, setManufacturer] = useState<"all" | "ایران‌خودرو" | "سایپا">("all");
  const [carSlug, setCarSlug] = useState<string>("");
  const [category, setCategory] = useState<PartCategory | "all">("all");

  const filteredModels = useMemo(() => {
    if (manufacturer === "all") return cars;
    return cars.filter((c) => c.manufacturer === manufacturer);
  }, [cars, manufacturer]);

  function handleManufacturerChange(val: "all" | "ایران‌خودرو" | "سایپا") {
    setManufacturer(val);
    if (val !== "all" && carSlug) {
      const stillValid = cars.some((c) => c.slug === carSlug && c.manufacturer === val);
      if (!stillValid) setCarSlug("");
    }
  }

  function handleConsoleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (carSlug) {
      const target = cars.find((c) => c.slug === carSlug);
      if (target) {
        onSelectCar(target, category);
        return;
      }
    }
    onQuickSearch({ manufacturer, carSlug, category });
  }

  const allUnavailable = Boolean(stats.allOutOfStock) || (stats.totalParts > 0 && stats.inStockParts === 0);

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="hero-backdrop relative w-full overflow-x-clip border-b border-[#1769f5]/12"
    >
      <div className="blueprint-grid-overlay pointer-events-none absolute inset-0 opacity-80" aria-hidden="true" />
      <div className="relative mx-auto w-full max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Primary Right Column (RTL start) */}
          <motion.div
            style={{ y: copyY }}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#1769f5]/20 bg-white/85 px-3.5 py-1.5 text-xs font-bold text-[#1769f5] shadow-sm backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              <span>سپهر بدنه · ایران‌خودرو و سایپا</span>
            </div>

            <h1 className="mt-5 text-[2.1rem] font-extrabold leading-[1.24] tracking-[-0.025em] text-[#13294b] sm:text-[2.75rem] lg:text-[3.15rem]">
              قطعه مناسب،
              <span className="block text-[#1769f5]">انتخاب مطمئن</span>
            </h1>

            <p className="mt-3.5 max-w-lg text-[15px] leading-[1.9] text-[#3b5275] sm:text-base">
              مرجع تخصصی قطعات بدنه و ظاهری خودروهای ایرانی. سپر، چراغ جلو و عقب،
              گلگیر، کاپوت، درب، جلوپنجره و آینه جانبی با نمایش دقیق خودروهای سازگار.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/products"
                className="btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold"
              >
                <span>مشاهده محصولات</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <a
                href="#cars"
                className="btn-outline inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold text-[#13294b]"
              >
                <CarFront className="h-4 w-4 text-[#1769f5]" />
                <span>دسته‌بندی خودروها</span>
              </a>
            </div>

            {/* Glass Quick Selector Console */}
            <form
              onSubmit={handleConsoleSubmit}
              className="liquid-glass mt-7 rounded-2xl p-4 sm:p-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-[#13294b] sm:text-sm">
                  جستجوی سریع بر اساس خودرو و قطعه
                </h2>
                <span className="tabular-nums text-[11px] font-semibold text-[#1769f5]">
                  {formatNumberFa(stats.totalCars)} خودروی تحت پوشش
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select
                  value={manufacturer}
                  onChange={(e) =>
                    handleManufacturerChange(e.target.value as "all" | "ایران‌خودرو" | "سایپا")
                  }
                  aria-label="برند خودرو"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="all">همه برندها</option>
                  <option value="ایران‌خودرو">ایران‌خودرو</option>
                  <option value="سایپا">سایپا</option>
                </select>

                <select
                  value={carSlug}
                  onChange={(e) => setCarSlug(e.target.value)}
                  aria-label="مدل خودرو"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="">همه مدل‌ها</option>
                  {filteredModels.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.nameFa}
                    </option>
                  ))}
                </select>

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PartCategory | "all")}
                  aria-label="نوع قطعه"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="all">همه قطعات</option>
                  {CATEGORY_LIST.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="btn-outline mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-[#1769f5]/30 bg-[#eaf4ff]/70 py-2.5 text-xs font-bold text-[#1769f5] hover:bg-[#1769f5] hover:text-white"
              >
                <span>نمایش قطعات سازگار</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </form>
          </motion.div>

          {/* Left Visual Showcase Column (RTL end) */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="relative min-w-0 lg:col-span-6"
          >
            {/* Refined blue crystal corner accents */}
            <div
              className="pointer-events-none absolute -bottom-2 -start-2 hidden h-28 w-28 rounded-[28px] border-b-[4px] border-s-[4px] border-[#1769f5]/60 sm:block"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -end-2 -top-2 hidden h-28 w-28 rounded-[28px] border-e-[4px] border-t-[4px] border-[#268bff]/55 sm:block"
              aria-hidden="true"
            />

            <div className="liquid-glass-strong relative overflow-hidden rounded-[28px] p-2.5">
              <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[20px] bg-[#eaf4ff]">
                <motion.img
                  src="/images/cars/dena-plus.jpg"
                  alt="نمای جلو خودروی ایرانی دنا پلاس"
                  style={{ y: mediaY, scale: mediaScale }}
                  className="h-full w-full object-cover object-center will-change-transform"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#13294b]/75 via-[#13294b]/15 to-transparent" />

                {/* Floating Crystal Status Badges */}
                <div className="absolute bottom-4 start-4 end-4 flex flex-wrap items-end justify-between gap-2.5">
                  <div className="flex flex-col gap-2">
                    <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/25 bg-white/18 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur-md">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          allUnavailable ? "bg-amber-300" : "bg-emerald-300"
                        }`}
                      />
                      <span>
                        {allUnavailable
                          ? "وضعیت نمایشی: فروش موقتاً متوقف"
                          : `${formatNumberFa(stats.inStockParts)} محصول آماده سفارش (نمایشی)`}
                      </span>
                    </div>
                    <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/20 bg-[#13294b]/65 px-3.5 py-1.5 text-[11px] font-medium text-[#eaf4ff] backdrop-blur-md">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#7cc2ff]" />
                      <span>سازگاری صریح بر اساس کد فنی و مدل خودرو</span>
                    </div>
                  </div>

                  <div className="hidden rounded-2xl border border-white/25 bg-white/90 px-4 py-2.5 text-center shadow-lg backdrop-blur-md sm:block">
                    <div className="tabular-nums text-xl font-extrabold text-[#1769f5]">
                      {formatNumberFa(stats.totalParts)}+
                    </div>
                    <div className="text-[10.5px] font-bold text-[#3b5275]">قطعه بدنه در کاتالوگ</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Clean Stats Strip */}
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "خودروی پشتیبانی‌شده", value: formatNumberFa(stats.totalCars), sub: "ایران‌خودرو و سایپا" },
            { label: "ردیف قطعه فعال", value: formatNumberFa(stats.totalParts), sub: "تصویر واقعی و مجزا" },
            { label: "دارای تخفیف فعال", value: formatNumberFa(stats.discountedParts), sub: "کمپین و تخفیف محصول" },
            { label: "مجموع موجودی نمایشی", value: formatNumberFa(stats.totalUnits), sub: "واحد ثبت‌شده در انبار" },
          ].map((st) => (
            <div
              key={st.label}
              className="liquid-glass-ice flex flex-col justify-between rounded-2xl px-4 py-3.5"
            >
              <span className="text-[11px] font-semibold text-[#5b7294]">{st.label}</span>
              <span className="tabular-nums mt-1 text-xl font-extrabold text-[#13294b] sm:text-2xl">
                {st.value}
              </span>
              <span className="text-[10.5px] font-medium text-[#1769f5]">{st.sub}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[#5b7294]">
          <Layers className="h-3.5 w-3.5 text-[#1769f5]" />
          <span>تمامی داده‌های قیمت، موجودی و سفارش صرفاً جهت نمایش نمونه اولیه ثبت شده‌اند.</span>
        </div>
      </div>
    </section>
  );
}
