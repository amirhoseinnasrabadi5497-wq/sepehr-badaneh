"use client";

import { useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { CATEGORY_LIST, SIDE_OPTIONS } from "@/lib/format";
import type { Car, Part, PartCategory } from "@/lib/types";

interface ProductFormPanelProps {
  cars: Car[];
  csrfToken: string;
  editingPart?: Part | null;
  onSaved: (part: Part) => void;
  onCancel?: () => void;
}

export function ProductFormPanel({
  cars,
  csrfToken,
  editingPart,
  onSaved,
  onCancel,
}: ProductFormPanelProps) {
  const [sku, setSku] = useState(editingPart?.sku ?? "");
  const [carId, setCarId] = useState<number>(editingPart?.carId ?? cars[0]?.id ?? 1);
  const [compatIds, setCompatIds] = useState<number[]>(
    editingPart?.compatibleCarIds ?? (cars[0] ? [cars[0].id] : [])
  );
  const [category, setCategory] = useState<PartCategory>(editingPart?.category ?? "bumper");
  const [nameFa, setNameFa] = useState(editingPart?.nameFa ?? "");
  const [brandOrigin, setBrandOrigin] = useState(editingPart?.brandOrigin ?? "نمونه کاتالوگ نمایشی");
  const [materialNote, setMaterialNote] = useState(editingPart?.materialNote ?? "");
  const [colorStatus, setColorStatus] = useState(editingPart?.colorStatus ?? "خام");
  const [side, setSide] = useState(editingPart?.side ?? "جلو");
  const [priceToman, setPriceToman] = useState(editingPart ? String(editingPart.priceToman) : "");
  const [discountPercent, setDiscountPercent] = useState(
    editingPart ? String(editingPart.discountPercent) : "0"
  );
  const [stockCount, setStockCount] = useState(editingPart ? String(editingPart.stockCount) : "5");
  const [weightKg, setWeightKg] = useState(editingPart ? String(editingPart.weightKg || 0) : "0");
  const [isAvailable, setIsAvailable] = useState(editingPart ? editingPart.isAvailable : true);
  const [isFeatured, setIsFeatured] = useState(editingPart ? editingPart.isFeatured : false);
  const [isActive, setIsActive] = useState(editingPart ? editingPart.isActive : true);
  const [imageUrl, setImageUrl] = useState(editingPart?.imageUrl ?? "");
  const [galleryUrls, setGalleryUrls] = useState<string[]>(editingPart?.galleryUrls ?? []);
  const [description, setDescription] = useState(editingPart?.description ?? "");

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [serverGallery, setServerGallery] = useState<{ url: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function toggleCompat(id: number) {
    setCompatIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function openServerGallery() {
    setGalleryOpen((v) => !v);
    if (serverGallery.length > 0) return;
    const res = await fetch("/api/admin/gallery", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setServerGallery(Array.isArray(d.images) ? d.images : []);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "آپلود تصویر ناموفق بود");
        return;
      }
      const nextUrl = data.imageUrl as string;
      if (!imageUrl) setImageUrl(nextUrl);
      setGalleryUrls((prev) => (prev.includes(nextUrl) ? prev : [...prev, nextUrl]));
    } catch {
      setError("خطا در آپلود تصویر");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!imageUrl.trim()) {
      setError("انتخاب یا آپلود تصویر اصلی محصول الزامی است");
      return;
    }
    setSaving(true);
    const mergedCompat = Array.from(new Set([carId, ...compatIds]));
    const mergedGallery = Array.from(new Set([imageUrl, ...galleryUrls])).slice(0, 6);

    const payload = {
      sku: sku.trim().toUpperCase(),
      carId,
      compatibleCarIds: mergedCompat,
      category,
      nameFa: nameFa.trim(),
      brandOrigin: brandOrigin.trim() || "نمونه کاتالوگ نمایشی",
      materialNote: materialNote.trim(),
      colorStatus: colorStatus.trim(),
      side,
      priceToman: Number(priceToman),
      discountPercent: Number(discountPercent || 0),
      stockCount: Number(stockCount || 0),
      weightKg: Number(weightKg || 0),
      isAvailable,
      isFeatured,
      isActive,
      imageUrl: imageUrl.trim(),
      galleryUrls: mergedGallery,
      description: description.trim(),
    };

    try {
      const url = editingPart ? `/api/admin/parts/${editingPart.id}` : "/api/admin/parts";
      const res = await fetch(url, {
        method: editingPart ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ذخیره محصول ناموفق بود");
        return;
      }
      onSaved(data.part);
    } catch {
      setError("خطا در ارتباط با سرور");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">نام محصول</label>
          <input
            required
            value={nameFa}
            onChange={(e) => setNameFa(e.target.value)}
            placeholder="مثال: سپر جلو پژو ۲۰۶ سفید"
            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">کد فنی (SKU)</label>
          <input
            required
            dir="ltr"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="P206-BMP-F99"
            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">خودروی اصلی</label>
          <select
            value={carId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setCarId(id);
              if (!compatIds.includes(id)) setCompatIds((prev) => [...prev, id]);
            }}
            className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
          >
            {cars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameFa}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">دسته‌بندی</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PartCategory)}
            className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
          >
            {CATEGORY_LIST.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">سمت قطعه</label>
          <select
            value={side}
            onChange={(e) => setSide(e.target.value)}
            className="surface-input w-full cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
          >
            {SIDE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">قیمت اصلی (تومان)</label>
          <input
            type="number"
            required
            min={10000}
            value={priceToman}
            onChange={(e) => setPriceToman(e.target.value)}
            className="surface-input tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">درصد تخفیف مستقیم</label>
          <input
            type="number"
            min={0}
            max={95}
            value={discountPercent}
            onChange={(e) => setDiscountPercent(e.target.value)}
            className="surface-input tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">تعداد موجودی انبار</label>
          <input
            type="number"
            required
            min={0}
            value={stockCount}
            onChange={(e) => setStockCount(e.target.value)}
            className="surface-input tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">وضعیت رنگ</label>
          <input
            value={colorStatus}
            onChange={(e) => setColorStatus(e.target.value)}
            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">برچسب / منبع</label>
          <input
            value={brandOrigin}
            onChange={(e) => setBrandOrigin(e.target.value)}
            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">وزن تقریبی (کیلوگرم)</label>
          <input
            type="number"
            step="0.1"
            min={0}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            className="surface-input tabular-nums w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">توضیح فنی کوتاه</label>
          <input
            value={materialNote}
            onChange={(e) => setMaterialNote(e.target.value)}
            placeholder="مثال: ورق گالوانیزه با آستر کارخانه"
            className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>
      </div>

      {/* Explicit Compatible Vehicles */}
      <div className="rounded-2xl border border-[#1769f5]/14 bg-[#f5f9ff]/80 p-4">
        <p className="mb-2.5 text-xs font-extrabold text-[#13294b]">
          خودروهای سازگار (انتخاب صریح — محصول فقط برای همین خودروها نمایش داده می‌شود)
        </p>
        <div className="flex flex-wrap gap-2">
          {cars.map((c) => {
            const active = c.id === carId || compatIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCompat(c.id)}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? "border-[#1769f5] bg-[#1769f5] text-white"
                    : "border-[#1769f5]/16 bg-white text-[#3b5275] hover:bg-[#eaf4ff]"
                }`}
              >
                {c.nameFa}
              </button>
            );
          })}
        </div>
      </div>

      {/* Images Management */}
      <div className="rounded-2xl border border-[#1769f5]/14 bg-[#f5f9ff]/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#13294b]">تصاویر محصول</span>
          <div className="flex flex-wrap gap-2">
            <label className="btn-outline inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[#1769f5]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? "در حال آپلود..." : "آپلود تصویر جدید"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={openServerGallery}
              className="btn-outline inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
            >
              <ImagePlus className="h-3.5 w-3.5 text-[#1769f5]" />
              <span>انتخاب از گالری</span>
            </button>
          </div>
        </div>

        <input
          dir="ltr"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="/images/parts/..."
          className="surface-input w-full rounded-xl px-3 py-2 text-xs font-mono"
        />

        {(imageUrl || galleryUrls.length > 0) && (
          <div className="flex flex-wrap gap-3">
            {Array.from(new Set([imageUrl, ...galleryUrls].filter(Boolean))).map((u) => (
              <div
                key={u}
                className={`relative h-20 w-20 overflow-hidden rounded-xl border-2 bg-white p-1 ${
                  imageUrl === u ? "border-[#1769f5]" : "border-slate-200"
                }`}
              >
                <img src={u} alt={nameFa || "پیش‌نمایش تصویر محصول"} className="h-full w-full object-contain" />
                <button
                  type="button"
                  onClick={() => {
                    const next = galleryUrls.filter((x) => x !== u);
                    setGalleryUrls(next);
                    if (imageUrl === u) setImageUrl(next[0] ?? "");
                  }}
                  aria-label="حذف تصویر"
                  className="absolute start-0.5 top-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-rose-500 text-white"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {galleryOpen && serverGallery.length > 0 && (
          <div className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto rounded-xl border border-[#1769f5]/15 bg-white p-2 sm:grid-cols-6">
            {serverGallery.map((img) => (
              <button
                key={img.url}
                type="button"
                onClick={() => {
                  setImageUrl(img.url);
                  setGalleryUrls((prev) =>
                    prev.includes(img.url) ? prev : [...prev, img.url]
                  );
                  setGalleryOpen(false);
                }}
                className="aspect-square cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white p-1 hover:border-[#1769f5]"
                title={img.name}
              >
                <img src={img.url} alt={img.name} className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Description */}
      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#3b5275]">توضیحات کامل محصول</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="surface-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
      </div>

      {/* Toggles */}
      <div className="flex flex-wrap gap-4 text-xs font-bold text-[#13294b]">
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={isAvailable}
            onChange={(e) => setIsAvailable(e.target.checked)}
            className="h-4 w-4 accent-[#1769f5]"
          />
          <span>موجود و قابل سفارش</span>
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-[#1769f5]"
          />
          <span>منتشر شده در فروشگاه</span>
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="h-4 w-4 accent-[#1769f5]"
          />
          <span>نمایش در محصولات ویژه</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="btn-primary cursor-pointer rounded-xl px-6 py-3 text-xs font-bold disabled:opacity-50"
        >
          {saving
            ? "در حال ذخیره..."
            : editingPart
            ? "ذخیره تغییرات محصول"
            : "افزودن محصول به کاتالوگ"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="btn-outline cursor-pointer rounded-xl px-5 py-3 text-xs font-bold"
          >
            انصراف
          </button>
        )}
      </div>
    </form>
  );
}
