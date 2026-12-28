"use client";

import Link from "next/link";
import { Heart, ShoppingCart, Star } from "lucide-react";
import { useCart } from "./CartContext";
import { useToast } from "./ToastContext";
import { useWishlist } from "./WishlistContext";
import {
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
  compact?: boolean;
}

function getDemoRating(id: number): string {
  const scores = ["۴.۹", "۴.۸", "۴.۷", "۴.۶", "۴.۸", "۴.۵"];
  return scores[Math.abs(id) % scores.length] ?? "۴.۷";
}

export function PartCard({ part, showCar = true, compact = false }: PartCardProps) {
  const { addItem } = useCart();
  const { has, toggle } = useWishlist();
  const { toast } = useToast();

  const purchasable = isPartPurchasable(part);
  const isManualUnavailable = !part.isAvailable;
  const hasDiscount = part.discountAmountToman > 0 || part.discountPercent > 0;
  const fav = has(part.id);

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
    <article className="surface-card-interactive group relative flex h-full flex-col overflow-hidden rounded-2xl p-2.5 sm:p-3 hover:-translate-y-1">
      {/* Studio Isolated Product Stage */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-gradient-to-b from-[#FFFFFF] via-[#F8FBFF] to-[#EDF4FB]">
        <Link href={`/products/${part.id}`} className="relative block h-full w-full">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 bottom-2 h-3 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.16),transparent_72%)]"
          />
          <img
            src={part.imageUrl}
            alt={part.nameFa}
            loading="lazy"
            className="part-cutout relative z-10 h-full w-full object-contain p-2.5 transition-transform duration-300 ease-out group-hover:scale-105"
          />
        </Link>

        {/* Top-right (RTL start) Orange Discount Pill Badge */}
        {hasDiscount && (
          <span className="badge-discount-orange tabular-nums pointer-events-none absolute start-2 top-2 z-20 rounded-full px-2 py-0.5 text-[10px] font-bold">
            {compact ? "تخفیف ویژه" : `${toPersianDigits(part.discountPercent)}٪ تخفیف`}
          </span>
        )}

        {/* Top-left (RTL end) Wishlist Heart */}
        <button
          type="button"
          onClick={handleToggleFav}
          aria-label={fav ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
          className={`absolute end-2 top-2 z-20 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-all active:scale-95 ${
            fav
              ? "border-rose-200 bg-rose-50/95 text-rose-500"
              : "border-white/90 bg-white/80 text-[#64748B] hover:text-[#2563EB]"
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${fav ? "fill-rose-500" : ""}`} />
        </button>

        {!purchasable && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/75 backdrop-blur-[2px]">
            <span className="rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#475569] shadow-sm">
              {isManualUnavailable ? "توقف فروش" : "اتمام موجودی"}
            </span>
          </div>
        )}
      </div>

      {/* Product Copy & Pricing */}
      <div className="mt-2.5 flex flex-1 flex-col">
        {!compact && (
          <div className="mb-1 flex items-center justify-between gap-1.5 text-[10.5px]">
            <span className="truncate rounded-md bg-[#EDF4FB] px-1.5 py-0.5 font-semibold text-[#2563EB]">
              {showCar && part.carNameFa ? part.carNameFa : part.brandOrigin}
            </span>
            <span className="tabular-nums font-mono text-[10px] text-[#64748B]" dir="ltr">
              {part.sku}
            </span>
          </div>
        )}

        <Link href={`/products/${part.id}`}>
          <h3
            className={`line-clamp-2 font-bold leading-5 text-[#0F172A] transition-colors hover:text-[#2563EB] ${
              compact ? "min-h-[2.5rem] text-[12px]" : "min-h-[2.7rem] text-[13px]"
            }`}
          >
            {part.nameFa}
          </h3>
        </Link>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {hasDiscount && !compact && (
              <div className="tabular-nums text-[10.5px] text-[#64748B] line-through">
                {formatToman(part.priceToman)}
              </div>
            )}
            <div
              className={`tabular-nums font-extrabold text-[#2563EB] ${
                compact ? "text-[12px]" : "text-[13.5px]"
              }`}
            >
              {formatToman(part.finalPriceToman)}
            </div>
          </div>

          <span
            className="tabular-nums inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[#475569]"
            title="امتیاز نمایشی"
          >
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            <span>{getDemoRating(part.id)}</span>
          </span>
        </div>

        {!compact && purchasable && part.stockCount <= 4 && (
          <div className="mt-1 text-[10px] font-semibold text-amber-700">
            تنها {formatNumberFa(part.stockCount)} عدد باقی مانده
          </div>
        )}

        <button
          type="button"
          onClick={handleAdd}
          disabled={!purchasable}
          className={`mt-auto inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-[11.5px] font-bold transition-all ${
            compact ? "mt-2.5" : "mt-3"
          } ${
            purchasable
              ? "btn-primary"
              : "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
          }`}
          aria-label={`افزودن ${part.nameFa} به سبد خرید`}
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          <span>{purchasable ? "افزودن به سبد" : "ناموجود"}</span>
        </button>
      </div>
    </article>
  );
}
