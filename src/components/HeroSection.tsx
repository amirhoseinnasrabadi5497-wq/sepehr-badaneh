"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BadgeDollarSign,
  Headset,
  Search,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { CATEGORY_LIST, formatNumberFa, toPersianDigits } from "@/lib/format";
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

interface HudPin {
  id: string;
  label: string;
  category: PartCategory;
  /** Dot position relative to the 16:9 photo frame (percent) */
  dotX: number;
  dotY: number;
  /** Chip anchor relative to the outer studio stage (percent) */
  chipX: number;
  chipY: number;
  align: "left" | "right" | "center";
}

/** Coordinates calibrated to the pearl-white Dena Plus studio image (inset inside the stage). */
const HUD_PINS: HudPin[] = [
  {
    id: "mirror",
    label: "آینه بغل راهنمادار",
    category: "mirror",
    dotX: 40,
    dotY: 36,
    chipX: 31,
    chipY: 7,
    align: "center",
  },
  {
    id: "door",
    label: "درب‌های جانبی",
    category: "door",
    dotX: 33,
    dotY: 53,
    chipX: 4,
    chipY: 16,
    align: "left",
  },
  {
    id: "hood",
    label: "کاپوت (درب موتور)",
    category: "hood",
    dotX: 67,
    dotY: 41,
    chipX: 66,
    chipY: 7,
    align: "center",
  },
  {
    id: "rear-bumper",
    label: "سپر عقب",
    category: "bumper",
    dotX: 11,
    dotY: 54,
    chipX: 3,
    chipY: 74,
    align: "left",
  },
  {
    id: "fender",
    label: "گلگیر جلو",
    category: "fender",
    dotX: 55,
    dotY: 49,
    chipX: 34,
    chipY: 88,
    align: "center",
  },
  {
    id: "headlight",
    label: "چراغ جلو LED",
    category: "headlight",
    dotX: 73,
    dotY: 50,
    chipX: 96,
    chipY: 30,
    align: "right",
  },
  {
    id: "front-bumper",
    label: "سپر جلو",
    category: "bumper",
    dotX: 85,
    dotY: 75,
    chipX: 80,
    chipY: 88,
    align: "center",
  },
];

const YEAR_OPTIONS = Array.from({ length: 16 }, (_, i) => 1404 - i);

const TRUST_ITEMS = [
  {
    icon: ShieldCheck,
    title: "ضمانت اصالت کالا",
    desc: "تضمین تطابق کد فنی و سلامت قطعه",
  },
  {
    icon: Truck,
    title: "ارسال سریع سراسری",
    desc: "باربری تخصصی بدنه، تیپاکس و پیک",
  },
  {
    icon: BadgeDollarSign,
    title: "تضمین بهترین قیمت",
    desc: "قیمت‌گذاری شفاف در کاتالوگ نمایشی",
  },
  {
    icon: Headset,
    title: "مشاوره تخصصی ۲۴/۷",
    desc: "راهنمای تشخیص سمت و سال ساخت قطعه",
  },
];

