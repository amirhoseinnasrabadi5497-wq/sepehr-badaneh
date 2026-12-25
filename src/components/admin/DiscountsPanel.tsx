"use client";

import { useState } from "react";
import { Percent, Plus, Power, Trash2 } from "lucide-react";
import {
  CATEGORY_LABELS,
  CATEGORY_LIST,
  formatNumberFa,
  formatShortDateFa,
  formatToman,
  toPersianDigits,
} from "@/lib/format";
import type { DiscountCampaign, DiscountScope, DiscountType, Part, PartCategory } from "@/lib/types";

interface DiscountsPanelProps {
  discounts: DiscountCampaign[];
  parts: Part[];
  csrfToken: string;
  onChanged: (discounts: DiscountCampaign[]) => void;
  toast: (msg: string, kind?: "success" | "error" | "info") => void;
}

export function DiscountsPanel({
  discounts,
  parts,
  csrfToken,
  onChanged,
  toast,
}: DiscountsPanelProps) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<DiscountType>("percent");
  const [value, setValue] = useState("10");
  const [scope, setScope] = useState<DiscountScope>("category");
  const [targetCategory, setTargetCategory] = useState<PartCategory>("headlight");
  const [targetPartIds, setTargetPartIds] = useState<number[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/admin/discounts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          title,
          type,
          value: Number(value),
          scope,
          targetCategory: scope === "category" ? targetCategory : null,
          targetPartIds: scope === "product" || scope === "group" ? targetPartIds : [],
          startsAt: startsAt ? new Date(`${startsAt}T00:00:00+03:30`).toISOString() : null,
          expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59+03:30`).toISOString() : null,
          isActive: true,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "ثبت تخفیف ناموفق بود");
        return;
      }
      onChanged(d.discounts);
      setTitle("");
      setValue("10");
      setTargetPartIds([]);
      setStartsAt("");
      setExpiresAt("");
      toast("کمپین تخفیف ذخیره شد و روی قیمت‌ها اعمال شد");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(disc: DiscountCampaign) {
    const res = await fetch(`/api/admin/discounts/${disc.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ isActive: !disc.isActive }),
    });
    const d = await res.json();
    if (res.ok) {
      onChanged(d.discounts);
      toast(disc.isActive ? "کمپین غیرفعال شد" : "کمپین فعال شد", "info");
    }
  }

  async function deleteDisc(id: number) {
    const res = await fetch(`/api/admin/discounts/${id}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrfToken },
    });
    const d = await res.json();
    if (res.ok) {
      onChanged(d.discounts);
      toast("کمپین حذف شد", "info");
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="liquid-glass-strong rounded-[26px] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Plus className="h-5 w-5 text-[#1769f5]" />
          <h2 className="text-base font-extrabold text-[#13294b]">
            تعریف کمپین تخفیف جدید
          </h2>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">عنوان کمپین</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: تخفیف آخر فصل چراغ‌ها"
              className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">نوع تخفیف</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as DiscountType)}
              className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
            >
              <option value="percent">درصدی (٪)</option>
              <option value="fixed">مبلغ ثابت (تومان)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">
              مقدار ({type === "percent" ? "۱ تا ۹۵٪" : "تومان"})
            </label>
            <input
              type="number"
              required
              min={1}
              max={type === "percent" ? 95 : undefined}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="surface-input tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">دامنه اعمال</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as DiscountScope)}
              className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
            >
              <option value="category">دسته‌بندی مشخص</option>
              <option value="product">محصول خاص</option>
              <option value="group">گروه محصولات انتخابی</option>
              <option value="all">تمام محصولات</option>
            </select>
          </div>

          {scope === "category" && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">انتخاب دسته</label>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value as PartCategory)}
                className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
              >
                {CATEGORY_LIST.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">تاریخ شروع (اختیاری)</label>
            <input
              type="date"
              dir="ltr"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="surface-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">تاریخ انقضا (اختیاری)</label>
            <input
              type="date"
              dir="ltr"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="surface-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>
        </div>

        {(scope === "product" || scope === "group") && (
          <div className="max-h-48 overflow-y-auto rounded-2xl border border-[#1769f5]/15 bg-[#f5f9ff] p-3">
            <p className="mb-2 text-xs font-bold text-[#13294b]">
              انتخاب محصولات هدف ({formatNumberFa(targetPartIds.length)} مورد)
            </p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {parts.map((p) => {
                const checked = targetPartIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setTargetPartIds((prev) =>
                          checked ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                        )
                      }
                      className="accent-[#1769f5]"
                    />
                    <span className="truncate">{p.nameFa}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn-primary cursor-pointer rounded-xl px-6 py-2.5 text-xs font-bold"
        >
          {saving ? "در حال ذخیره..." : "ثبت کمپین تخفیف"}
        </button>
      </form>

      {/* Existing Discounts List */}
      <div className="liquid-glass-strong rounded-[26px] p-6">
        <div className="mb-4 flex items-center gap-2">
          <Percent className="h-5 w-5 text-[#1769f5]" />
          <h3 className="text-base font-extrabold text-[#13294b]">
            کمپین‌های تخفیف ثبت‌شده ({formatNumberFa(discounts.length)})
          </h3>
        </div>

        <div className="space-y-3">
          {discounts.map((disc) => (
            <div
              key={disc.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1769f5]/14 bg-white p-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-[#13294b]">{disc.title}</span>
                  <span className="rounded-lg bg-[#eaf4ff] px-2.5 py-0.5 font-bold text-[#1769f5]">
                    {disc.type === "percent"
                      ? `${toPersianDigits(disc.value)}٪`
                      : formatToman(disc.value)}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 font-bold ${
                      disc.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-[#5b7294]"
                    }`}
                  >
                    {disc.isActive ? "فعال" : "غیرفعال"}
                  </span>
                </div>
                <p className="text-[#5b7294]">
                  دامنه:{" "}
                  {disc.scope === "all"
                    ? "تمام محصولات"
                    : disc.scope === "category"
                    ? CATEGORY_LABELS[disc.targetCategory ?? "bumper"]
                    : `${formatNumberFa(disc.targetPartIds.length)} محصول انتخابی`}
                  {disc.expiresAt ? ` · انقضا: ${formatShortDateFa(disc.expiresAt)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleActive(disc)}
                  className="btn-outline inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 font-bold"
                >
                  <Power className="h-3.5 w-3.5 text-[#1769f5]" />
                  <span>{disc.isActive ? "توقف" : "فعال‌سازی"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteDisc(disc.id)}
                  aria-label="حذف کمپین"
                  className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-600 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
