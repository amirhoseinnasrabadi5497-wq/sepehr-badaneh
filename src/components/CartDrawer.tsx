"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useCart } from "./CartContext";
import { formatNumberFa, formatToman, toPersianDigits } from "@/lib/format";

interface CartDrawerProps {
  onOrderCompleted?: () => void;
}

export function CartDrawer({ onOrderCompleted: _onOrderCompleted }: CartDrawerProps) {
  const {
    items,
    isOpen,
    setOpen,
    updateQty,
    removeItem,
    subtotalToman,
    discountToman,
    totalToman,
  } = useCart();

  void _onOrderCompleted;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, setOpen]);

  const hasUnavailable = items.some((i) => !i.isAvailable || i.stockCount <= 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cart-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[70] flex justify-end bg-[#13294b]/42 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="سبد خرید"
        >
          <motion.aside
            initial={{ x: -320, opacity: 0.85 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -320, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-s border-[#1769f5]/16 bg-white/95 backdrop-blur-xl shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1769f5]/12 bg-[#f5f9ff]/90 px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#13294b]">
                <ShoppingCart className="h-4.5 w-4.5 text-[#1769f5]" />
                <span>سبد خرید</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn-outline flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl"
                aria-label="بستن سبد خرید"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#eaf4ff] text-[#1769f5]">
                    <ShoppingCart className="h-7 w-7" />
                  </div>
                  <p className="text-sm font-extrabold text-[#13294b]">
                    سبد خرید شما خالی است
                  </p>
                  <p className="mt-1.5 text-xs text-[#5b7294]">
                    از کاتالوگ محصولات قطعات سازگار با خودروی خود را اضافه کنید.
                  </p>
                  <Link
                    href="/products"
                    onClick={() => setOpen(false)}
                    className="btn-primary mt-5 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold"
                  >
                    <span>مشاهده محصولات</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {hasUnavailable && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        برخی اقلام سبد در حال حاضر ناموجود شده‌اند. پیش از ادامه خرید
                        آن‌ها را حذف کنید.
                      </span>
                    </div>
                  )}

                  {items.map((item) => {
                    const blocked = !item.isAvailable || item.stockCount <= 0;
                    return (
                      <div
                        key={item.partId}
                        className="flex gap-3 rounded-2xl border border-[#1769f5]/12 bg-[#f5f9ff]/75 p-3"
                      >
                        <Link
                          href={`/products/${item.partId}`}
                          onClick={() => setOpen(false)}
                          className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#1769f5]/10 bg-white p-1"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.nameFa}
                            className="h-full w-full object-contain"
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/products/${item.partId}`}
                              onClick={() => setOpen(false)}
                              className="line-clamp-2 text-xs font-bold leading-5 text-[#13294b] hover:text-[#1769f5]"
                            >
                              {item.nameFa}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeItem(item.partId)}
                              className="cursor-pointer rounded-lg p-1 text-[#7c92b3] transition-colors hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`حذف ${item.nameFa}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#5b7294]">
                            {item.carNameFa} · <span dir="ltr">{item.sku}</span>
                          </div>
                          {blocked ? (
                            <p className="mt-1.5 text-[11px] font-bold text-rose-600">
                              در حال حاضر ناموجود
                            </p>
                          ) : (
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-1 rounded-lg border border-[#1769f5]/15 bg-white p-0.5">
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.partId, item.quantity - 1)}
                                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#13294b] hover:bg-[#eaf4ff]"
                                  aria-label="کاهش تعداد"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="tabular-nums min-w-5 text-center text-xs font-bold text-[#13294b]">
                                  {toPersianDigits(item.quantity)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.partId, item.quantity + 1)}
                                  disabled={item.quantity >= item.stockCount}
                                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#13294b] hover:bg-[#eaf4ff] disabled:opacity-35"
                                  aria-label="افزایش تعداد"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <span className="tabular-nums text-xs font-extrabold text-[#1769f5]">
                                {formatToman(item.finalPriceToman * item.quantity)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="space-y-3 border-t border-[#1769f5]/12 bg-[#f5f9ff] p-5">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#3b5275]">
                    <span>
                      جمع اقلام ({formatNumberFa(items.reduce((s, i) => s + i.quantity, 0))} عدد)
                    </span>
                    <span className="tabular-nums font-semibold">
                      {formatToman(subtotalToman)}
                    </span>
                  </div>
                  {discountToman > 0 && (
                    <div className="flex items-center justify-between font-bold text-emerald-700">
                      <span>تخفیف</span>
                      <span className="tabular-nums">− {formatToman(discountToman)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-[#1769f5]/12 pt-2 text-sm font-extrabold text-[#13294b]">
                    <span>مبلغ نهایی</span>
                    <span className="tabular-nums text-[#1769f5]">
                      {formatToman(totalToman)}
                    </span>
                  </div>
                </div>

                <Link
                  href="/checkout"
                  onClick={() => setOpen(false)}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold ${
                    hasUnavailable
                      ? "pointer-events-none bg-slate-200 text-slate-400"
                      : "btn-primary"
                  }`}
                >
                  <span>ادامه به تسویه‌حساب</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
