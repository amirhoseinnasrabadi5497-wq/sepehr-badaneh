"use client";

import { useEffect, useState } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { toPersianDigits } from "@/lib/format";

const STATIONS = [
  { id: "hero", label: "ویترین" },
  { id: "bestsellers", label: "پرفروش‌ها" },
  { id: "cars", label: "خودروها" },
  { id: "anatomy", label: "آناتومی" },
  { id: "catalog", label: "کاتالوگ" },
];

export function ScrollSpeedRail() {
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const barScale = useTransform(smooth, [0, 1], [0, 1]);
  const rotorDeg = useTransform(smooth, [0, 1], [0, 720]);
  const [speed, setSpeed] = useState(0);
  const [activeId, setActiveId] = useState("hero");

  useEffect(() => {
    const unsub = smooth.on("change", (v) => {
      setSpeed(Math.round(v * 220));
    });
    return () => unsub();
  }, [smooth]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0.05 }
    );
    for (const s of STATIONS) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <aside
      className="fixed end-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-3 xl:flex"
      aria-label="نشانگر حرکت صفحه"
    >
      <div className="surface-glass-light flex flex-col items-center gap-3 rounded-2xl px-2.5 py-3.5">
        <motion.svg
          style={{ rotate: rotorDeg }}
          viewBox="0 0 36 36"
          className="h-7 w-7 text-[#2563eb]"
          aria-hidden="true"
        >
          <circle
            cx="18"
            cy="18"
            r="14"
            stroke="#cbd5e1"
            strokeWidth="1.6"
            fill="none"
          />
          <circle
            cx="18"
            cy="18"
            r="8.5"
            stroke="#2563eb"
            strokeOpacity="0.55"
            strokeWidth="1.2"
            strokeDasharray="3 2.5"
            fill="none"
          />
          <line x1="18" y1="4" x2="18" y2="12" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="18" y1="24" x2="18" y2="32" stroke="#1e3a8a" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="4" y1="18" x2="12" y2="18" stroke="#1e3a8a" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="24" y1="18" x2="32" y2="18" stroke="#1e3a8a" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="18" cy="18" r="2.4" fill="#2563eb" />
        </motion.svg>

        <div className="flex flex-col items-center leading-none">
          <span className="tabular-nums text-[13px] font-extrabold text-[#1e3a8a]">
            {toPersianDigits(speed)}
          </span>
          <span className="mt-0.5 text-[10px] text-[#64748b]">km/h</span>
        </div>

        <div className="relative h-28 w-[4px] overflow-hidden rounded-full bg-slate-200">
          <motion.div
            style={{ scaleY: barScale, transformOrigin: "top" }}
            className="h-full w-full rounded-full bg-gradient-to-b from-[#1e3a8a] via-[#2563eb] to-[#60a5fa]"
          />
        </div>

        <div className="flex flex-col gap-2">
          {STATIONS.map((s) => {
            const active = activeId === s.id;
            return (
              <a
                key={s.id}
                href={`#${s.id}`}
                title={s.label}
                aria-label={`رفتن به بخش ${s.label}`}
                className="group relative flex h-3 w-3 items-center justify-center"
              >
                <span
                  className={`block rounded-full transition-all duration-200 ${
                    active
                      ? "h-2.5 w-2.5 bg-[#2563eb] shadow-[0_0_8px_rgba(37,99,235,0.65)]"
                      : "h-1.5 w-1.5 bg-slate-300 group-hover:bg-[#60a5fa]"
                  }`}
                />
              </a>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
