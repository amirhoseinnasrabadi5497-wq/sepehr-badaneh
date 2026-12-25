"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft, Layers } from "lucide-react";
import { CATEGORY_LABELS, formatNumberFa, formatToman } from "@/lib/format";
import type { Part, PartCategory } from "@/lib/types";

interface BlueprintZone {
  category: PartCategory;
  x: number;
  y: number;
  summary: string;
}

const ZONES: BlueprintZone[] = [
  { category: "grille", x: 14.3, y: 54.6, summary: "جلوپنجره‌های فابریک و طرح اسپرت مقاوم در برابر آفتاب." },
  { category: "foglamp", x: 14.6, y: 60.6, summary: "مه‌شکن‌های سپر با طلق شفاف و سوکت فابریک." },
  { category: "headlight", x: 19.6, y: 48.9, summary: "چراغ‌های جلو کریستالی، لنزی و روزروشن استاندارد." },
  { category: "hood", x: 27.6, y: 44.2, summary: "کاپوت‌های ورق گالوانیزه با پرس دقیق و آستر کوره." },
  { category: "fender", x: 30.0, y: 52.0, summary: "گلگیرهای جلو و عقب راست و چپ آماده رنگ‌آمیزی." },
  { category: "mirror", x: 39.2, y: 39.5, summary: "آینه بغل برقی، تاشو و راهنمادار با شیشه محدب." },
  { category: "door", x: 47.0, y: 52.8, summary: "درب‌های کامل خام با لولا و قالب‌گیری هم‌راستا با بدنه." },
  { category: "trunk", x: 82.0, y: 43.8, summary: "درب صندوق عقب فابریک با جای قفل و چراغ پلاک دقیق." },
  { category: "taillight", x: 85.4, y: 48.6, summary: "چراغ خطرهای عقب شفاف، دودی و گرافیکی مدرن." },
  { category: "bumper", x: 87.6, y: 59.0, summary: "سپرهای جلو و عقب خام و شرکتی با انعطاف استاندارد ضربه." },
];

interface BodyBlueprintScrollProps {
  parts: Part[];
  onFilterCategory: (category: PartCategory) => void;
}