export function HeroSection({
  stats,
  cars,
  onSelectCar,
  onQuickSearch,
}: HeroSectionProps) {
  const [manufacturer, setManufacturer] = useState<"all" | "ایران‌خودرو" | "سایپا">("all");
  const [carSlug, setCarSlug] = useState<string>("");
  const [year, setYear] = useState<string>("");
  const [category, setCategory] = useState<PartCategory | "all">("all");
  const [activePinId, setActivePinId] = useState<string | null>(null);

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

  function handleHudClick(cat: PartCategory) {
    onQuickSearch({ manufacturer, carSlug, category: cat });
  }

  // Convert photo-frame percent (inset: x=10%..90%, y=18%..82%) into stage percent (0..100)
  const photoLeft = 10;
  const photoWidth = 80;
  const photoTop = 18;
  const photoHeight = 64;

  const toStage = (dotX: number, dotY: number) => ({
    x: photoLeft + (dotX / 100) * photoWidth,
    y: photoTop + (dotY / 100) * photoHeight,
  });

  return (
    <section
      id="hero"
      className="hero-backdrop relative w-full overflow-x-clip pb-10 pt-5 sm:pb-12 sm:pt-7"
    >
      {/* Airy radial sky-blue ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 start-[38%] h-[420px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.16),transparent_68%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="blueprint-grid-overlay pointer-events-none absolute inset-0 opacity-65 [mask-image:linear-gradient(180deg,rgba(0,0,0,0.45)_0%,transparent_85%)]"
      />

      <div className="relative mx-auto w-full max-w-[1380px] px-4 sm:px-6">
        <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Right Column (RTL start): Headline + 2x2 Quick Finder Card */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 lg:col-span-5"
          >
            <h1 className="text-[2.25rem] font-extrabold leading-[1.2] tracking-[-0.03em] text-[#0F172A] sm:text-[2.95rem] xl:text-[3.35rem]">
              قطعه مناسب،
              <span className="mt-1 block text-[#0F172A]">انتخاب مطمئن</span>
            </h1>

            <p className="mt-4 max-w-md text-[14.5px] leading-[1.85] text-[#475569] sm:text-[15.5px]">
              مرجع تخصصی و آنلاین قطعات بدنه خودروهای ایرانی با نمایش دقیق سازگاری
              مدل، کد فنی و کنترل موجودی لحظه‌ای ({formatNumberFa(stats.totalParts)} قطعه
              در کاتالوگ نمایشی).
            </p>

            {/* Frosted Glass Quick Vehicle Finder (2x2 + Orange CTA) */}
            <form
              onSubmit={handleConsoleSubmit}
              className="liquid-glass mt-6 rounded-[22px] p-4 sm:p-5"
            >
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h2 className="text-[13.5px] font-extrabold text-[#0F172A]">
                  انتخاب سریع خودرو
                </h2>
                <span className="tabular-nums text-[11px] font-semibold text-[#2563EB]">
                  {formatNumberFa(stats.totalCars)} خودروی ثبت‌شده
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <select
                  value={manufacturer}
                  onChange={(e) =>
                    handleManufacturerChange(
                      e.target.value as "all" | "ایران‌خودرو" | "سایپا"
                    )
                  }
                  aria-label="برند خودرو"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="all">برند خودرو (همه)</option>
                  <option value="ایران‌خودرو">ایران‌خودرو</option>
                  <option value="سایپا">سایپا</option>
                </select>

                <select
                  value={carSlug}
                  onChange={(e) => setCarSlug(e.target.value)}
                  aria-label="مدل خودرو"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="">مدل خودرو (همه)</option>
                  {filteredModels.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.nameFa}
                    </option>
                  ))}
                </select>

                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  aria-label="سال تولید"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="">سال تولید (همه)</option>
                  {YEAR_OPTIONS.map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {toPersianDigits(yr)}
                    </option>
                  ))}
                </select>

                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as PartCategory | "all")
                  }
                  aria-label="نوع قطعه"
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="all">نوع قطعه (همه)</option>
                  {CATEGORY_LIST.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="btn-orange-cta mt-3.5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-[13px] font-extrabold"
              >
                <Search className="h-4 w-4" />
                <span>جستجوی هوشمند قطعات</span>
              </button>
            </form>
          </motion.div>

          {/* Left Column (RTL end): Interactive Studio Car Stage + 7 HUD Pins */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="relative min-w-0 lg:col-span-7"
          >
            {/* Desktop Interactive HUD Stage */}
            <div className="relative mx-auto hidden aspect-[16/10] w-full max-w-[780px] select-none md:block">
              {/* Studio floor ambient glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[8%] bottom-[8%] h-16 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(14,165,233,0.22),rgba(15,23,42,0.08)_46%,transparent_72%)] blur-md"
              />

              {/* Centered Studio Vehicle Photo Frame */}
              <div
                style={{
                  left: `${photoLeft}%`,
                  top: `${photoTop}%`,
                  width: `${photoWidth}%`,
                  height: `${photoHeight}%`,
                }}
                className="absolute overflow-hidden rounded-[26px] border border-white/95 bg-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.24),0_0_0_1px_rgba(148,163,184,0.2)]"
              >
                <img
                  src="/images/cars/dena-plus.jpg"
                  alt="نمای سه‌رخ خودروی سفید برای انتخاب تعاملی قطعات بدنه"
                  className="h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#0F172A]/12 via-transparent to-[#38BDF8]/10"
                />
              </div>

              {/* Thin Sky-Blue SVG Leader Lines + Dot Anchors */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
                aria-hidden="true"
              >
                {HUD_PINS.map((pin) => {
                  const pt = toStage(pin.dotX, pin.dotY);
                  const chipAnchorX =
                    pin.align === "left"
                      ? pin.chipX + 12
                      : pin.align === "right"
                      ? pin.chipX - 12
                      : pin.chipX;
                  const chipAnchorY = pin.chipY < 50 ? pin.chipY + 6 : pin.chipY - 1;
                  const active = activePinId === pin.id;
                  return (
                    <line
                      key={pin.id}
                      x1={pt.x}
                      y1={pt.y}
                      x2={chipAnchorX}
                      y2={chipAnchorY}
                      stroke={active ? "#2563EB" : "#0EA5E9"}
                      strokeOpacity={active ? 0.95 : 0.68}
                      strokeWidth={active ? 0.45 : 0.3}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              {/* Pulsing Hotspot Dots directly on Car Parts */}
              {HUD_PINS.map((pin) => {
                const pt = toStage(pin.dotX, pin.dotY);
                const active = activePinId === pin.id;
                return (
                  <button
                    key={`dot-${pin.id}`}
                    type="button"
                    onMouseEnter={() => setActivePinId(pin.id)}
                    onMouseLeave={() => setActivePinId(null)}
                    onClick={() => handleHudClick(pin.category)}
                    style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                    aria-label={`فیلتر ${pin.label}`}
                    className="absolute z-30 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full"
                  >
                    <span
                      aria-hidden="true"
                      className="hud-pulse-ring absolute inset-0 rounded-full bg-[#0EA5E9]/45"
                    />
                    <span
                      className={`relative block rounded-full border-2 border-white transition-transform duration-150 ${
                        active
                          ? "h-3.5 w-3.5 scale-125 bg-[#2563EB] shadow-[0_0_12px_rgba(37,99,235,0.8)]"
                          : "h-2.5 w-2.5 bg-[#0EA5E9] shadow-[0_0_8px_rgba(14,165,233,0.7)]"
                      }`}
                    />
                  </button>
                );
              })}

              {/* 7 Floating Frosted-Glass HUD Callout Chips */}
              {HUD_PINS.map((pin) => {
                const active = activePinId === pin.id;
                const transformX =
                  pin.align === "left"
                    ? "0%"
                    : pin.align === "right"
                    ? "-100%"
                    : "-50%";
                return (
                  <button
                    key={`chip-${pin.id}`}
                    type="button"
                    data-active={active}
                    onMouseEnter={() => setActivePinId(pin.id)}
                    onMouseLeave={() => setActivePinId(null)}
                    onClick={() => handleHudClick(pin.category)}
                    style={{
                      left: `${pin.chipX}%`,
                      top: `${pin.chipY}%`,
                      transform: `translate(${transformX}, 0)`,
                    }}
                    className="hud-chip absolute z-30 inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold text-[#0F172A]"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full transition-colors ${
                        active ? "bg-[#2563EB]" : "bg-[#0EA5E9]"
                      }`}
                    />
                    <span>{pin.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Mobile / Narrow Screen Clean Stage + Interactive Tap Chips */}
            <div className="md:hidden">
              <div className="liquid-glass-strong overflow-hidden rounded-[22px] p-2">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px]">
                  <img
                    src="/images/cars/dena-plus.jpg"
                    alt="نمای سه‌رخ خودروی سفید برای انتخاب قطعات بدنه"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              </div>
              <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
                {HUD_PINS.map((pin) => (
                  <button
                    key={`m-${pin.id}`}
                    type="button"
                    onClick={() => handleHudClick(pin.category)}
                    className="hud-chip inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold text-[#0F172A]"
                  >
                    <span className="h-2 w-2 rounded-full bg-[#0EA5E9]" />
                    <span>{pin.label}</span>
                    <ArrowLeft className="h-3 w-3 text-[#2563EB]" />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* 4-Column Frosted Trust & Value Strip */}
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-10 lg:grid-cols-4 sm:gap-4">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="liquid-glass flex items-center gap-3.5 rounded-2xl px-4 py-3.5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#0EA5E9]/20 bg-[#EDF4FB] text-[#2563EB]">
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-extrabold text-[#0F172A]">
                    {item.title}
                  </div>
                  <div className="truncate text-[11px] text-[#64748B]">
                    {item.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
