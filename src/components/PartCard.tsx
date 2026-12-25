"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Check, Eye, Heart, ShoppingCart } from "lucide-react";
import { useCart } from "./CartContext";
import { useToast } from "./ToastContext";
import { useWishlist } from "./WishlistContext";
import {
  CATEGORY_LABELS,
  formatNumberFa,
  formatToman,
  isPartPurchasable,
  toPersianDigits,
} from "@/lib/format";
import type { Part } from "@/lib/types";

interface PartCardProps {
  part: Part;
  rank?: number;
  showCar?: boolean;
}

export function PartCard({ part, rank, showCar = true }: PartCardProps) {
  const { addItem } = useCart();
  const { has, toggle } = useWishlist();
  const { toast } = useToast();

  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const purchasable = isPartPurchasable(part);
  const isManualUnavailable = !part.isAvailable;
  const isZeroStock = part.isAvailable && part.stockCount <= 0;
  const hasDiscount = part.discountAmountToman > 0 || part.discountPercent > 0;
  const fav = has(part.id);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 8,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  }

  function handleAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!purchasable) return;
    const ok = addItem(part, 1);
    if (ok) toast(`«${part.nameFa}» به سبد اضافه شد`);
  }

  function handleToggleFav(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const added = toggle(part.id);
    toast(
      added ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد",
      "info"
    );
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="card-3d-shell h-full"
    >
      <article
        style={{
          transform: tilt.active
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-4px)`
            : "rotateX(0deg) rotateY(0deg) translateY(0px)",
        }}
        className="card-3d-inner surface-card-interactive group relative flex h-full flex-col overflow-hidden rounded-[22px] p-3.5"
      >
        {/* Subtle specular crystal reflection following pointer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[22px] transition-opacity duration-200"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${tilt.gx}% ${tilt.gy}%, rgba(38, 139, 255, 0.14), transparent 65%)`,
          }}
        />

        {/* Product Image Frame */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#1769f5]/10 bg-white">
          <Link href={`/products/${part.id}`} className="block h-full w-full">
            <img
              src={part.imageUrl}
              alt={part.nameFa}
              loading="lazy"
              className="h-full w-full object-contain p-2.5 transition-transform duration-300 ease-out group-hover:scale-[1.06]"
            />
          </Link>

          {hasDiscount && (
            <span className="tabular-nums pointer-events-none absolute start-2.5 top-2.5 rounded-xl bg-[#1769f5] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
              {toPersianDigits(part.discountPercent)}٪ تخفیف
            </span>
          )}

          {rank !== undefined && !hasDiscount && (
            <span className="tabular-nums pointer-events-none absolute start-2.5 top-2.5 rounded-xl border border-[#1769f5]/25 bg-[#eaf4ff] px-2 py-0.5 text-[11px] font-bold text-[#13294b]">
              رتبه {toPersianDigits(rank)}
            </span>
          )}

          {/* Wishlist Toggle */}
          <button
            type="button"
            onClick={handleToggleFav}
            aria-label={fav ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
            className={`absolute end-2.5 top-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border backdrop-blur-md transition-all active:scale-95 ${
              fav
                ? "border-rose-200 bg-rose-50/95 text-rose-500"
                : "border-[#1769f5]/15 bg-white/88 text-[#5b7294] hover:border-[#1769f5]/40 hover:text-[#1769f5]"
            }`}
          >
            <Heart className={`h-4 w-4 ${fav ? "fill-rose-500" : ""}`} />
          </button>

          {!purchasable && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[2px]">
              <span className="rounded-xl border border-slate-300 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-[#3b5275] shadow-sm">
                {isManualUnavailable ? "ناموجود (توقف فروش)" : "اتمام موجودی انبار"}
              </span>
            </div>
          )}
        </div>

        {/* Body Details */}
        <div className="relative z-10 mt-3 flex flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex truncate rounded-lg bg-[#eaf4ff] px-2 py-0.5 font-semibold text-[#1769f5]">
              {showCar && part.carNameFa ? part.carNameFa : CATEGORY_LABELS[part.category]}
            </span>
            <span className="truncate text-[#5b7294]">
              {part.side && part.side !== "—" ? `سمت: ${part.side}` : CATEGORY_LABELS[part.category]}
            </span>
          </div>

          <Link href={`/products/${part.id}`} className="mt-2">
            <h3 className="line-clamp-2 text-sm font-extrabold leading-6 text-[#13294b] transition-colors hover:text-[#1769f5]">
              {part.nameFa}
            </h3>
          </Link>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
            <span className="tabular-nums font-mono text-[10.5px] text-[#5b7294]" dir="ltr">
              {part.sku}
            </span>

            {purchasable ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                  part.stockCount <= 4
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                <Check className="h-3 w-3" />
                {part.stockCount <= 4
                  ? `تنها ${formatNumberFa(part.stockCount)} عدد`
                  : "موجود"}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-[#5b7294]">
                {isZeroStock ? "تعداد صفر" : "ناموجود"}
              </span>
            )}
          </div>

          {/* Pricing + Actions */}
          <div className="mt-auto pt-3.5">
            <div className="flex items-end justify-between gap-2 border-t border-[#1769f5]/10 pt-3">
              <div className="min-w-0">
                {hasDiscount && (
                  <div className="tabular-nums text-[11px] text-[#7c92b3] line-through">
                    {formatToman(part.priceToman)}
                  </div>
                )}
                <div className="tabular-nums text-[14px] font-extrabold text-[#13294b]">
                  {formatToman(part.finalPriceToman)}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href={`/products/${part.id}`}
                  aria-label={`جزئیات ${part.nameFa}`}
                  className="btn-outline flex h-9 w-9 items-center justify-center rounded-xl"
                >
                  <Eye className="h-4 w-4 text-[#1769f5]" />
                </Link>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!purchasable}
                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all ${
                    purchasable
                      ? "btn-primary"
                      : "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                  }`}
                  aria-label={`افزودن ${part.nameFa} به سبد خرید`}
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>خرید</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
