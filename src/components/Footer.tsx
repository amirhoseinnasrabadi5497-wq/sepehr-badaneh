import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";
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
    <footer className="border-t border-[#1769f5]/14 bg-white">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Summary */}
          <div>
            <div className="flex items-center gap-2.5">
              <BrandCrest className="h-10 w-10" />
              <div>
                <div className="text-base font-extrabold text-[#13294b]">سپهر بدنه</div>
                <div
                  className="text-[10px] font-bold tracking-[0.14em] text-[#1769f5]"
                  dir="ltr"
                >
                  SEPEHR BADANEH
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-7 text-[#5b7294]">
              مرجع تخصصی قطعات بدنه و ظاهری خودروهای ایرانی. این وب‌سایت یک نمونه
              تعاملی نمایشی است؛ قیمت‌ها، موجودی‌ها و اطلاعات تماس واقعی نیستند.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="mb-3 text-sm font-extrabold text-[#13294b]">دسترسی سریع</h3>
            <ul className="space-y-2 text-xs font-medium text-[#3b5275]">
              <li>
                <Link href="/products" className="hover:text-[#1769f5]">
                  کاتالوگ کامل محصولات
                </Link>
              </li>
              <li>
                <Link href="/#cars" className="hover:text-[#1769f5]">
                  دسته‌بندی خودروها
                </Link>
              </li>
              <li>
                <Link href="/#categories" className="hover:text-[#1769f5]">
                  دسته‌بندی قطعات بدنه
                </Link>
              </li>
              <li>
                <Link href="/checkout" className="hover:text-[#1769f5]">
                  سبد خرید و تسویه‌حساب
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[#1769f5]">
                  حساب کاربری
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#1769f5]">
                  درباره ما
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#1769f5]">
                  تماس با ما
                </Link>
              </li>
            </ul>
          </div>

          {/* Popular Vehicles */}
          <div>
            <h3 className="mb-3 text-sm font-extrabold text-[#13294b]">خودروهای پرطرفدار</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-medium text-[#3b5275]">
              {[
                ["peugeot-206", "پژو ۲۰۶"],
                ["peugeot-pars", "پژو پارس"],
                ["samand", "سمند"],
                ["dena", "دنا"],
                ["dena-plus", "دنا پلاس"],
                ["tiba", "تیبا"],
                ["saina", "ساینا"],
                ["quick", "کوییک"],
                ["shahin", "شاهین"],
              ].map(([slug, label]) => (
                <li key={slug}>
                  <Link
                    href={`/products?car=${slug}`}
                    className="hover:text-[#1769f5]"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="mb-3 text-sm font-extrabold text-[#13294b]">
              ارتباط و پشتیبانی (نمایشی)
            </h3>
            <ul className="space-y-2.5 text-xs text-[#3b5275]">
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#1769f5]" />
                <span className="tabular-nums font-semibold" dir="ltr">
                  {toPersianDigits(contactPhone)}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1769f5]" />
                <span>{contactAddress}</span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#1769f5]" />
                <span>{contactHours}</span>
              </li>
            </ul>
            <div className="mt-4">
              <Link
                href="/admin"
                className="btn-outline inline-flex items-center rounded-xl px-3.5 py-2 text-xs font-bold text-[#1769f5]"
              >
                ورود به پنل مدیریت فروشنده
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-[#1769f5]/12 pt-5">
          <div className="mb-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-semibold text-[#3b5275]">
            <Link href="/terms" className="hover:text-[#1769f5]">قوانین و مقررات</Link>
            <Link href="/privacy" className="hover:text-[#1769f5]">حریم خصوصی</Link>
            <Link href="/order-payment-policy" className="hover:text-[#1769f5]">شرایط سفارش و پرداخت</Link>
            <Link href="/shipping-policy" className="hover:text-[#1769f5]">ارسال و تحویل</Link>
            <Link href="/returns-policy" className="hover:text-[#1769f5]">مرجوعی و شکایات</Link>
            <Link href="/warranty-policy" className="hover:text-[#1769f5]">ضمانت و اصالت</Link>
          </div>
          <div className="flex flex-col items-center justify-between gap-2 text-[11px] text-[#5b7294] sm:flex-row">
            <p>© {toPersianDigits(1405)} سپهر بدنه — پروژه نمونه پیش از راه‌اندازی تجارت الکترونیک.</p>
            <p>درگاه پرداخت واقعی و اینماد روی این نسخه فعال نیستند.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