export function BodyBlueprintScroll({
  parts,
  onFilterCategory,
}: BodyBlueprintScrollProps) {
  const containerRef = useRef<HTMLElement>(null);
  const [activeCategory, setActiveCategory] = useState<PartCategory>("headlight");

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const hoodLift = useTransform(scrollYProgress, [0.15, 0.55], [0, -18]);
  const trunkLift = useTransform(scrollYProgress, [0.2, 0.6], [0, -14]);
  const frontBumperShift = useTransform(scrollYProgress, [0.15, 0.55], [0, -24]);
  const rearBumperShift = useTransform(scrollYProgress, [0.15, 0.55], [0, 22]);
  const roadX = useTransform(scrollYProgress, [0, 1], [0, -240]);
  const wheelRotate = useTransform(scrollYProgress, [0, 1], [0, -540]);
  const chassisY = useTransform(scrollYProgress, [0, 0.5, 1], [20, 0, -14]);

  const activeZone = ZONES.find((z) => z.category === activeCategory) ?? ZONES[0];
  const zoneParts = parts.filter((p) => p.category === activeCategory);
  const topSample = zoneParts.slice(0, 3);

  return (
    <section
      id="anatomy"
      ref={containerRef}
      className="relative mx-auto w-full max-w-7xl overflow-x-clip px-4 py-14 sm:px-6 sm:py-20"
    >
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#2563eb]">
            <Layers className="h-4 w-4" />
            <span>نمای فنی تعاملی</span>
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#0f172a] sm:text-3xl">
            آناتومی بدنه در حال حرکت
          </h2>
        </div>
        <p className="max-w-md text-sm text-[#64748b]">
          هنگام اسکرول، اجزای اصلی بدنه از شاسی جدا می‌شوند. روی هر نقطه کلیک کنید تا
          موجودی و نمونه قیمت همان بخش نمایش داده شود.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Scroll-exploded car silhouette canvas */}
        <div className="surface-card blueprint-grid-light relative overflow-hidden rounded-3xl bg-[#f8fafc] p-5 sm:p-7 lg:col-span-8">
          <div className="relative aspect-[2/1] w-full overflow-hidden rounded-2xl">
            {/* Parallax road markings cleanly tucked beneath the car tires */}
            <motion.div
              style={{ x: roadX }}
              className="pointer-events-none absolute bottom-[12%] -start-24 -end-56 flex gap-10"
              aria-hidden="true"
            >
              {Array.from({ length: 18 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[2.5px] w-14 shrink-0 rounded-full bg-gradient-to-l from-[#2563eb]/45 to-slate-300/60"
                />
              ))}
            </motion.div>

            <motion.div
              style={{ y: chassisY }}
              className="relative h-full w-full will-change-transform"
            >
              <svg
                viewBox="0 0 920 460"
                className="h-full w-full"
                fill="none"
                aria-label="نمودار اجزای بدنه خودرو"
              >
                {/* Soft ground shadow */}
                <ellipse cx="465" cy="366" rx="345" ry="18" fill="url(#groundGlowLight)" />

                {/* Main body shell */}
                <path
                  d="M150 285 L165 222 C172 204 196 196 245 190 L350 128 C385 110 432 104 510 106 L646 112 C694 115 724 142 752 178 L792 208 L802 276 L760 296 H162 L150 285 Z"
                  fill="#ffffff"
                  fillOpacity="0.92"
                  stroke="#1e3a8a"
                  strokeWidth="2.4"
                />

                {/* Cabin greenhouse */}
                <path
                  d="M362 135 L438 122 C490 119 576 121 638 128 C668 134 696 164 714 190 H322 L362 135 Z"
                  fill="#dbeafe"
                  fillOpacity="0.55"
                  stroke="#2563eb"
                  strokeOpacity="0.7"
                  strokeWidth="1.8"
                />
                {/* B-pillar */}
                <line x1="510" y1="120" x2="504" y2="190" stroke="#1e3a8a" strokeOpacity="0.55" strokeWidth="2.2" />

                {/* Front Door & Rear Door outlines */}
                <path
                  d="M350 194 L504 194 L502 288 L352 288 Z"
                  stroke={activeCategory === "door" ? "#2563eb" : "rgba(30,58,138,0.32)"}
                  fill={activeCategory === "door" ? "rgba(37,99,235,0.14)" : "transparent"}
                  strokeWidth="1.8"
                />
                <path
                  d="M510 194 L668 194 L680 250 L664 288 L508 288 Z"
                  stroke={activeCategory === "door" ? "#2563eb" : "rgba(30,58,138,0.28)"}
                  fill={activeCategory === "door" ? "rgba(37,99,235,0.11)" : "transparent"}
                  strokeWidth="1.6"
                />
                {/* Handles */}
                <rect x="462" y="218" width="24" height="5" rx="2.5" fill="#2563eb" />
                <rect x="615" y="218" width="24" height="5" rx="2.5" fill="#64748b" />

                {/* Hood — lifts on scroll */}
                <motion.g style={{ y: hoodLift }}>
                  <path
                    d="M158 214 L250 194 L350 186 L342 199 L170 225 Z"
                    fill={activeCategory === "hood" ? "rgba(37,99,235,0.32)" : "#e2e8f0"}
                    stroke={activeCategory === "hood" ? "#2563eb" : "#1e3a8a"}
                    strokeWidth="2.2"
                  />
                </motion.g>

                {/* Trunk lid — lifts on scroll */}
                <motion.g style={{ y: trunkLift }}>
                  <path
                    d="M718 184 L792 204 L798 220 L712 202 Z"
                    fill={activeCategory === "trunk" ? "rgba(37,99,235,0.32)" : "#e2e8f0"}
                    stroke={activeCategory === "trunk" ? "#2563eb" : "#1e3a8a"}
                    strokeWidth="2.2"
                  />
                </motion.g>

                {/* Front Bumper — shifts forward on scroll */}
                <motion.g style={{ x: frontBumperShift }}>
                  <path
                    d="M108 262 C108 242 126 232 152 230 L166 230 L166 294 L118 294 C108 294 108 278 108 262 Z"
                    fill={activeCategory === "bumper" ? "rgba(37,99,235,0.3)" : "#f1f5f9"}
                    stroke={activeCategory === "bumper" ? "#2563eb" : "#1e3a8a"}
                    strokeWidth="2.2"
                  />
                  {/* Fog lamp */}
                  <ellipse
                    cx="134"
                    cy="278"
                    rx="11"
                    ry="6"
                    fill={activeCategory === "foglamp" ? "#f59e0b" : "#93c5fd"}
                  />
                  {/* Grille slots */}
                  <rect
                    x="116"
                    y="246"
                    width="32"
                    height="12"
                    rx="3"
                    fill={activeCategory === "grille" ? "rgba(37,99,235,0.45)" : "#dbeafe"}
                    stroke={activeCategory === "grille" ? "#1d4ed8" : "#1e3a8a"}
                  />
                </motion.g>

                {/* Rear Bumper — shifts back on scroll */}
                <motion.g style={{ x: rearBumperShift }}>
                  <path
                    d="M780 232 H812 C828 234 836 248 834 274 C832 288 824 294 808 294 H778 Z"
                    fill={activeCategory === "bumper" ? "rgba(37,99,235,0.3)" : "#f1f5f9"}
                    stroke={activeCategory === "bumper" ? "#2563eb" : "#1e3a8a"}
                    strokeWidth="2.2"
                  />
                </motion.g>

                {/* Headlight lens */}
                <path
                  d="M156 218 L208 212 L198 234 L154 236 Z"
                  fill={activeCategory === "headlight" ? "#f59e0b" : "#fbbf24"}
                  stroke="#1e3a8a"
                  strokeWidth="1.4"
                />
                {/* subtle blue beam cone from headlight */}
                <polygon
                  points="154,224 28,176 28,266 154,234"
                  fill="url(#headBeamLight)"
                />

                {/* Taillight */}
                <path
                  d="M768 206 L802 214 L800 238 L762 234 Z"
                  fill={activeCategory === "taillight" ? "#f97316" : "#ef4444"}
                  stroke="#991b1b"
                  strokeWidth="1.2"
                />

                {/* Side mirror */}
                <rect
                  x="348"
                  y="174"
                  width="26"
                  height="15"
                  rx="6"
                  fill={activeCategory === "mirror" ? "#2563eb" : "#93c5fd"}
                  stroke="#1e3a8a"
                  strokeWidth="1.5"
                />

                {/* Fender wheel arches */}
                <path
                  d="M210 296 A66 66 0 0 1 342 296"
                  stroke={activeCategory === "fender" ? "#2563eb" : "#1e3a8a"}
                  strokeWidth="4"
                  fill="#e2e8f0"
                />
                <path
                  d="M610 296 A66 66 0 0 1 742 296"
                  stroke={activeCategory === "fender" ? "#2563eb" : "#1e3a8a"}
                  strokeWidth="4"
                  fill="#e2e8f0"
                />

                {/* Front wheel rotating on scroll */}
                <g transform="translate(276 298)">
                  <motion.g style={{ rotate: wheelRotate }}>
                    <circle r="48" fill="#0f172a" stroke="#1e293b" strokeWidth="3" />
                    <circle r="33" fill="#f8fafc" stroke="#2563eb" strokeWidth="2.5" />
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                      <line
                        key={a}
                        x1="0"
                        y1="-30"
                        x2="0"
                        y2="-11"
                        stroke="#1e3a8a"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        transform={`rotate(${a})`}
                      />
                    ))}
                    <circle r="9" fill="#2563eb" />
                  </motion.g>
                </g>

                {/* Rear wheel rotating on scroll */}
                <g transform="translate(676 298)">
                  <motion.g style={{ rotate: wheelRotate }}>
                    <circle r="48" fill="#0f172a" stroke="#1e293b" strokeWidth="3" />
                    <circle r="33" fill="#f8fafc" stroke="#2563eb" strokeWidth="2.5" />
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                      <line
                        key={a}
                        x1="0"
                        y1="-30"
                        x2="0"
                        y2="-11"
                        stroke="#1e3a8a"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        transform={`rotate(${a})`}
                      />
                    ))}
                    <circle r="9" fill="#2563eb" />
                  </motion.g>
                </g>

                <defs>
                  <linearGradient id="headBeamLight" x1="154" y1="224" x2="28" y2="224" gradientUnits="userSpaceOnUse">
                    <stop stopColor="rgba(37,99,235,0.28)" />
                    <stop offset="1" stopColor="rgba(37,99,235,0)" />
                  </linearGradient>
                  <radialGradient id="groundGlowLight">
                    <stop stopColor="rgba(15,23,42,0.18)" />
                    <stop offset="1" stopColor="rgba(15,23,42,0)" />
                  </radialGradient>
                </defs>
              </svg>

              {/* Interactive hotspot pins overlaid cleanly */}
              {ZONES.map((z) => {
                const selected = activeCategory === z.category;
                return (
                  <button
                    key={z.category}
                    type="button"
                    onClick={() => setActiveCategory(z.category)}
                    style={{ left: `${z.x}%`, top: `${z.y}%` }}
                    aria-label={`بررسی بخش ${CATEGORY_LABELS[z.category]}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border transition-all duration-200 ${
                      selected
                        ? "z-20 scale-125 border-white bg-[#2563eb] p-2 shadow-[0_0_16px_rgba(37,99,235,0.65)]"
                        : "z-10 border-[#2563eb] bg-white p-1.5 shadow-sm hover:scale-110 hover:bg-[#eff6ff]"
                    }`}
                  >
                    <span
                      className={`block h-2 w-2 rounded-full ${
                        selected ? "bg-white" : "bg-[#2563eb]"
                      }`}
                    />
                  </button>
                );
              })}
            </motion.div>
          </div>

          {/* Zone quick selector strip */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {ZONES.map((z) => (
              <button
                key={z.category}
                type="button"
                onClick={() => setActiveCategory(z.category)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  activeCategory === z.category
                    ? "bg-[#2563eb] text-white shadow-sm"
                    : "border border-slate-200 bg-white text-[#475569] hover:border-blue-300 hover:text-[#1d4ed8]"
                }`}
              >
                {CATEGORY_LABELS[z.category]}
              </button>
            ))}
          </div>
        </div>

        {/* Selected body zone detail panel */}
        <div className="surface-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xl font-extrabold text-[#0f172a]">
                {CATEGORY_LABELS[activeZone.category]}
              </h3>
              <span className="tabular-nums rounded-xl border border-blue-200 bg-[#eff6ff] px-2.5 py-1 text-xs font-bold text-[#1e3a8a]">
                {formatNumberFa(zoneParts.length)} محصول
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-7 text-[#475569]">
              {activeZone.summary}
            </p>

            <div className="mt-5 space-y-2.5">
              {topSample.length > 0 ? (
                topSample.map((part) => (
                  <div
                    key={part.id}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-[#f8fafc] p-2.5"
                  >
                    <img
                      src={part.imageUrl}
                      alt={part.nameFa}
                      className="h-14 w-14 shrink-0 rounded-xl border border-slate-100 bg-white object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-[#0f172a]">
                        {part.nameFa}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#64748b]">
                        {part.carNameFa} · {part.brandOrigin}
                      </div>
                      <div className="tabular-nums mt-1 text-xs font-extrabold text-[#1e3a8a]">
                        {formatToman(part.finalPriceToman)}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-4 text-xs text-[#64748b]">
                  هنوز قطعه‌ای در این دسته‌بندی ثبت نشده است. از پنل مدیریت می‌توانید
                  اضافه کنید.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onFilterCategory(activeZone.category)}
            className="btn-primary mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold"
          >
            <span>نمایش همه {CATEGORY_LABELS[activeZone.category]}ها در کاتالوگ</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
