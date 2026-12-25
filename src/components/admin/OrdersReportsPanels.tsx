"use client";

import { useState } from "react";
import { BarChart3, Save, Users } from "lucide-react";
import { RevenueChart } from "./AdminCharts";
import type { FinancialReport } from "@/lib/catalog";
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SHIPPING_METHOD_LABELS,
  SHIPPING_STATUS_LABELS,
  formatDateFa,
  formatNumberFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import type {
  CustomerSummary,
  Order,
  OrderStatus,
  PaymentStatus,
  ShippingStatus,
  StoreSettings,
} from "@/lib/types";

export function OrdersPanel({
  orders,
  csrfToken,
  onOrderUpdated,
  toast,
}: {
  orders: Order[];
  csrfToken: string;
  onOrderUpdated: (id: number, patch: Partial<Order>) => void;
  toast: (msg: string, kind?: "success" | "error" | "info") => void;
}) {
  async function updateOrder(
    id: number,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus; shippingStatus?: ShippingStatus }
  ) {
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      toast("تغییر وضعیت سفارش ناموفق بود", "error");
      return;
    }
    onOrderUpdated(id, patch);
    toast("وضعیت سفارش بروزرسانی شد");
  }

  return (
    <div className="liquid-glass-strong rounded-[26px] p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-[#13294b]">
          مدیریت سفارش‌ها ({formatNumberFa(orders.length)})
        </h2>
        <span className="text-xs text-[#5b7294]">
          شامل سفارش‌های نمونه نمایشی و سفارش‌های ثبت‌شده در تسویه‌حساب
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-start text-xs">
          <thead>
            <tr className="border-b border-[#1769f5]/12 text-[#5b7294]">
              <th className="p-2.5 text-start">کد سفارش</th>
              <th className="p-2.5 text-start">مشتری</th>
              <th className="p-2.5 text-start">اقلام</th>
              <th className="p-2.5 text-start">مبلغ نهایی</th>
              <th className="p-2.5 text-start">روش پرداخت</th>
              <th className="p-2.5 text-start">وضعیت سفارش</th>
              <th className="p-2.5 text-start">وضعیت ارسال</th>
              <th className="p-2.5 text-start">تاریخ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1769f5]/10">
            {orders.map((o) => (
              <tr key={o.id} className="align-top hover:bg-[#eaf4ff]/35">
                <td className="p-2.5 font-mono font-extrabold text-[#1769f5]" dir="ltr">
                  {o.trackingCode}
                </td>
                <td className="p-2.5">
                  <div className="font-bold text-[#13294b]">{o.customerName}</div>
                  <div className="font-mono text-[11px] text-[#5b7294]" dir="ltr">
                    {o.customerPhone}
                  </div>
                  <div className="text-[11px] text-[#5b7294]">
                    {o.province ? `${o.province}، ` : ""}
                    {o.city}
                  </div>
                </td>
                <td className="p-2.5 max-w-[200px]">
                  {o.items.map((it) => (
                    <div key={it.id} className="truncate text-[#3b5275]">
                      {it.partName} × {toPersianDigits(it.quantity)}
                    </div>
                  ))}
                  {o.receiptImageUrl && (
                    <a
                      href={o.receiptImageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-[11px] font-bold text-[#1769f5] underline"
                    >
                      مشاهده رسید کارت‌به‌کارت
                    </a>
                  )}
                </td>
                <td className="tabular-nums p-2.5 font-extrabold text-[#13294b]">
                  {formatToman(o.totalToman)}
                  {o.discountToman > 0 && (
                    <div className="text-[10.5px] font-semibold text-emerald-700">
                      تخفیف: {formatToman(o.discountToman)}
                    </div>
                  )}
                </td>
                <td className="p-2.5">
                  <div className="font-semibold text-[#13294b]">
                    {PAYMENT_METHOD_LABELS[o.paymentMethod] ?? o.paymentMethod}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#5b7294]">
                    {PAYMENT_STATUS_LABELS[o.paymentStatus] ?? o.paymentStatus}
                  </div>
                </td>
                <td className="p-2.5">
                  <select
                    value={
                      o.status === "pending"
                        ? "registered"
                        : o.status === "confirmed"
                        ? "reviewing"
                        : o.status === "shipped"
                        ? "ready_to_ship"
                        : o.status
                    }
                    onChange={(e) =>
                      updateOrder(o.id, { status: e.target.value as OrderStatus })
                    }
                    className="surface-input cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-bold"
                  >
                    {ORDER_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-2.5">
                  <select
                    value={o.shippingStatus}
                    onChange={(e) =>
                      updateOrder(o.id, {
                        shippingStatus: e.target.value as ShippingStatus,
                      })
                    }
                    className="surface-input cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-semibold"
                  >
                    {(Object.entries(SHIPPING_STATUS_LABELS) as [ShippingStatus, string][]).map(
                      ([val, lbl]) => (
                        <option key={val} value={val}>
                          {lbl}
                        </option>
                      )
                    )}
                  </select>
                  <div className="mt-1 text-[10px] text-[#5b7294]">
                    {SHIPPING_METHOD_LABELS[o.shippingMethod] ?? o.shippingMethod}
                  </div>
                </td>
                <td className="p-2.5 whitespace-nowrap text-[11px] text-[#5b7294]">
                  {formatDateFa(o.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CustomersPanel({ customers }: { customers: CustomerSummary[] }) {
  return (
    <div className="liquid-glass-strong rounded-[26px] p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Users className="h-5 w-5 text-[#1769f5]" />
        <h2 className="text-lg font-extrabold text-[#13294b]">
          مدیریت مشتریان ({formatNumberFa(customers.length)})
        </h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-start text-xs">
          <thead>
            <tr className="border-b border-[#1769f5]/12 text-[#5b7294]">
              <th className="p-2.5 text-start">نام مشتری</th>
              <th className="p-2.5 text-start">موبایل</th>
              <th className="p-2.5 text-start">شهر</th>
              <th className="p-2.5 text-start">تعداد سفارش</th>
              <th className="p-2.5 text-start">مجموع خرید</th>
              <th className="p-2.5 text-start">آخرین فعالیت</th>
              <th className="p-2.5 text-start">وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1769f5]/10">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-[#eaf4ff]/35">
                <td className="p-2.5 font-bold text-[#13294b]">
                  {c.fullName}
                  {c.source === "account" && (
                    <span className="ms-2 rounded bg-[#eaf4ff] px-1.5 py-0.5 text-[10px] font-bold text-[#1769f5]">
                      حساب کاربری
                    </span>
                  )}
                </td>
                <td className="p-2.5 font-mono text-[#3b5275]" dir="ltr">
                  {c.phone}
                </td>
                <td className="p-2.5 text-[#5b7294]">{c.city}</td>
                <td className="tabular-nums p-2.5 font-bold">{formatNumberFa(c.orderCount)}</td>
                <td className="tabular-nums p-2.5 font-extrabold text-[#1769f5]">
                  {formatToman(c.totalSpentToman)}
                </td>
                <td className="p-2.5 text-[11px] text-[#5b7294]">
                  {c.lastOrderAt ? formatDateFa(c.lastOrderAt) : "—"}
                </td>
                <td className="p-2.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                      c.status === "active"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-[#5b7294]"
                    }`}
                  >
                    {c.status === "active" ? "فعال" : "غیرفعال"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FinancialReportsPanel({
  initialReport,
}: {
  initialReport: FinancialReport;
}) {
  const [report, setReport] = useState(initialReport);
  const [loading, setLoading] = useState(false);

  async function loadRange(range: "daily" | "weekly" | "monthly" | "all") {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/reports?range=${range}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setReport(d.report);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="liquid-glass-strong flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-5">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#1769f5]" />
          <h2 className="text-lg font-extrabold text-[#13294b]">گزارش‌های مالی</h2>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[#eaf4ff] p-1">
          {(
            [
              ["daily", "روزانه"],
              ["weekly", "هفتگی"],
              ["monthly", "ماهانه"],
              ["all", "کل دوره"],
            ] as const
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              disabled={loading}
              onClick={() => loadRange(val)}
              className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                report.range === val
                  ? "bg-[#1769f5] text-white shadow-sm"
                  : "text-[#3b5275] hover:text-[#1769f5]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Explicit Gross / Discount / Net breakdown */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="liquid-glass-strong rounded-2xl p-5">
          <span className="text-xs font-semibold text-[#5b7294]">فروش ناخالص</span>
          <div className="tabular-nums mt-1.5 text-xl font-extrabold text-[#13294b]">
            {formatToman(report.grossSalesToman)}
          </div>
        </div>
        <div className="liquid-glass-strong rounded-2xl p-5">
          <span className="text-xs font-semibold text-[#5b7294]">مجموع تخفیف‌های اعمال‌شده</span>
          <div className="tabular-nums mt-1.5 text-xl font-extrabold text-rose-600">
            − {formatToman(report.totalDiscountsToman)}
          </div>
          <span className="text-[11px] text-[#5b7294]">
            میانگین نرخ تخفیف: {toPersianDigits(report.discountPerformance.averageDiscountRate)}٪
          </span>
        </div>
        <div className="rounded-2xl bg-gradient-to-l from-[#13294b] to-[#1769f5] p-5 text-white shadow-md">
          <span className="text-xs font-semibold text-[#eaf4ff]">درآمد خالص</span>
          <div className="tabular-nums mt-1.5 text-xl font-extrabold">
            {formatToman(report.netRevenueToman)}
          </div>
        </div>
        <div className="liquid-glass-strong rounded-2xl p-5">
          <span className="text-xs font-semibold text-[#5b7294]">آمار سفارش‌ها</span>
          <div className="tabular-nums mt-1.5 text-xl font-extrabold text-[#13294b]">
            {formatNumberFa(report.ordersCount)} سفارش
          </div>
          <span className="text-[11px] text-[#5b7294]">
            تکمیل‌شده: {formatNumberFa(report.completedOrdersCount)} · لغوشده:{" "}
            {formatNumberFa(report.cancelledOrdersCount)}
          </span>
        </div>
      </div>

      <div className="liquid-glass-strong rounded-[26px] p-6">
        <h3 className="mb-4 text-sm font-extrabold text-[#13294b]">
          نمودار فروش ناخالص و درآمد خالص (محاسبه‌شده از سفارش‌های ثبت‌شده)
        </h3>
        <RevenueChart data={report.series} />
      </div>

      <div className="liquid-glass-strong rounded-[26px] p-6">
        <h3 className="mb-4 text-sm font-extrabold text-[#13294b]">
          پرفروش‌ترین محصولات در این بازه
        </h3>
        {report.topProducts.length === 0 ? (
          <p className="text-xs text-[#5b7294]">هنوز داده‌ای در این بازه ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-start text-xs">
              <thead>
                <tr className="border-b border-[#1769f5]/12 text-[#5b7294]">
                  <th className="p-2 text-start">قطعه</th>
                  <th className="p-2 text-start">خودرو</th>
                  <th className="p-2 text-start">تعداد</th>
                  <th className="p-2 text-start">درآمد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1769f5]/10">
                {report.topProducts.map((tp) => (
                  <tr key={tp.sku}>
                    <td className="p-2 font-bold text-[#13294b]">{tp.partName}</td>
                    <td className="p-2 text-[#5b7294]">{tp.carName}</td>
                    <td className="tabular-nums p-2 font-bold">{formatNumberFa(tp.qty)}</td>
                    <td className="tabular-nums p-2 font-extrabold text-[#1769f5]">
                      {formatToman(tp.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsPanel({
  initialSettings,
  csrfToken,
  onSaved,
  toast,
}: {
  initialSettings: StoreSettings;
  csrfToken: string;
  onSaved: (s: StoreSettings) => void;
  toast: (msg: string, kind?: "success" | "error" | "info") => void;
}) {
  const [form, setForm] = useState(initialSettings);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          storeName: form.storeName,
          storeTagline: form.storeTagline,
          announcementText: form.announcementText,
          contactPhone: form.contactPhone,
          contactAddress: form.contactAddress,
          contactHours: form.contactHours,
          cardNumberDemo: form.cardNumberDemo,
          cardHolderDemo: form.cardHolderDemo,
          shippingNote: form.shippingNote,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || "ذخیره تنظیمات ناموفق بود", "error");
        return;
      }
      onSaved(d.settings);
      toast("تنظیمات وب‌سایت ذخیره شد");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="liquid-glass-strong space-y-5 rounded-[26px] p-6">
      <h2 className="text-lg font-extrabold text-[#13294b]">تنظیمات وب‌سایت</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ["storeName", "نام فروشگاه"],
            ["contactPhone", "شماره تماس نمایشی"],
            ["storeTagline", "معرفی کوتاه"],
            ["contactHours", "ساعات کاری"],
            ["contactAddress", "نشانی نمایشی"],
            ["announcementText", "متن نوار اطلاع‌رسانی بالای سایت"],
            ["cardNumberDemo", "شماره کارت نمایشی (برای کارت‌به‌کارت)"],
            ["cardHolderDemo", "نام دارنده کارت نمایشی"],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">{label}</label>
            <input
              value={form[key]}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
        ))}
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
            توضیح هماهنگی ارسال
          </label>
          <textarea
            rows={2}
            value={form.shippingNote}
            onChange={(e) => setForm((f) => ({ ...f, shippingNote: e.target.value }))}
            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="btn-primary inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-3 text-xs font-bold"
      >
        <Save className="h-4 w-4" />
        <span>{saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}</span>
      </button>
    </form>
  );
}
