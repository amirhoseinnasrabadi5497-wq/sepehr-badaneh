"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  PackageX,
  RotateCcw,
  Search,
} from "lucide-react";
import { formatNumberFa } from "@/lib/format";
import type { Part } from "@/lib/types";

type BulkAction =
  | "unavailable_all"
  | "restore_all"
  | "unavailable_selected"
  | "restore_selected";

interface InventoryPanelProps {
  parts: Part[];
  csrfToken: string;
  allOutOfStock: boolean;
  onUpdated: (parts: Part[], allOut: boolean) => void;
  toast: (msg: string, kind?: "success" | "error" | "info") => void;
}

export function InventoryPanel({
  parts,
  csrfToken,
  allOutOfStock,
  onUpdated,
  toast,
}: InventoryPanelProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const [pendingAction, setPendingAction] = useState<BulkAction | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!pendingAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setPendingAction(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingAction, busy]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return parts;
    return parts.filter((p) =>
      `${p.nameFa} ${p.sku} ${p.carNameFa ?? ""}`.toLowerCase().includes(q)
    );
  }, [parts, query]);

  const unavailableCount = parts.filter((p) => !p.isAvailable).length;
  const zeroStockCount = parts.filter((p) => p.stockCount === 0).length;
  const lowStockCount = parts.filter((p) => p.stockCount > 0 && p.stockCount <= 4).length;

  function toggleOne(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleAllVisible() {
    const visibleIds = filtered.map((p) => p.id);
    const allChecked = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allChecked) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  async function executeBulk(action: BulkAction) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/availability", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          action,
          partIds:
            action === "unavailable_selected" || action === "restore_selected"
              ? selectedIds
              : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "عملیات انجام نشد", "error");
        return;
      }
      onUpdated(data.parts, data.allOutOfStock);
      setPendingAction(null);
      if (action === "unavailable_selected" || action === "restore_selected") {
        setSelectedIds([]);
      }
      toast(`بروزرسانی وضعیت برای ${formatNumberFa(data.affectedCount)} محصول انجام شد`);
    } catch {
      toast("خطا در ارتباط با سرور", "error");
    } finally {
      setBusy(false);
    }
  }

  const affectedForPending =
    pendingAction === "unavailable_all" || pendingAction === "restore_all"
      ? parts.length
      : selectedIds.length;

  const dialogCopy: Record<BulkAction, { title: string; body: string; btn: string }> = {
    unavailable_all: {
      title: "تأیید ناموجود کردن تمام محصولات",
      body: "وضعیت فروش تمام محصولات به «ناموجود» تغییر می‌کند و امکان افزودن به سبد خرید تا زمان بازگردانی غیرفعال می‌شود. هیچ محصولی حذف نمی‌شود و تعداد موجودی انبار تغییر نخواهد کرد.",
      btn: "تأیید و ناموجود کردن همه",
    },
    restore_all: {
      title: "تأیید بازگردانی وضعیت تمام محصولات",
      body: "وضعیت فروش تمام محصولات به «موجود» برمی‌گردد (محصولاتی که موجودی انبار آن‌ها صفر است همچنان به دلیل اتمام موجودی قابل خرید نخواهند بود). تعداد موجودی انبار دست‌نخورده می‌ماند.",
      btn: "تأیید و بازگردانی همه",
    },
    unavailable_selected: {
      title: "ناموجود کردن محصولات انتخاب‌شده",
      body: "وضعیت فروش موارد انتخاب‌شده به «ناموجود» تغییر می‌کند. تعداد موجودی انبار این محصولات بدون تغییر باقی می‌ماند.",
      btn: "ناموجود کردن انتخاب‌شده‌ها",
    },
    restore_selected: {
      title: "بازگردانی وضعیت محصولات انتخاب‌شده",
      body: "وضعیت فروش موارد انتخاب‌شده مجدداً فعال می‌شود. تعداد موجودی انبار تغییر نخواهد کرد.",
      btn: "بازگردانی انتخاب‌شده‌ها",
    },
  };

  return (
    <div className="space-y-6">
      {/* CRITICAL Prominent Global Control Box */}
      <div className="rounded-[26px] border-2 border-[#1769f5]/28 bg-gradient-to-l from-[#eaf4ff] via-white to-[#f5f9ff] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769f5] px-2.5 py-1 text-[11px] font-bold text-white">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>کنترل کلیدی موجودی</span>
            </span>
            <h2 className="mt-2.5 text-xl font-extrabold text-[#13294b]">
              مدیریت وضعیت تمام محصولات
            </h2>
            <p className="mt-1 text-xs leading-6 text-[#3b5275]">
              تغییر وضعیت «موجود / ناموجود» هیچ محصولی را حذف نمی‌کند و تعداد واقعی
              موجودی انبار را تغییر نمی‌دهد.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPendingAction("unavailable_all")}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-extrabold text-rose-700 transition-colors hover:bg-rose-600 hover:text-white"
            >
              <PackageX className="h-4 w-4" />
              <span>ناموجود کردن تمام محصولات</span>
            </button>
            <button
              type="button"
              onClick={() => setPendingAction("restore_all")}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
              <span>بازگردانی وضعیت تمام محصولات</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => setPendingAction("unavailable_selected")}
              className="btn-outline inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>
                ناموجود کردن انتخاب‌شده ({formatNumberFa(selectedIds.length)})
              </span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => setPendingAction("restore_selected")}
              className="btn-outline inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>
                بازگردانی انتخاب‌شده ({formatNumberFa(selectedIds.length)})
              </span>
            </button>
          </div>
        </div>

        {/* Status Distinction Summary */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#1769f5]/15 pt-4 text-xs sm:grid-cols-4">
          <div className="rounded-xl bg-white p-3 border border-[#1769f5]/12">
            <span className="text-[#5b7294]">کل محصولات:</span>
            <div className="tabular-nums mt-0.5 text-lg font-extrabold text-[#13294b]">
              {formatNumberFa(parts.length)}
            </div>
          </div>
          <div className="rounded-xl bg-white p-3 border border-rose-200/70">
            <span className="text-rose-700">ناموجود دستی (توقف فروش):</span>
            <div className="tabular-nums mt-0.5 text-lg font-extrabold text-rose-700">
              {formatNumberFa(unavailableCount)}
            </div>
          </div>
          <div className="rounded-xl bg-white p-3 border border-slate-200">
            <span className="text-[#5b7294]">تعداد انبار صفر:</span>
            <div className="tabular-nums mt-0.5 text-lg font-extrabold text-[#3b5275]">
              {formatNumberFa(zeroStockCount)}
            </div>
          </div>
          <div className="rounded-xl bg-white p-3 border border-amber-200/80">
            <span className="text-amber-700">موجودی کم (۱ تا ۴):</span>
            <div className="tabular-nums mt-0.5 text-lg font-extrabold text-amber-700">
              {formatNumberFa(lowStockCount)}
            </div>
          </div>
        </div>

        {allOutOfStock && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
            <PackageX className="h-4 w-4" />
            <span>وضعیت توقف سراسری فروش هم‌اکنون فعال است (تمام موجودی‌ها حفظ شده‌اند).</span>
          </div>
        )}
      </div>

      {/* Inventory Selection Table */}
      <div className="liquid-glass-strong rounded-[24px] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5b7294]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در موجودی محصولات..."
              className="surface-input w-full rounded-xl py-2.5 pe-3 ps-9 text-xs"
            />
          </div>
          <span className="text-xs font-semibold text-[#5b7294]">
            انتخاب‌شده: {formatNumberFa(selectedIds.length)} مورد
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-start text-xs">
            <thead>
              <tr className="border-b border-[#1769f5]/12 text-[#5b7294]">
                <th className="p-2.5 text-start">
                  <input
                    type="checkbox"
                    checked={
                      filtered.length > 0 &&
                      filtered.every((p) => selectedIds.includes(p.id))
                    }
                    onChange={toggleAllVisible}
                    aria-label="انتخاب همه"
                    className="h-4 w-4 accent-[#1769f5]"
                  />
                </th>
                <th className="p-2.5 text-start">محصول</th>
                <th className="p-2.5 text-start">خودرو</th>
                <th className="p-2.5 text-start">تعداد انبار</th>
                <th className="p-2.5 text-start">وضعیت فروش</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1769f5]/10">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-[#eaf4ff]/40">
                  <td className="p-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={() => toggleOne(p.id)}
                      aria-label={`انتخاب ${p.nameFa}`}
                      className="h-4 w-4 accent-[#1769f5]"
                    />
                  </td>
                  <td className="p-2.5 font-bold text-[#13294b]">{p.nameFa}</td>
                  <td className="p-2.5 text-[#5b7294]">{p.carNameFa}</td>
                  <td className="tabular-nums p-2.5 font-bold">
                    <span
                      className={
                        p.stockCount === 0
                          ? "text-slate-400"
                          : p.stockCount <= 4
                          ? "text-amber-700"
                          : "text-[#13294b]"
                      }
                    >
                      {formatNumberFa(p.stockCount)} عدد
                    </span>
                  </td>
                  <td className="p-2.5">
                    {!p.isAvailable ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-bold text-rose-700">
                        <PackageX className="h-3 w-3" />
                        ناموجود دستی
                      </span>
                    ) : p.stockCount === 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-bold text-[#5b7294]">
                        اتمام موجودی انبار (۰)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        موجود و فعال
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mandatory Confirmation Dialog */}
      {pendingAction && (
        <div
          onClick={() => !busy && setPendingAction(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#13294b]/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inventory-confirm-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#1769f5]/20 bg-white p-6 shadow-2xl"
          >
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 id="inventory-confirm-title" className="text-lg font-extrabold text-[#13294b]">
              {dialogCopy[pendingAction].title}
            </h3>
            <p className="mt-2 text-xs leading-6 text-[#3b5275]">
              {dialogCopy[pendingAction].body}
            </p>
            <div className="mt-4 rounded-xl bg-[#eaf4ff] px-3.5 py-2.5 text-xs font-extrabold text-[#1769f5]">
              تعداد محصولات متأثر: {formatNumberFa(affectedForPending)} محصول
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => executeBulk(pendingAction)}
                className="btn-primary flex-1 cursor-pointer rounded-xl py-2.5 text-xs font-bold disabled:opacity-50"
              >
                {busy ? "در حال اعمال..." : dialogCopy[pendingAction].btn}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction(null)}
                className="btn-outline cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
