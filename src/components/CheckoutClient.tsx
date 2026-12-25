"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Phone,
  ShieldAlert,
  ShoppingCart,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import {
  CustomerOtpAuthCard,
  type AuthenticatedCustomer,
} from "./CustomerOtpAuthCard";
import { useCart } from "./CartContext";
import { useToast } from "./ToastContext";
import {
  IRAN_PROVINCES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SHIPPING_METHOD_LABELS,
  formatNumberFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import type { PaymentMethod, PaymentStatus, ShippingMethod, StoreSettings } from "@/lib/types";

export function CheckoutClient({ settings }: { settings: StoreSettings }) {
  const { items, removeItem, clearCart, subtotalToman, discountToman, totalToman } = useCart();
  const { toast } = useToast();

  const [customer, setCustomer] = useState<AuthenticatedCustomer | null>(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [smsConfigured, setSmsConfigured] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [customerName, setCustomerName] = useState("");
  const [province, setProvince] = useState("تهران");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>("barbari");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online_demo");

  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptPreview, setReceiptPreview] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{
    trackingCode: string;
    totalToman: number;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
  } | null>(null);

  useEffect(() => {
    fetch("/api/auth/customer/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setSmsConfigured(Boolean(d.smsConfigured));
        if (d.customer) {
          setCustomer(d.customer);
          setCsrfToken(String(d.csrfToken ?? ""));
          setCustomerName(d.customer.fullName || "");
          const defAddr = d.customer.addresses?.[0];
          if (defAddr) {
            setProvince(defAddr.province || "تهران");
            setCity(defAddr.city || "");
            setAddress(defAddr.address || "");
            setPostalCode(defAddr.postalCode || "");
          }
        }
      })
      .finally(() => setLoadingAuth(false));
  }, []);

  useEffect(() => {
    if (!gatewayModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) setGatewayModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [gatewayModalOpen, submitting]);

  function handleAuthenticated(nextCustomer: AuthenticatedCustomer, nextCsrf: string) {
    setCustomer(nextCustomer);
    setCsrfToken(nextCsrf);
    if (!customerName) setCustomerName(nextCustomer.fullName || "");
    const defAddr = nextCustomer.addresses?.[0];
    if (defAddr && !address) {
      setProvince(defAddr.province || "تهران");
      setCity(defAddr.city || "");
      setAddress(defAddr.address || "");
      setPostalCode(defAddr.postalCode || "");
    }
    setError("");
    toast("شماره موبایل شما تأیید شد");
  }

  async function handleReceiptFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !customer) return;
    setUploadingReceipt(true);
    setError("");
    const localUrl = URL.createObjectURL(file);
    setReceiptPreview(localUrl);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/orders/upload-receipt", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body: fd,
      });
      const data = await res.json();
      if (res.status === 401) {
        setCustomer(null);
        setCsrfToken("");
        setReceiptPreview("");
        setError("نشست شما منقضی شده است. لطفاً دوباره شماره موبایل خود را تأیید کنید.");
        return;
      }
      if (!res.ok) {
        setError(data.error || "بارگذاری رسید انجام نشد");
        setReceiptPreview("");
        return;
      }
      setReceiptUrl(data.receiptImageUrl);
      toast("تصویر رسید آزمایشی بارگذاری شد");
    } catch {
      setError("خطا در بارگذاری رسید");
    } finally {
      setUploadingReceipt(false);
    }
  }

  async function finalizeOrder(simulatePaid: boolean) {
    if (!customer) {
      setError("برای ثبت نهایی سفارش ابتدا شماره موبایل خود را تأیید کنید.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          customerName,
          province,
          city,
          postalCode,
          address,
          note,
          shippingMethod,
          paymentMethod,
          simulatePaid,
          receiptImageUrl: paymentMethod === "card_to_card" ? receiptUrl : "",
          items: items.map((i) => ({ partId: i.partId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setCustomer(null);
        setCsrfToken("");
        setGatewayModalOpen(false);
        setError("نشست شما منقضی شده است. لطفاً دوباره وارد شوید.");
        return;
      }
      if (!res.ok) {
        setError(data.error || "ثبت سفارش ناموفق بود");
        setGatewayModalOpen(false);
        return;
      }
      setGatewayModalOpen(false);
      clearCart();
      setDone(data.order);
      toast("سفارش نمایشی با موفقیت ثبت شد");
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmitForm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!customer || items.length === 0) return;
    if (paymentMethod === "online_demo") {
      setGatewayModalOpen(true);
      return;
    }
    void finalizeOrder(false);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-[#13294b]">
        <Navbar announcementText={settings.announcementText} />

        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-[#13294b] sm:text-3xl">
                تکمیل خرید و ثبت سفارش
              </h1>
              <p className="mt-1 text-xs text-[#5b7294] sm:text-sm">
                ثبت نهایی سفارش نیازمند تأیید شماره موبایل (OTP) است. فرآیند پرداخت
                در این نسخه همچنان آزمایشی و شبیه‌سازی‌شده است.
              </p>
            </div>
          </div>

          {done ? (
            <div className="liquid-glass-strong mx-auto max-w-xl rounded-[28px] p-8 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-extrabold text-[#13294b]">
                سفارش نمایشی ثبت شد
              </h2>
              <p className="mt-2 text-xs leading-6 text-[#5b7294]">
                توجه: هیچ پرداخت بانکی واقعی انجام نشده است. این سفارش به حساب
                تأییدشده شما متصل شد و در پنل مدیریت فروشنده نیز ثبت شده است.
              </p>

              <div className="mt-6 space-y-2.5 rounded-2xl border border-[#1769f5]/15 bg-[#f5f9ff] p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#5b7294]">کد پیگیری:</span>
                  <span className="font-mono font-extrabold text-[#1769f5]" dir="ltr">
                    {done.trackingCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5b7294]">روش پرداخت:</span>
                  <span className="font-bold">{PAYMENT_METHOD_LABELS[done.paymentMethod]}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5b7294]">وضعیت پرداخت:</span>
                  <span className="font-bold text-[#1769f5]">
                    {PAYMENT_STATUS_LABELS[done.paymentStatus]}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#1769f5]/12 pt-2 text-sm font-extrabold">
                  <span>مبلغ نهایی:</span>
                  <span className="tabular-nums text-[#13294b]">
                    {formatToman(done.totalToman)}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/products" className="btn-primary rounded-xl px-6 py-3 text-xs font-bold">
                  بازگشت به کاتالوگ
                </Link>
                <Link href="/account?tab=orders" className="btn-outline rounded-xl px-6 py-3 text-xs font-bold">
                  مشاهده سفارش در حساب کاربری
                </Link>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="liquid-glass mx-auto max-w-lg rounded-[28px] p-12 text-center">
              <ShoppingCart className="mx-auto mb-3 h-10 w-10 text-[#1769f5]/50" />
              <h2 className="text-base font-extrabold text-[#13294b]">
                سبد خرید شما خالی است
              </h2>
              <p className="mt-1 text-xs text-[#5b7294]">
                پیش از تکمیل خرید حداقل یک قطعه موجود به سبد اضافه کنید.
              </p>
              <Link href="/products" className="btn-primary mt-5 inline-flex rounded-xl px-6 py-3 text-xs font-bold">
                مشاهده محصولات
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Column: OTP Gate OR Checkout Form */}
              <div className="space-y-5 lg:col-span-7">
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {!loadingAuth && !customer && (
                  <CustomerOtpAuthCard
                    compact
                    smsConfigured={smsConfigured}
                    heading="تأیید شماره موبایل پیش از ثبت سفارش"
                    subtitle="برای حفظ امنیت سفارش‌ها و پیگیری مطمئن، ابتدا شماره موبایل خود را با کد پیامکی تأیید کنید."
                    onAuthenticated={handleAuthenticated}
                  />
                )}

                {customer && (
                  <form id="checkout-form" onSubmit={handleSubmitForm} className="space-y-5">
                    {/* Verified identity pill */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>حساب تأییدشده برای ثبت سفارش</span>
                      </span>
                      <span dir="ltr" className="font-mono font-bold text-[#13294b]">
                        {customer.phone}
                      </span>
                    </div>

                    {/* Shipping Details */}
                    <div className="liquid-glass-strong rounded-[26px] p-5 sm:p-6">
                      <h2 className="mb-4 text-base font-extrabold text-[#13294b]">
                        ۱. مشخصات تحویل‌گیرنده و نشانی
                      </h2>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                            نام و نام خانوادگی
                          </label>
                          <input
                            required
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="مثال: علی محمدی"
                            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                            شماره موبایل (ثبت‌شده روی حساب)
                          </label>
                          <input
                            dir="ltr"
                            readOnly
                            value={customer.phone}
                            className="surface-input w-full cursor-not-allowed rounded-xl bg-[#f5f9ff] px-3.5 py-2.5 font-mono text-sm text-[#3b5275]"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                            استان
                          </label>
                          <select
                            value={province}
                            onChange={(e) => setProvince(e.target.value)}
                            className="surface-input w-full cursor-pointer rounded-xl px-3.5 py-2.5 text-sm"
                          >
                            {IRAN_PROVINCES.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                            شهر
                          </label>
                          <input
                            required
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="نام شهر"
                            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                            نشانی کامل
                          </label>
                          <textarea
                            required
                            rows={3}
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="خیابان، کوچه، پلاک، واحد یا آدرس صافکاری"
                            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                            کد پستی (۱۰ رقمی)
                          </label>
                          <input
                            dir="ltr"
                            maxLength={10}
                            value={postalCode}
                            onChange={(e) => setPostalCode(e.target.value)}
                            placeholder="1234567890"
                            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
                            یادداشت سفارش (اختیاری)
                          </label>
                          <input
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="کد رنگ یا ساعت تحویل"
                            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Shipping Method */}
                    <div className="liquid-glass-strong rounded-[26px] p-5 sm:p-6">
                      <div className="mb-4 flex items-center gap-2">
                        <Truck className="h-4.5 w-4.5 text-[#1769f5]" />
                        <h2 className="text-base font-extrabold text-[#13294b]">
                          ۲. هماهنگی ارسال
                        </h2>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {(Object.entries(SHIPPING_METHOD_LABELS) as [ShippingMethod, string][]).map(
                          ([val, lbl]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setShippingMethod(val)}
                              className={`cursor-pointer rounded-2xl border p-3.5 text-start text-xs font-bold transition-all ${
                                shippingMethod === val
                                  ? "border-[#1769f5] bg-[#eaf4ff] text-[#13294b] shadow-sm"
                                  : "border-[#1769f5]/14 bg-white text-[#3b5275] hover:border-[#1769f5]/35"
                              }`}
                            >
                              {lbl}
                            </button>
                          )
                        )}
                      </div>
                      <p className="mt-3 text-[11px] text-[#5b7294]">{settings.shippingNote}</p>
                    </div>

                    {/* Payment Method */}
                    <div className="liquid-glass-strong rounded-[26px] p-5 sm:p-6">
                      <div className="mb-4 flex items-center gap-2">
                        <CreditCard className="h-4.5 w-4.5 text-[#1769f5]" />
                        <h2 className="text-base font-extrabold text-[#13294b]">
                          ۳. انتخاب روش پرداخت (نمایشی)
                        </h2>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-3">
                        {(
                          [
                            ["online_demo", "درگاه آنلاین (شبیه‌سازی)", <CreditCard key="c" className="h-4 w-4" />],
                            ["card_to_card", "کارت‌به‌کارت", <Upload key="u" className="h-4 w-4" />],
                            ["phone", "سفارش تلفنی", <Phone key="p" className="h-4 w-4" />],
                          ] as const
                        ).map(([val, lbl, icon]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setPaymentMethod(val)}
                            className={`flex cursor-pointer flex-col items-start gap-2 rounded-2xl border p-3.5 text-start text-xs font-bold transition-all ${
                              paymentMethod === val
                                ? "border-[#1769f5] bg-[#eaf4ff] text-[#13294b] shadow-sm"
                                : "border-[#1769f5]/14 bg-white text-[#3b5275] hover:border-[#1769f5]/35"
                            }`}
                          >
                            <span className="text-[#1769f5]">{icon}</span>
                            <span>{lbl}</span>
                          </button>
                        ))}
                      </div>

                      {paymentMethod === "online_demo" && (
                        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-[#1769f5]/20 bg-[#eaf4ff]/65 p-4 text-xs text-[#13294b]">
                          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#1769f5]" />
                          <p>
                            پس از کلیک روی «ثبت سفارش»، پنجره شبیه‌سازی درگاه بانکی
                            باز می‌شود تا بتوانید نتیجه موفق یا انصراف را آزمایش کنید.
                            هیچ وجهی کسر نمی‌شود.
                          </p>
                        </div>
                      )}

                      {paymentMethod === "card_to_card" && (
                        <div className="mt-4 space-y-3 rounded-2xl border border-[#1769f5]/16 bg-[#f5f9ff] p-4 text-xs">
                          <p className="font-bold text-[#13294b]">
                            اطلاعات کارت نمونه (صرفاً آزمایشی — وجهی واریز نکنید):
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1769f5]/12 bg-white p-3">
                            <span className="font-mono font-extrabold text-[#1769f5]" dir="ltr">
                              {toPersianDigits(settings.cardNumberDemo)}
                            </span>
                            <span className="font-semibold text-[#3b5275]">
                              {settings.cardHolderDemo}
                            </span>
                          </div>

                          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#1769f5]/30 bg-white px-4 py-5 text-center transition-colors hover:bg-[#eaf4ff]/40">
                            <Upload className="mb-2 h-5 w-5 text-[#1769f5]" />
                            <span className="font-bold text-[#13294b]">
                              {uploadingReceipt
                                ? "در حال بارگذاری تصویر رسید..."
                                : receiptUrl
                                  ? "رسید آزمایشی بارگذاری شد (تغییر تصویر)"
                                  : "بارگذاری تصویر رسید آزمایشی (اختیاری)"}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleReceiptFile}
                              className="sr-only"
                            />
                          </label>
                          {receiptPreview && (
                            <img
                              src={receiptPreview}
                              alt="پیش‌نمایش رسید"
                              className="h-28 rounded-xl border border-blue-100 bg-white object-contain p-1"
                            />
                          )}
                        </div>
                      )}

                      {paymentMethod === "phone" && (
                        <div className="mt-4 space-y-2.5 rounded-2xl border border-[#1769f5]/16 bg-[#f5f9ff] p-4 text-xs">
                          <p className="text-[#3b5275]">
                            سفارش شما با وضعیت «در انتظار تماس هماهنگی» ثبت می‌شود.
                            شماره پشتیبانی نمایشی:
                          </p>
                          <a
                            href={`tel:${settings.contactPhone.replace(/[^\d+]/g, "")}`}
                            className="btn-outline inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold text-[#1769f5]"
                            dir="ltr"
                          >
                            <Phone className="h-4 w-4" />
                            <span>{toPersianDigits(settings.contactPhone)}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </form>
                )}
              </div>

              {/* Order Summary Column */}
              <div className="lg:col-span-5">
                <div className="liquid-glass-strong sticky top-28 rounded-[26px] p-5 sm:p-6">
                  <h2 className="mb-4 text-base font-extrabold text-[#13294b]">
                    خلاصه سفارش ({formatNumberFa(items.reduce((s, i) => s + i.quantity, 0))} عدد)
                  </h2>

                  <div className="max-h-80 space-y-3 overflow-y-auto pe-1">
                    {items.map((item) => (
                      <div
                        key={item.partId}
                        className="flex items-center gap-3 rounded-2xl border border-[#1769f5]/10 bg-white p-2.5"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.nameFa}
                          className="h-14 w-14 shrink-0 rounded-xl bg-[#f5f9ff] object-contain p-1"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-1 text-xs font-bold text-[#13294b]">
                            {item.nameFa}
                          </p>
                          <p className="text-[11px] text-[#5b7294]">
                            {toPersianDigits(item.quantity)} × {formatToman(item.finalPriceToman)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.partId)}
                          aria-label={`حذف ${item.nameFa}`}
                          className="cursor-pointer rounded-lg p-1.5 text-[#7c92b3] hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 space-y-2 border-t border-[#1769f5]/12 pt-4 text-xs">
                    <div className="flex justify-between text-[#3b5275]">
                      <span>جمع کل قبل از تخفیف</span>
                      <span className="tabular-nums font-semibold">
                        {formatToman(subtotalToman)}
                      </span>
                    </div>
                    {discountToman > 0 && (
                      <div className="flex justify-between font-bold text-emerald-700">
                        <span>تخفیف</span>
                        <span className="tabular-nums">− {formatToman(discountToman)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#5b7294]">
                      <span>هزینه ارسال</span>
                      <span>پس‌کرایه / هماهنگی پس از ثبت</span>
                    </div>
                    <div className="flex justify-between border-t border-[#1769f5]/12 pt-2.5 text-base font-extrabold text-[#13294b]">
                      <span>مبلغ قابل پرداخت</span>
                      <span className="tabular-nums text-[#1769f5]">
                        {formatToman(totalToman)}
                      </span>
                    </div>
                  </div>

                  <button
                    type={customer ? "submit" : "button"}
                    form={customer ? "checkout-form" : undefined}
                    disabled={!customer || submitting || uploadingReceipt}
                    className="btn-primary mt-5 w-full cursor-pointer rounded-2xl py-3.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {!customer
                      ? "ابتدا شماره موبایل خود را تأیید کنید"
                      : submitting
                        ? "در حال ثبت سفارش..."
                        : paymentMethod === "online_demo"
                          ? "ادامه به درگاه شبیه‌سازی‌شده"
                          : "تأیید و ثبت سفارش نمایشی"}
                  </button>
                  <p className="mt-2.5 text-center text-[11px] text-[#5b7294]">
                    قیمت نهایی، مالکیت حساب و موجودی در سرور بررسی می‌شوند.
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Simulated Online Payment Gateway Modal */}
        <AnimatePresence>
          {gatewayModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#13294b]/50 p-4 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="demo-gateway-title"
              onClick={() => !submitting && setGatewayModalOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-3xl border border-[#1769f5]/20 bg-white p-6 shadow-2xl"
              >
                <span className="inline-block rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  درگاه پرداخت آزمایشی (شبیه‌سازی)
                </span>
                <h3 id="demo-gateway-title" className="mt-3 text-lg font-extrabold text-[#13294b]">
                  نتیجه پرداخت آزمایشی را انتخاب کنید
                </h3>
                <p className="mt-2 text-xs leading-6 text-[#5b7294]">
                  هیچ اطلاعات کارتی دریافت نمی‌شود و هیچ تراکنش واقعی انجام نخواهد شد.
                </p>
                <div className="mt-4 flex justify-between rounded-2xl bg-[#f5f9ff] p-3.5 text-sm font-extrabold">
                  <span>مبلغ نمایشی:</span>
                  <span className="tabular-nums text-[#1769f5]">{formatToman(totalToman)}</span>
                </div>
                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => finalizeOrder(true)}
                    className="btn-primary flex-1 cursor-pointer rounded-xl py-3 text-xs font-bold"
                  >
                    شبیه‌سازی پرداخت موفق
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => finalizeOrder(false)}
                    className="btn-outline cursor-pointer rounded-xl px-4 py-3 text-xs font-bold text-[#3b5275]"
                  >
                    ثبت در انتظار پرداخت
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setGatewayModalOpen(false)}
                  className="mt-3 w-full cursor-pointer text-center text-xs font-medium text-[#5b7294] hover:text-[#13294b]"
                >
                  بازگشت به فرم
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <Footer
          contactPhone={settings.contactPhone}
          contactAddress={settings.contactAddress}
          contactHours={settings.contactHours}
        />
      </div>
    </MotionConfig>
  );
}
