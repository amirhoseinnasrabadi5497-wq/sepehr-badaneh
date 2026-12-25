"use client";

import { useState } from "react";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import {
  AlertCircle,
  CarFront,
  Check,
  ChevronLeft,
  Clock,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { PartCard } from "./PartCard";
import { CartDrawer } from "./CartDrawer";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";
import { useToast } from "./ToastContext";
import {
  CATEGORY_LABELS,
  formatNumberFa,
  formatShortDateFa,
  formatToman,
  isPartPurchasable,
  toPersianDigits,
} from "@/lib/format";
import type { Car, Part, StoreSettings } from "@/lib/types";

interface ProductDetailClientProps {
  part: Part;
  compatibleCars: Car[];
  related: Part[];
  settings: StoreSettings;
}

export function ProductDetailClient({
  part,
  compatibleCars,
  related,
  settings,
}: ProductDetailClientProps) {
  const { addItem, setOpen } = useCart();
  const { has, toggle } = useWishlist();
  const { toast } = useToast();

  // Only show real product gallery images + clearly separated vehicle reference thumbnails if gallery has 1 image
  const galleryItems = part.galleryUrls.length > 0 ? part.galleryUrls : [part.imageUrl];
  const [activeImg, setActiveImg] = useState(galleryItems[0]);
  const [qty, setQty] = useState(1);

  const purchasable = isPartPurchasable(part);
  const isManualUnavailable = !part.isAvailable;
  const isZeroStock = part.isAvailable && part.stockCount <= 0;
  const hasDiscount = part.discountAmountToman > 0 || part.discountPercent > 0;
  const fav = has(part.id);

  function handleAddToCart() {
    if (!purchasable) return;
    const ok = addItem(part, qty);
    if (ok) {
      toast(`${formatNumberFa(qty)} عدد «${part.nameFa}» به سبد اضافه شد`);
      setOpen(true);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-[#13294b]">
        <Navbar announcementText={settings.announcementText} />

        <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
          {/* Breadcrumb */}
          <nav
            aria-label="مسیر صفحه"
            className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#5b7294]"
          >
            <Link href="/" className="hover:text-[#1769f5]">
              صفحه اصلی
            </Link>
            <ChevronLeft className="h-3.5 w-3.5" />
            <Link href="/products" className="hover:text-[#1769f5]">
              محصولات
            </Link>
            <ChevronLeft className="h-3.5 w-3.5" />
            <Link
              href={`/products?category=${part.category}`}
              className="hover:text-[#1769f5]"
            >
              {CATEGORY_LABELS[part.category]}
            </Link>
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="font-bold text-[#13294b]">{part.nameFa}</span>
          </nav>

          {/* Main Product Split */}
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Gallery Column */}
            <div className="lg:col-span-6">
              <div className="liquid-glass-strong overflow-hidden rounded-[28px] p-4">
                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1769f5]/10 bg-white">
                  <img
                    src={activeImg}
                    alt={part.nameFa}
                    className="h-full w-full object-contain p-4 transition-transform duration-300 hover:scale-105"
                  />
                  {hasDiscount && (
                    <span className="tabular-nums absolute start-3 top-3 rounded-xl bg-[#1769f5] px-3 py-1 text-xs font-bold text-white shadow-sm">
                      {toPersianDigits(part.discountPercent)}٪ تخفیف
                    </span>
                  )}
                </div>

                {/* Thumbnails */}
                {galleryItems.length > 1 && (
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {galleryItems.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setActiveImg(url)}
                        className={`h-16 w-16 cursor-pointer overflow-hidden rounded-xl border-2 bg-white p-1 transition-all ${
                          activeImg === url
                            ? "border-[#1769f5] shadow-sm"
                            : "border-slate-200 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={url}
                          alt={`تصویر ${toPersianDigits(idx + 1)}`}
                          className="h-full w-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                )}

                <p className="mt-3 text-center text-[11px] text-[#5b7294]">
                  تصویر کاتالوگی نمونه نمایشی — پیش از سفارش واقعی اصالت و رنگ باید با فروشنده تأیید شود.
                </p>
              </div>
            </div>

            {/* Product Details & Buy Box */}
            <div className="lg:col-span-6">
              <div className="liquid-glass-strong rounded-[28px] p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-xl bg-[#eaf4ff] px-3 py-1 text-xs font-bold text-[#1769f5]">
                    {CATEGORY_LABELS[part.category]}
                  </span>
                  <span className="tabular-nums font-mono text-xs text-[#5b7294]" dir="ltr">
                    SKU: {part.sku}
                  </span>
                </div>

                <h1 className="mt-4 text-2xl font-extrabold leading-[1.4] text-[#13294b] sm:text-3xl">
                  {part.nameFa}
                </h1>

                <p className="mt-3 text-sm leading-7 text-[#3b5275]">
                  {part.description || "قطعه بدنه نمایشی جهت بررسی ساختار کاتالوگ سپهر بدنه."}
                </p>

                {/* Explicit Vehicle Compatibility */}
                <div className="mt-5 rounded-2xl border border-[#1769f5]/15 bg-[#eaf4ff]/55 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[#13294b]">
                    <CarFront className="h-4 w-4 text-[#1769f5]" />
                    <span>خودروهای سازگار ثبت‌شده</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {compatibleCars.length > 0 ? (
                      compatibleCars.map((car) => (
                        <Link
                          key={car.id}
                          href={`/products?car=${car.slug}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#1769f5]/20 bg-white px-3 py-1.5 text-xs font-bold text-[#13294b] hover:border-[#1769f5] hover:text-[#1769f5]"
                        >
                          <img
                            src={car.imageUrl}
                            alt={car.nameFa}
                            className="h-5 w-8 rounded object-cover"
                          />
                          <span>{car.nameFa}</span>
                        </Link>
                      ))
                    ) : (
                      <span className="text-xs text-[#5b7294]">{part.carNameFa}</span>
                    )}
                  </div>
                </div>

                {/* Price Block */}
                <div className="mt-5 rounded-2xl border border-[#1769f5]/14 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      {hasDiscount && (
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums text-sm text-[#7c92b3] line-through">
                            {formatToman(part.priceToman)}
                          </span>
                          <span className="rounded-lg bg-[#1769f5]/10 px-2 py-0.5 text-[11px] font-bold text-[#1769f5]">
                            {toPersianDigits(part.discountPercent)}٪ تخفیف
                          </span>
                        </div>
                      )}
                      <div className="tabular-nums mt-1 text-2xl font-extrabold text-[#13294b]">
                        {formatToman(part.finalPriceToman)}
                      </div>
                    </div>

                    {purchasable ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                        <Check className="h-4 w-4" />
                        <span>
                          موجود ({formatNumberFa(part.stockCount)} عدد نمایشی)
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">
                        <AlertCircle className="h-4 w-4" />
                        <span>
                          {isManualUnavailable
                            ? "ناموجود (توقف فروش)"
                            : "اتمام موجودی انبار (تعداد ۰)"}
                        </span>
                      </span>
                    )}
                  </div>

                  {part.discountExpiresAt && (
                    <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-[#1769f5]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {part.discountCampaignTitle ? `${part.discountCampaignTitle} · ` : ""}
                        اعتبار تا {formatShortDateFa(part.discountExpiresAt)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Quantity & Buy Actions */}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#1769f5]/20 bg-white p-1">
                    <button
                      type="button"
                      disabled={!purchasable || qty <= 1}
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#13294b] hover:bg-[#eaf4ff] disabled:opacity-35"
                      aria-label="کاهش تعداد"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="tabular-nums min-w-8 text-center text-sm font-extrabold">
                      {toPersianDigits(qty)}
                    </span>
                    <button
                      type="button"
                      disabled={!purchasable || qty >= Math.min(20, part.stockCount)}
                      onClick={() => setQty((q) => Math.min(20, part.stockCount, q + 1))}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#13294b] hover:bg-[#eaf4ff] disabled:opacity-35"
                      aria-label="افزایش تعداد"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={!purchasable}
                    className={`inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold ${
                      purchasable
                        ? "btn-primary"
                        : "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                    }`}
                  >
                    <ShoppingCart className="h-4 w-4" />
                    <span>
                      {purchasable
                        ? "افزودن به سبد خرید"
                        : isZeroStock
                        ? "موجودی صفر است"
                        : "فعلاً قابل خرید نیست"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const added = toggle(part.id);
                      toast(
                        added ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد",
                        "info"
                      );
                    }}
                    aria-label="افزودن به علاقه‌مندی‌ها"
                    className={`btn-outline flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl ${
                      fav ? "border-rose-200 bg-rose-50 text-rose-500" : ""
                    }`}
                  >
                    <Heart className={`h-5 w-5 ${fav ? "fill-rose-500" : ""}`} />
                  </button>
                </div>

                {/* Quick Guarantees */}
                <div className="mt-5 grid grid-cols-1 gap-2.5 text-xs text-[#3b5275] sm:grid-cols-2">
                  <div className="flex items-center gap-2 rounded-xl bg-[#f5f9ff] p-3">
                    <Truck className="h-4 w-4 shrink-0 text-[#1769f5]" />
                    <span>امکان ارسال با باربری تخصصی یا تیپاکس</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl bg-[#f5f9ff] p-3">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#1769f5]" />
                    <span>نمایش صریح سمت و سازگاری قطعه</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Technical Specifications */}
          <section className="liquid-glass mt-8 rounded-[26px] p-6">
            <h2 className="mb-4 text-lg font-extrabold text-[#13294b]">مشخصات فنی قطعه</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["کد فنی (SKU)", part.sku, true],
                ["دسته‌بندی", CATEGORY_LABELS[part.category], false],
                ["سمت نصب", part.side || "—", false],
                ["وضعیت رنگ", part.colorStatus || "—", false],
                ["جنس / توضیح فنی", part.materialNote || "—", false],
                ["منبع / برچسب کاتالوگ", part.brandOrigin || "نمونه نمایشی", false],
                [
                  "وزن تقریبی",
                  part.weightKg > 0 ? `${toPersianDigits(part.weightKg)} کیلوگرم` : "ثبت‌نشده",
                  false,
                ],
                [
                  "خودروهای سازگار",
                  compatibleCars.map((c) => c.nameFa).join("، ") || part.carNameFa || "—",
                  false,
                ],
              ].map(([label, val, ltr]) => (
                <div
                  key={String(label)}
                  className="rounded-2xl border border-[#1769f5]/12 bg-white px-4 py-3"
                >
                  <div className="text-[11px] font-semibold text-[#5b7294]">{label}</div>
                  <div
                    dir={ltr ? "ltr" : "rtl"}
                    className={`mt-0.5 text-sm font-bold text-[#13294b] ${ltr ? "text-end font-mono" : ""}`}
                  >
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Related Products */}
          {related.length > 0 && (
            <section className="mt-12">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-[#13294b]">محصولات مرتبط</h2>
                <Link
                  href={`/products?category=${part.category}`}
                  className="text-xs font-bold text-[#1769f5] hover:underline"
                >
                  مشاهده بیشتر
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {related.map((item) => (
                  <PartCard key={item.id} part={item} />
                ))}
              </div>
            </section>
          )}
        </main>

        <Footer
          contactPhone={settings.contactPhone}
          contactAddress={settings.contactAddress}
          contactHours={settings.contactHours}
        />
        <CartDrawer />
      </div>
    </MotionConfig>
  );
}
