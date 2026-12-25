"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, X } from "lucide-react";
import { CarPartsView } from "./CarPartsView";
import type { Car, Part, PartCategory } from "@/lib/types";

interface CarPartsModalProps {
  car: Car | null;
  parts: Part[];
  initialCategory?: PartCategory | "all";
  onClose: () => void;
}

export function CarPartsModal({
  car,
  parts,
  initialCategory = "all",
  onClose,
}: CarPartsModalProps) {
  useEffect(() => {
    if (!car) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [car, onClose]);

  return (
    <AnimatePresence>
      {car && (
        <motion.div
          key="car-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`پنجره قطعات خودروی ${car.nameFa}`}
        >
          <motion.div
            key={`${car.slug}-${initialCategory}`}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-[#f8fafc] shadow-[0_32px_80px_-20px_rgba(15,23,42,0.35)]"
          >
            {/* Window Title Bar */}
            <div className="flex items-center justify-between gap-3 bg-[#1e3a8a] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#60a5fa]" />
                <span className="text-sm font-bold">
                  پنجره اختصاصی {car.nameFa}
                </span>
                <span className="hidden text-xs text-blue-200 sm:inline" dir="ltr">
                  {car.nameEn}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/cars/${car.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <span>صفحه مستقل خودرو</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
                  aria-label="بستن پنجره"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Car Parts Content */}
            <div className="overflow-y-auto p-4 sm:p-6">
              <CarPartsView
                car={car}
                parts={parts}
                initialCategory={initialCategory}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
