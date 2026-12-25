"use client";

import { useState } from "react";
import { formatToman, toPersianDigits } from "@/lib/format";

interface SeriesPoint {
  label: string;
  gross: number;
  net: number;
  discount: number;
  orders: number;
}

export function RevenueChart({ data }: { data: SeriesPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="flex h-56 items-center justify-center rounded-2xl border border-[#1769f5]/12 bg-[#f5f9ff] text-xs text-[#5b7294]">
        در این بازه زمانی هنوز سفارشی ثبت نشده است.
      </div>
    );
  }

  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.gross, d.net)));
  const active = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#3b5275]">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#b8d3fa]" />
            فروش ناخالص
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#13294b]">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#1769f5]" />
            درآمد خالص
          </span>
        </div>
        {active && (
          <div className="tabular-nums rounded-xl border border-[#1769f5]/18 bg-[#eaf4ff] px-3 py-1 text-[11px] font-bold text-[#13294b]">
            {active.label} · خالص: {formatToman(active.net)} · تخفیف:{" "}
            {formatToman(active.discount)} · {toPersianDigits(active.orders)} سفارش
          </div>
        )}
      </div>

      <div className="flex h-56 items-end gap-2 rounded-2xl border border-[#1769f5]/12 bg-[#f5f9ff]/80 p-4 sm:gap-4">
        {data.map((d, idx) => {
          const grossH = Math.max(6, Math.round((d.gross / maxVal) * 100));
          const netH = Math.max(4, Math.round((d.net / maxVal) * 100));
          const isHover = hoverIdx === idx;
          return (
            <div
              key={`${d.label}-${idx}`}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            >
              <div className="flex h-full w-full max-w-[54px] items-end justify-center gap-1">
                <div
                  style={{ height: `${grossH}%` }}
                  className={`w-1/2 rounded-t-lg transition-all duration-200 ${
                    isHover ? "bg-[#6ea7f9]" : "bg-[#b8d3fa]"
                  }`}
                />
                <div
                  style={{ height: `${netH}%` }}
                  className={`w-1/2 rounded-t-lg transition-all duration-200 ${
                    isHover ? "bg-[#0e4ac2]" : "bg-[#1769f5]"
                  }`}
                />
              </div>
              <span className="tabular-nums truncate text-[10px] font-semibold text-[#5b7294]">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
