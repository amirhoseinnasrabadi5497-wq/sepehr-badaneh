"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CarFront,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Pencil,
  Percent,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { BrandCrest } from "./Navbar";
import { useToast } from "./ToastContext";
import { RevenueChart } from "./admin/AdminCharts";
import { ProductFormPanel } from "./admin/ProductFormPanel";
import { InventoryPanel } from "./admin/InventoryPanel";
import { DiscountsPanel } from "./admin/DiscountsPanel";
import { AdminSecurityPanel } from "./admin/AdminSecurityPanel";
import {
  CustomersPanel,
  FinancialReportsPanel,
  OrdersPanel,
  SettingsPanel,
} from "./admin/OrdersReportsPanels";
import type { FinancialReport } from "@/lib/catalog";
import {
  CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  STOREFRONT_CATEGORY_CARDS,
  formatNumberFa,
  formatToman,
} from "@/lib/format";
import type {
  AdminUserPublic,
  AuditLog,
  Car,
  CustomerSummary,
  DiscountCampaign,
  Order,
  Part,
  StoreSettings,
} from "@/lib/types";

interface AdminDashboardClientProps {
  initialUser: AdminUserPublic;
  initialCsrfToken: string;
  initialCars: Car[];
  initialParts: Part[];
  initialOrders: Order[];
  initialDiscounts: DiscountCampaign[];
  initialCustomers: CustomerSummary[];
  initialReport: FinancialReport;
  initialSettings: StoreSettings;
  initialLogs: AuditLog[];
}

type AdminSection =
  | "dashboard"
  | "products"
  | "add-product"
  | "categories"
  | "inventory"
  | "discounts"
  | "orders"
  | "customers"
  | "reports"
  | "settings"
  | "password";

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
  { id: "dashboard", label: "داشبورد", icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: "products", label: "محصولات", icon: <Package className="h-4 w-4" /> },
  { id: "add-product", label: "افزودن محصول", icon: <Plus className="h-4 w-4" /> },
  { id: "categories", label: "دسته‌بندی‌ها", icon: <Tag className="h-4 w-4" /> },
  { id: "inventory", label: "موجودی انبار", icon: <Boxes className="h-4 w-4" /> },
  { id: "discounts", label: "تخفیف‌ها", icon: <Percent className="h-4 w-4" /> },
  { id: "orders", label: "سفارش‌ها", icon: <ShoppingBag className="h-4 w-4" /> },
  { id: "customers", label: "مشتریان", icon: <Users className="h-4 w-4" /> },
  { id: "reports", label: "گزارش‌های مالی", icon: <BarChart3 className="h-4 w-4" /> },
  { id: "settings", label: "تنظیمات سایت", icon: <Settings className="h-4 w-4" /> },
  { id: "password", label: "امنیت و رمز عبور", icon: <KeyRound className="h-4 w-4" /> },
];

