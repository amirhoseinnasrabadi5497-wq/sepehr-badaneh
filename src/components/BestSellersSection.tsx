"use client";

import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import { PartCard } from "./PartCard";
import type { Part } from "@/lib/types";

interface BestSellersSectionProps {
  parts: Part[];
}

export function BestSellersSection({ parts }: BestSellersSectionProps) {
  const topParts = [...parts]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 8);

  return (
    <section
      id="bestsellers"
      className="relative mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-16"
    >
      <div className="mb-7 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 className="inline-flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#0f172a] sm:text-[1.75rem]">
            <Flame className="h-6 w-6 text-[#2563eb]" />
            <span>پرفروش‌ترین قطعات بدنه</span>
          </h2>
          <p className="mt-1 text-sm text-[#64748b]">
            برترین قطعات بر اساس سفارش مشتریان · ارسال فوری به سراسر کشور
          </p>
        </div>
        <a
          href="#catalog"
          className="text-xs font-bold text-[#2563eb] transition-colors hover:text-[#1d4ed8]"
        >
          مشاهده همه محصولات ←
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {topParts.map((part, idx) => (
          <motion.div
            key={part.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{
              duration: 0.3,
              delay: Math.min(idx * 0.04, 0.24),
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <PartCard part={part} rank={idx + 1} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
