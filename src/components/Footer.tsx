import Link from "next/link";
import { Award, Clock, MapPin, Phone, ShieldCheck } from "lucide-react";
import { BrandCrest } from "./Navbar";
import { toPersianDigits } from "@/lib/format";

interface FooterProps {
  contactPhone?: string;
  contactAddress?: string;
  contactHours?: string;
}

export function Footer({
  contactPhone = "021-33990000",
  contactAddress = "تهران، بازار لوازم یدکی (آدرس نمایشی)",
  contactHours = "شنبه تا پنج‌شنبه · ۹ تا ۱۹",
}: FooterProps) {
  return (
    <footer className="border-t border-[#CBD5E1]/45 bg-[#EEF4FA]">
      <div className="mx-auto w-full max-w-[1380px] px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Right: Brand Summary & Monochrome Social Icons */}
          <div className="lg:col-span-3">
            <div className="flex items-center gap-2.5">
              <BrandCrest className="h-10 w-10" />
              <div>
                <div className="text-base font-extrabold text-[#0F172A]">سپهر بدنه</div>
                <div
                  className="text-[10px] font-bold tracking-[0.14em] text-[#2563EB]"
                  dir="ltr"
                >
                  SEPEHR BADANEH
                </div>
              </div>
            </div>
            <p className="mt-3.5 text-xs leading-7 text-[#475569]">
              مرجع تخصصی قطعات بدنه و ظاهری خودروهای ایرانی با تطبیق دقیق خودرو و
              نمایش واضح کد فنی. این نسخه یک پیش‌نمایش نمایشی است.
            </p>
            <div className="mt-4 flex items-center gap-2.5 text-[#64748B]">
              {[
                {
                  label: "اینستاگرام (نمایشی)",
                  path: (
                    <>
                      <rect x="3" y="3" width="18" height="18" rx="5" strokeWidth="1.7" />
                      <circle cx="12" cy="12" r="4" strokeWidth="1.7" />
                      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                    </>
                  ),
                },
                {
                  label: "تلگرام (نمایشی)",
                  path: (
                    <path
                      d="M21 4L3 11.2l6.6 2.1L17.8 7l-6.1 8.1v4.4l3.2-3 4.3 2.5L21 4z"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                  ),
                },
                {
                  label: "لینکدین (نمایشی)",
                  path: (
                    <>
                      <rect x="3" y="3" width="18" height="18" rx="3" strokeWidth="1.7" />
                      <path d="M8 10.5V16M8 8v.1M12 16v-3.2c0-1.5 1-2.3 2.1-2.3s1.9.8 1.9 2.3V16" strokeWidth="1.7" strokeLinecap="round" />
                    </>
                  ),
                },
              ].map((soc) => (
                <a
                  key={soc.label}
                  href="#footer-notice"
                  aria-label={soc.label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#94A3B8]/25 bg-white/75 text-[#64748B] transition-colors hover:border-[#2563EB]/40 hover:text-[#2563EB]"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" aria-hidden="true">
                    {soc.path}
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Guide */}
          <div className="lg:col-span-2">
            <h3 className="mb-3.5 text-sm font-extrabold text-[#0F172A]">راهنمای خرید</h3>
            <ul className="space-y-2 text-xs font-medium text-[#475569]">
              <li>
                <Link href="/order-payment-policy" className="hover:text-[#2563EB]">
                  شرایط سفارش و پرداخت
                </Link>
              </li>
              <li>
                <Link href="/shipping-policy" className="hover:text-[#2563EB]">
                  ارسال و تحویل
                </Link>
              </li>
              <li>
                <Link href="/returns-policy" className="hover:text-[#2563EB]">
                  مرجوعی و شکایات
                </Link>
              </li>
              <li>
                <Link href="/warranty-policy" className="hover:text-[#2563EB]">
                  ضمانت و اصالت
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#2563EB]">
                  قوانین و مقررات
                </Link>
              </li>
            </ul>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="mb-3.5 text-sm font-extrabold text-[#0F172A]">دسترسی سریع</h3>
            <ul className="space-y-2 text-xs font-medium text-[#475569]">
              <li>
                <Link href="/products" className="hover:text-[#2563EB]">
                  کاتالوگ محصولات
                </Link>
              </li>
              <li>
                <Link href="/#cars" className="hover:text-[#2563EB]">
                  برندهای خودرو
                </Link>
              </li>
              <li>
                <Link href="/#anatomy" className="hover:text-[#2563EB]">
                  آناتومی تعاملی
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[#2563EB]">
                  حساب کاربری
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#2563EB]">
                  درباره ما
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#2563EB]">
                  حریم خصوصی
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-2">
            <h3 className="mb-3.5 text-sm font-extrabold text-[#0F172A]">تماس با ما</h3>
            <ul className="space-y-2.5 text-xs text-[#475569]">
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                <span className="tabular-nums font-semibold" dir="ltr">
                  {toPersianDigits(contactPhone)}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                <span>{contactAddress}</span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                <span>{contactHours}</span>
              </li>
            </ul>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <Link
                href="/contact"
                className="btn-outline inline-flex items-center rounded-xl px-3 py-1.5 text-[11px] font-bold text-[#0F172A]"
              >
                پشتیبانی
              </Link>
              <Link
                href="/admin"
                className="btn-outline inline-flex items-center rounded-xl px-3 py-1.5 text-[11px] font-bold text-[#2563EB]"
              >
                پنل فروشنده
              </Link>
            </div>
          </div>

          {/* Left: Trust Seal Placeholders (honestly labeled as pre-launch) */}
          <div className="lg:col-span-3">
            <h3 className="mb-3.5 text-sm font-extrabold text-[#0F172A]">نمادها و مجوزها</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="liquid-glass flex flex-col items-center justify-center rounded-2xl px-2 py-3 text-center">
                <ShieldCheck className="h-6 w-6 text-[#0EA5E9]" />
                <span className="mt-1.5 text-[10.5px] font-bold text-[#0F172A]">اینماد (نمونه)</span>
                <span className="text-[9.5px] text-[#64748B]">در انتظار اخذ</span>
              </div>
              <div className="liquid-glass flex flex-col items-center justify-center rounded-2xl px-2 py-3 text-center">
                <Award className="h-6 w-6 text-[#2563EB]" />
                <span className="mt-1.5 text-[10.5px] font-bold text-[#0F172A]">ساماندهی (نمونه)</span>
                <span className="text-[9.5px] text-[#64748B]">غیرفعال در دمو</span>
              </div>
            </div>
          </div>
        </div>

        <div
          id="footer-notice"
          className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[#CBD5E1]/45 pt-5 text-[11px] text-[#64748B] sm:flex-row"
        >
          <p>
            © {toPersianDigits(1405)} سپهر بدنه — تمام حقوق محفوظ است (نسخه پیش از راه‌اندازی).
          </p>
          <p>درگاه پرداخت بانکی واقعی و اینماد روی این نسخه نمایشی فعال نیستند.</p>
        </div>
      </div>
    </footer>
  );
}
