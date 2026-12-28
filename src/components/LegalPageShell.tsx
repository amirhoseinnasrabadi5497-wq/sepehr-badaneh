import Link from "next/link";
import { AlertTriangle, ArrowRight, FileText } from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import type { StoreSettings } from "@/lib/types";

export const LEGAL_NAV_LINKS = [
  { href: "/terms", label: "قوانین و مقررات" },
  { href: "/privacy", label: "حریم خصوصی" },
  { href: "/order-payment-policy", label: "ثبت سفارش و پرداخت" },
  { href: "/shipping-policy", label: "ارسال و تحویل" },
  { href: "/returns-policy", label: "مرجوعی و شکایات" },
  { href: "/warranty-policy", label: "ضمانت و اصالت" },
  { href: "/about", label: "درباره ما" },
  { href: "/contact", label: "تماس با ما" },
] as const;

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

interface LegalPageShellProps {
  settings: StoreSettings;
  activePath: string;
  title: string;
  subtitle: string;
  sections: LegalSection[];
  ownerNotes?: string[];
}

export function LegalPageShell({
  settings,
  activePath,
  title,
  subtitle,
  sections,
  ownerNotes,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen text-[#13294b]">
      <Navbar announcementText={settings.announcementText} />

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3b5275] transition-colors hover:text-[#1769f5]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>بازگشت به صفحه اصلی</span>
          </Link>
        </div>

        {/* Truthful draft/review disclaimer banner */}
        <div
          role="note"
          className="mb-6 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-6 text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <strong>پیش‌نویس نیازمند تکمیل و بازبینی حقوقی:</strong> این صفحه صرفاً
            چارچوب اولیه برای نسخه پیش از راه‌اندازی «سپهر بدنه» است و مشاوره حقوقی
            قطعی محسوب نمی‌شود. پیش از انتشار عمومی، تمام بخش‌های دارای{" "}
            <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">
              [...]
            </code>{" "}
            باید توسط مالک کسب‌وکار تکمیل و توسط مشاور حقوقی واجد صلاحیت بررسی شوند.
            همچنین هیچ درگاه پرداخت فعال بانکی یا نماد اعتماد الکترونیکی (اینماد) روی
            این نسخه فعال نیست.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3">
            <nav
              aria-label="صفحات قوانین و اطلاعات"
              className="liquid-glass-strong rounded-3xl p-4"
            >
              <div className="mb-3 flex items-center gap-2 border-b border-[#1769f5]/12 px-2 pb-2.5 text-xs font-extrabold text-[#13294b]">
                <FileText className="h-4 w-4 text-[#1769f5]" />
                <span>قوانین و اطلاعات</span>
              </div>
              <ul className="space-y-1 text-xs font-bold">
                {LEGAL_NAV_LINKS.map((item) => {
                  const active = item.href === activePath;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`block rounded-xl px-3.5 py-2.5 transition-colors ${
                          active
                            ? "bg-[#1769f5] text-white shadow-sm"
                            : "text-[#3b5275] hover:bg-[#eaf4ff] hover:text-[#1769f5]"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Main Legal Content */}
          <article className="liquid-glass-strong space-y-6 rounded-[28px] p-6 sm:p-8 lg:col-span-9">
            <header className="border-b border-[#1769f5]/12 pb-5">
              <h1 className="text-2xl font-extrabold text-[#13294b] sm:text-3xl">
                {title}
              </h1>
              <p className="mt-2 text-xs leading-6 text-[#5b7294] sm:text-sm">
                {subtitle}
              </p>
              <p className="mt-2 text-[11px] font-semibold text-[#7c92b3]">
                نسخه پیش‌نویس: دی ۱۴۰۵ (نیازمند تأیید نهایی مالک)
              </p>
            </header>

            <div className="space-y-6">
              {sections.map((section) => (
                <section key={section.title} className="space-y-2.5">
                  <h2 className="text-base font-extrabold text-[#13294b] sm:text-lg">
                    {section.title}
                  </h2>
                  {section.paragraphs?.map((p, idx) => (
                    <p
                      key={idx}
                      className="text-xs leading-7 text-[#3b5275] sm:text-[13px]"
                    >
                      {p}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-inside list-disc space-y-1.5 ps-1 text-xs leading-7 text-[#3b5275] sm:text-[13px]">
                      {section.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            {ownerNotes && ownerNotes.length > 0 && (
              <div className="rounded-2xl border border-[#1769f5]/18 bg-[#eaf4ff]/65 p-4 text-xs leading-7 text-[#13294b]">
                <h3 className="mb-1.5 font-extrabold">
                  موارد نیازمند تکمیل یا تأیید حقوقی توسط مالک:
                </h3>
                <ul className="list-inside list-disc space-y-1">
                  {ownerNotes.map((n, idx) => (
                    <li key={idx}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        </div>
      </main>

      <Footer
        contactPhone={settings.contactPhone}
        contactAddress={settings.contactAddress}
        contactHours={settings.contactHours}
      />
      <CartDrawer />
    </div>
  );
}