export function AdminDashboardClient({
  initialUser,
  initialCsrfToken,
  initialCars,
  initialParts,
  initialOrders,
  initialDiscounts,
  initialCustomers,
  initialReport,
  initialSettings,
  initialLogs,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [section, setSection] = useState<AdminSection>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [user, setUser] = useState(initialUser);
  const [csrfToken, setCsrfToken] = useState(initialCsrfToken);
  const [cars] = useState(initialCars);
  const [parts, setParts] = useState(initialParts);
  const [orders, setOrders] = useState(initialOrders);
  const [discounts, setDiscounts] = useState(initialDiscounts);
  const [customers] = useState(initialCustomers);
  const [settings, setSettings] = useState(initialSettings);
  const [logs, setLogs] = useState(initialLogs);

  const [search, setSearch] = useState("");
  const [carFilter, setCarFilter] = useState("all");
  const [editingPart, setEditingPart] = useState<Part | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    if (!editingPart && deleteId === null && !mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditingPart(null);
        setDeleteId(null);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingPart, deleteId, mobileNavOpen]);

  async function refreshAllPartsAndLogs() {
    const [pRes, lRes] = await Promise.all([
      fetch("/api/admin/parts", { cache: "no-store" }),
      fetch("/api/admin/audit", { cache: "no-store" }),
    ]);
    if (pRes.ok) setParts((await pRes.json()).parts);
    if (lRes.ok) setLogs((await lRes.json()).logs);
  }

  async function refreshLogsOnly() {
    const lRes = await fetch("/api/admin/audit", { cache: "no-store" });
    if (lRes.ok) setLogs((await lRes.json()).logs);
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    router.push("/admin/login");
    router.refresh();
  }

  async function handleDeletePart(id: number) {
    const res = await fetch(`/api/admin/parts/${id}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrfToken },
    });
    if (!res.ok) {
      toast("حذف محصول انجام نشد", "error");
      return;
    }
    setParts((prev) => prev.filter((p) => p.id !== id));
    setDeleteId(null);
    toast("محصول حذف شد", "info");
    void refreshAllPartsAndLogs();
  }

  async function togglePublish(part: Part) {
    const res = await fetch(`/api/admin/parts/${part.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ isActive: !part.isActive }),
    });
    if (res.ok) {
      const d = await res.json();
      setParts((prev) => prev.map((p) => (p.id === part.id ? d.part : p)));
      toast(part.isActive ? "از نمایش فروشگاه خارج شد" : "در فروشگاه منتشر شد", "info");
    }
  }

  const kpis = useMemo(() => {
    const available = parts.filter((p) => p.isAvailable && p.stockCount > 0 && !settings.allOutOfStock).length;
    const unavailable = parts.length - available;
    const pendingOrders = orders.filter(
      (o) => !["completed", "cancelled"].includes(o.status)
    ).length;
    const completedOrders = orders.filter((o) => o.status === "completed").length;
    const totalRevenue = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((acc, o) => acc + o.totalToman, 0);
    const lowStock = parts.filter((p) => p.stockCount > 0 && p.stockCount <= 4);
    const bestSellers = [...parts].sort((a, b) => b.soldCount - a.soldCount).slice(0, 5);
    return { available, unavailable, pendingOrders, completedOrders, totalRevenue, lowStock, bestSellers };
  }, [parts, orders, settings.allOutOfStock]);

  const filteredParts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parts.filter((p) => {
      if (carFilter !== "all" && String(p.carId) !== carFilter) return false;
      if (!q) return true;
      return `${p.nameFa} ${p.sku} ${p.carNameFa ?? ""}`.toLowerCase().includes(q);
    });
  }, [parts, search, carFilter]);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="mb-6 flex items-center gap-2.5 px-2">
        <BrandCrest className="h-9 w-9 shrink-0" />
        <div>
          <div className="text-sm font-extrabold text-[#13294b]">سپهر بدنه</div>
          <div className="text-[10px] font-bold tracking-[0.12em] text-[#1769f5]" dir="ltr">
            SELLER ADMIN
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto text-xs font-bold">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSection(item.id);
              setMobileNavOpen(false);
            }}
            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-start transition-colors ${
              section === item.id
                ? "bg-[#1769f5] text-white shadow-sm"
                : "text-[#3b5275] hover:bg-[#eaf4ff] hover:text-[#1769f5]"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="mt-4 space-y-1 border-t border-[#1769f5]/12 pt-3 text-xs font-bold">
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[#3b5275] hover:bg-[#eaf4ff] hover:text-[#1769f5]"
        >
          <ExternalLink className="h-4 w-4" />
          <span>مشاهده فروشگاه</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-rose-600 hover:bg-rose-50"
        >
          <LogOut className="h-4 w-4" />
          <span>خروج از پنل</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-[#13294b] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="liquid-glass-strong hidden w-64 shrink-0 border-e border-[#1769f5]/14 p-4 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Nav Drawer */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-50 bg-[#13294b]/40 backdrop-blur-sm lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="h-full w-68 bg-white p-4 shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="min-w-0 flex-1">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#1769f5]/12 bg-white/85 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="btn-outline flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl lg:hidden"
              aria-label="باز کردن منو"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-base font-extrabold text-[#13294b] sm:text-lg">
              {NAV_ITEMS.find((i) => i.id === section)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="hidden rounded-xl bg-[#eaf4ff] px-3 py-1.5 font-bold text-[#1769f5] sm:inline-block">
              {user.displayName} ({user.username})
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
          {/* 1. DASHBOARD OVERVIEW */}
          {section === "dashboard" && (
            <div className="space-y-6">
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "کل محصولات", value: formatNumberFa(parts.length), sub: `${formatNumberFa(kpis.available)} قابل سفارش` },
                  { label: "محصولات ناموجود", value: formatNumberFa(kpis.unavailable), sub: settings.allOutOfStock ? "توقف سراسری فعال است" : "شامل دستی و تعداد صفر" },
                  { label: "کل سفارش‌ها", value: formatNumberFa(orders.length), sub: `${formatNumberFa(kpis.pendingOrders)} در انتظار بررسی` },
                  { label: "درآمد خالص کل (نمایشی)", value: formatToman(kpis.totalRevenue), sub: `${formatNumberFa(kpis.completedOrders)} تکمیل‌شده` },
                ].map((c) => (
                  <div key={c.label} className="liquid-glass-strong rounded-2xl p-5">
                    <span className="text-xs font-semibold text-[#5b7294]">{c.label}</span>
                    <div className="tabular-nums mt-1.5 text-xl font-extrabold text-[#13294b]">
                      {c.value}
                    </div>
                    <span className="text-[11px] font-semibold text-[#1769f5]">{c.sub}</span>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="liquid-glass-strong rounded-[26px] p-5 lg:col-span-8">
                  <h2 className="mb-4 text-sm font-extrabold text-[#13294b]">
                    نمودار فروش ماهانه (محاسبه‌شده از سفارش‌ها)
                  </h2>
                  <RevenueChart data={initialReport.series} />
                </div>

                <div className="liquid-glass-strong rounded-[26px] p-5 lg:col-span-4">
                  <div className="mb-3 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <h2 className="text-sm font-extrabold text-[#13294b]">هشدار موجودی کم</h2>
                  </div>
                  <div className="space-y-2 text-xs">
                    {kpis.lowStock.length === 0 ? (
                      <p className="text-[#5b7294]">مورد کمبود موجودی ثبت نشده است.</p>
                    ) : (
                      kpis.lowStock.slice(0, 6).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-amber-50/70 px-3 py-2"
                        >
                          <span className="truncate font-bold text-[#13294b]">{p.nameFa}</span>
                          <span className="tabular-nums shrink-0 font-extrabold text-amber-700">
                            {formatNumberFa(p.stockCount)} عدد
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="liquid-glass-strong rounded-[26px] p-5">
                  <h2 className="mb-3 text-sm font-extrabold text-[#13294b]">آخرین سفارش‌ها</h2>
                  <div className="space-y-2 text-xs">
                    {orders.slice(0, 5).map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1769f5]/12 bg-white px-3.5 py-2.5"
                      >
                        <span className="font-mono font-bold text-[#1769f5]" dir="ltr">
                          {o.trackingCode}
                        </span>
                        <span className="font-bold text-[#13294b]">{o.customerName}</span>
                        <span className="rounded-lg bg-[#eaf4ff] px-2 py-0.5 font-semibold text-[#13294b]">
                          {ORDER_STATUS_LABELS[o.status] ?? o.status}
                        </span>
                        <span className="tabular-nums font-extrabold">
                          {formatToman(o.totalToman)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="liquid-glass-strong rounded-[26px] p-5">
                  <h2 className="mb-3 text-sm font-extrabold text-[#13294b]">پرفروش‌ترین محصولات</h2>
                  <div className="space-y-2 text-xs">
                    {kpis.bestSellers.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#1769f5]/12 bg-white px-3.5 py-2"
                      >
                        <span className="truncate font-bold text-[#13294b]">{p.nameFa}</span>
                        <span className="tabular-nums shrink-0 font-bold text-[#1769f5]">
                          {formatNumberFa(p.soldCount)} فروش
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS LIST */}
          {section === "products" && (
            <div className="space-y-4">
              <div className="liquid-glass flex flex-wrap items-center gap-2.5 rounded-2xl p-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5b7294]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="جستجوی نام، کد فنی یا خودرو..."
                    className="surface-input w-full rounded-xl py-2.5 pe-3 ps-9 text-xs"
                  />
                </div>
                <select
                  value={carFilter}
                  onChange={(e) => setCarFilter(e.target.value)}
                  className="surface-input cursor-pointer rounded-xl px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="all">همه خودروها</option>
                  {cars.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nameFa}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSection("add-product")}
                  className="btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                >
                  <Plus className="h-4 w-4" />
                  <span>افزودن محصول</span>
                </button>
              </div>

              <div className="liquid-glass-strong overflow-hidden rounded-[24px] p-4">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-start text-xs">
                    <thead>
                      <tr className="border-b border-[#1769f5]/12 text-[#5b7294]">
                        <th className="p-2.5 text-start">تصویر و نام</th>
                        <th className="p-2.5 text-start">کد فنی</th>
                        <th className="p-2.5 text-start">خودرو</th>
                        <th className="p-2.5 text-start">قیمت نهایی</th>
                        <th className="p-2.5 text-start">انبار</th>
                        <th className="p-2.5 text-start">وضعیت</th>
                        <th className="p-2.5 text-start">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1769f5]/10">
                      {filteredParts.map((p) => (
                        <tr key={p.id} className="hover:bg-[#eaf4ff]/35">
                          <td className="p-2.5">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={p.imageUrl}
                                alt={p.nameFa}
                                className="h-11 w-11 shrink-0 rounded-lg border border-blue-100 bg-white object-contain p-0.5"
                              />
                              <div>
                                <div className="font-bold text-[#13294b]">{p.nameFa}</div>
                                <div className="text-[11px] text-[#5b7294]">
                                  {CATEGORY_LABELS[p.category]} · {p.side}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-2.5 font-mono text-[#5b7294]" dir="ltr">
                            {p.sku}
                          </td>
                          <td className="p-2.5 font-semibold">{p.carNameFa}</td>
                          <td className="tabular-nums p-2.5">
                            <div className="font-extrabold text-[#13294b]">
                              {formatToman(p.finalPriceToman)}
                            </div>
                            {p.discountPercent > 0 && (
                              <span className="text-[10.5px] font-bold text-[#1769f5]">
                                {formatNumberFa(p.discountPercent)}٪ تخفیف
                              </span>
                            )}
                          </td>
                          <td className="tabular-nums p-2.5 font-bold">
                            {formatNumberFa(p.stockCount)}
                          </td>
                          <td className="p-2.5">
                            <div className="flex flex-col gap-1">
                              <span
                                className={`w-fit rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                                  !p.isAvailable
                                    ? "bg-rose-50 text-rose-700"
                                    : p.stockCount === 0
                                    ? "bg-slate-100 text-[#5b7294]"
                                    : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {!p.isAvailable
                                  ? "ناموجود دستی"
                                  : p.stockCount === 0
                                  ? "موجودی صفر"
                                  : "موجود"}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePublish(p)}
                                className="w-fit cursor-pointer text-[10.5px] font-semibold text-[#1769f5] hover:underline"
                              >
                                {p.isActive ? "منتشرشده (عدم انتشار)" : "پیش‌نویس (انتشار)"}
                              </button>
                            </div>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingPart(p)}
                                aria-label="ویرایش"
                                className="btn-outline cursor-pointer rounded-lg p-1.5 text-[#1769f5]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteId(p.id)}
                                aria-label="حذف"
                                className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-600 hover:text-white"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. ADD PRODUCT */}
          {section === "add-product" && (
            <div className="liquid-glass-strong rounded-[26px] p-6">
              <h2 className="mb-5 text-lg font-extrabold text-[#13294b]">
                افزودن محصول جدید
              </h2>
              <ProductFormPanel
                cars={cars}
                csrfToken={csrfToken}
                onSaved={(part) => {
                  setParts((prev) => [part, ...prev]);
                  toast("محصول جدید اضافه شد");
                  setSection("products");
                  void refreshAllPartsAndLogs();
                }}
              />
            </div>
          )}

          {/* 4. CATEGORIES */}
          {section === "categories" && (
            <div className="space-y-6">
              <div className="liquid-glass-strong rounded-[26px] p-6">
                <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-[#13294b]">
                  <CarFront className="h-5 w-5 text-[#1769f5]" />
                  <span>دسته‌بندی خودروها ({formatNumberFa(cars.length)})</span>
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {cars.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-3 rounded-2xl border border-[#1769f5]/12 bg-white p-3"
                    >
                      <img
                        src={c.imageUrl}
                        alt={c.nameFa}
                        className="h-12 w-16 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#13294b]">{c.nameFa}</div>
                        <div className="text-[11px] text-[#5b7294]">
                          {c.manufacturer} · {formatNumberFa(c.partCount ?? 0)} قطعه
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="liquid-glass-strong rounded-[26px] p-6">
                <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-[#13294b]">
                  <Tag className="h-5 w-5 text-[#1769f5]" />
                  <span>گروه‌های قطعات بدنه</span>
                </h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  {STOREFRONT_CATEGORY_CARDS.map((cat) => {
                    const cnt = parts.filter((p) =>
                      cat.filterCategories.includes(p.category)
                    ).length;
                    return (
                      <div
                        key={cat.value}
                        className="flex items-center justify-between rounded-2xl border border-[#1769f5]/12 bg-white p-4 text-xs"
                      >
                        <span className="font-extrabold text-[#13294b]">{cat.label}</span>
                        <span className="tabular-nums rounded-lg bg-[#eaf4ff] px-2.5 py-1 font-bold text-[#1769f5]">
                          {formatNumberFa(cnt)} محصول
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 5. INVENTORY + GLOBAL AVAILABILITY */}
          {section === "inventory" && (
            <InventoryPanel
              parts={parts}
              csrfToken={csrfToken}
              allOutOfStock={settings.allOutOfStock}
              onUpdated={(nextParts, allOut) => {
                setParts(nextParts);
                setSettings((s) => ({ ...s, allOutOfStock: allOut }));
                void refreshAllPartsAndLogs();
              }}
              toast={toast}
            />
          )}

          {/* 6. DISCOUNTS */}
          {section === "discounts" && (
            <DiscountsPanel
              discounts={discounts}
              parts={parts}
              csrfToken={csrfToken}
              onChanged={(next) => {
                setDiscounts(next);
                void refreshAllPartsAndLogs();
              }}
              toast={toast}
            />
          )}

          {/* 7. ORDERS */}
          {section === "orders" && (
            <OrdersPanel
              orders={orders}
              csrfToken={csrfToken}
              onOrderUpdated={(id, patch) => {
                setOrders((prev) =>
                  prev.map((o) => (o.id === id ? { ...o, ...patch } : o))
                );
              }}
              toast={toast}
            />
          )}

          {/* 8. CUSTOMERS */}
          {section === "customers" && <CustomersPanel customers={customers} />}

          {/* 9. FINANCIAL REPORTS */}
          {section === "reports" && (
            <FinancialReportsPanel initialReport={initialReport} />
          )}

          {/* 10. SITE SETTINGS */}
          {section === "settings" && (
            <SettingsPanel
              initialSettings={settings}
              csrfToken={csrfToken}
              onSaved={setSettings}
              toast={toast}
            />
          )}

          {/* 11. SECURITY, 2FA, PASSWORD & AUDIT */}
          {section === "password" && (
            <AdminSecurityPanel
              user={user}
              csrfToken={csrfToken}
              logs={logs}
              onUserUpdated={(patch) => setUser((prev) => ({ ...prev, ...patch }))}
              onCsrfRotated={(nextToken) => setCsrfToken(nextToken)}
              onRefreshLogs={() => void refreshLogsOnly()}
              toast={toast}
            />
          )}
        </main>
      </div>

      {/* Edit Product Modal */}
      {editingPart && (
        <div
          onClick={() => setEditingPart(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-part-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#13294b]/50 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#1769f5]/12 pb-3">
              <h2 id="edit-part-modal-title" className="text-lg font-extrabold text-[#13294b]">
                ویرایش «{editingPart.nameFa}»
              </h2>
              <button
                type="button"
                aria-label="بستن پنجره ویرایش"
                onClick={() => setEditingPart(null)}
                className="btn-outline flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ProductFormPanel
              cars={cars}
              csrfToken={csrfToken}
              editingPart={editingPart}
              onSaved={(updated) => {
                setParts((prev) =>
                  prev.map((p) => (p.id === updated.id ? updated : p))
                );
                setEditingPart(null);
                toast("تغییرات محصول ذخیره شد");
                void refreshAllPartsAndLogs();
              }}
              onCancel={() => setEditingPart(null)}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId !== null && (
        <div
          onClick={() => setDeleteId(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-part-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#13294b]/50 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 id="delete-part-modal-title" className="text-base font-extrabold text-[#13294b]">حذف محصول</h3>
            <p className="mt-2 text-xs leading-6 text-[#5b7294]">
              آیا از حذف این محصول از کاتالوگ مطمئن هستید؟ برای توقف موقت فروش
              بهتر است از «مدیریت وضعیت» استفاده کنید.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => handleDeletePart(deleteId)}
                className="flex-1 cursor-pointer rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                بله، حذف شود
              </button>
              <button
                type="button"
                onClick={() => setDeleteId(null)}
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
