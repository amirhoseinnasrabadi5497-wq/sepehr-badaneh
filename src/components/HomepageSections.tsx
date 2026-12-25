"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ChevronDown,
  Layers,
  PackageCheck,
  SearchCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { toPersianDigits } from "@/lib/format";

const FAQS = [
  {
    q: "آیا قطعات هر خودرو فقط برای همان مدل نمایش داده می‌شوند؟",
    a: "بله. سازگاری خودروها در دیتابیس محصول به صورت صریح ثبت می‌شود و فیلتر خودرو تنها قطعاتی را نمایش می‌دهد که نام آن خودرو در فهرست سازگاری‌شان وجود داشته باشد.",
  },
  {
    q: "تفاوت وضعیت «ناموجود (توقف فروش)» با «تعداد صفر» چیست؟",
    a: "در سپهر بدنه این دو مفهوم مجزا هستند. فروشنده می‌تواند از بخش «مدیریت وضعیت تمام محصولات» فروش یک قطعه یا همه قطعات را متوقف کند، بدون آنکه تعداد واقعی موجودی انبار تغییر کند یا محصول حذف شود.",
  },
  {
    q: "روش‌های پرداخت در این نسخه چطور کار می‌کنند؟",
    a: "درگاه آنلاین، کارت‌به‌کارت با بارگذاری رسید، و سفارش تلفنی همگی در قالب یک پیش‌نمایش امن شبیه‌سازی شده‌اند. هیچ تراکنش بانکی واقعی انجام نمی‌شود.",
  },
  {
    q: "آیا قیمت‌ها و نظرات مشتریان ثبت‌شده در سایت واقعی هستند؟",
    a: "خیر. تمام قیمت‌ها، موجودی‌ها، سفارش‌های اولیه و نظرات بخش دیدگاه‌ها صرفاً داده‌های نمونه نمایشی هستند و نباید به عنوان قیمت بازار یا نظر مشتری واقعی در نظر گرفته شوند.",
  },
];

const DEMO_REVIEWS = [
  {
    name: "کاربر نمایشی ۱ (تهران)",
    car: "پژو ۲۰۶",
    text: "نمونه دیدگاه برای بررسی چیدمان کارت‌ها: دسته‌بندی قطعات و جدا بودن سمت چپ و راست انتخاب را سریع‌تر می‌کند.",
  },
  {
    name: "کاربر نمایشی ۲ (اصفهان)",
    car: "پژو پارس",
    text: "نمونه دیدگاه نمایشی: نمایش واضح کد فنی و سازگاری خودرو در صفحه محصول باعث کاهش اشتباه هنگام سفارش می‌شود.",
  },
  {
    name: "کاربر نمایشی ۳ (مشهد)",
    car: "شاهین",
    text: "نمونه دیدگاه نمایشی: مراحل ثبت سفارش، انتخاب باربری و بارگذاری رسید کارت‌به‌کارت روی موبایل روان و خوانا است.",
  },
];

export function HomepageSections() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* Dual Promotional Banners */}
      <section className="w-full overflow-x-clip py-10 sm:py-14">
        <div className="mx-auto grid w-full max-w-7xl gap-5 px-4 sm:px-6 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-l from-[#13294b] to-[#1769f5] p-6 text-white shadow-[0_20px_44px_-24px_rgba(23,105,245,0.55)] sm:p-8">
            <div className="relative z-10 max-w-sm">
              <span className="inline-block rounded-lg bg-white/18 px-2.5 py-1 text-[11px] font-bold backdrop-blur-md">
                جشنواره نمایشی
              </span>
              <h3 className="mt-3 text-xl font-extrabold sm:text-2xl">
                تخفیف گروهی چراغ‌های جلو
              </h3>
              <p className="mt-2 text-xs leading-6 text-[#eaf4ff]">
                کمپین‌های فعال در پنل مدیریت به صورت خودکار روی قیمت تمام محصولات
                هدف محاسبه و اعمال می‌شوند.
              </p>
              <Link
                href="/products?category=headlight"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#1769f5] transition-transform hover:scale-[1.02]"
              >
                <span>مشاهده چراغ‌های جلو</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            </div>
            <img
              src="/images/parts/headlight-206.webp"
              alt="چراغ جلو پژو ۲۰۶"
              className="pointer-events-none absolute -bottom-2 end-2 hidden h-40 w-40 object-contain drop-shadow-2xl opacity-95 sm:block"
            />
          </div>

          <div className="liquid-glass-ice relative overflow-hidden rounded-[26px] p-6 sm:p-8">
            <div className="relative z-10 max-w-sm">
              <span className="inline-block rounded-lg bg-[#1769f5]/12 px-2.5 py-1 text-[11px] font-bold text-[#1769f5]">
                پیشنهاد کاتالوگ
              </span>
              <h3 className="mt-3 text-xl font-extrabold text-[#13294b] sm:text-2xl">
                سپر جلو و عقب با تطابق دقیق
              </h3>
              <p className="mt-2 text-xs leading-6 text-[#3b5275]">
                امکان فیلتر همزمان خودرو، جهت قطعه (جلو / عقب / چپ / راست) و
                وضعیت موجودی برای یافتن قطعه موردنظر.
              </p>
              <Link
                href="/products?category=bumper"
                className="btn-primary mt-5 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                <span>مشاهده سپرها</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            </div>
            <img
              src="/images/parts/shahin-front-bumper.webp"
              alt="سپر جلو شاهین"
              className="pointer-events-none absolute bottom-1 end-2 hidden h-40 w-44 object-contain sm:block"
            />
          </div>
        </div>
      </section>

      {/* Why Choose Sepehr Badaneh */}
      <section className="w-full border-y border-[#1769f5]/12 bg-white/75 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="mb-8 text-center">
            <p className="text-xs font-bold text-[#1769f5]">ساختار شفاف انتخاب</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#13294b] sm:text-3xl">
              چرا سپهر بدنه؟
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <SearchCheck className="h-5 w-5" />,
                title: "تطابق صریح با خودرو",
                desc: "هر قطعه فقط برای خودروهایی نمایش داده می‌شود که در داده سازگاری آن ثبت شده باشد.",
              },
              {
                icon: <Layers className="h-5 w-5" />,
                title: "تصویر واقعی هر قطعه",
                desc: "تمام محصولات دارای تصویر اختصاصی و تفکیک‌شده بر اساس جهت و مدل هستند.",
              },
              {
                icon: <ShieldCheck className="h-5 w-5" />,
                title: "مدیریت دقیق موجودی",
                desc: "کنترل مجزا برای توقف فروش سراسری یا انتخابی بدون پاک شدن تعداد موجودی انبار.",
              },
              {
                icon: <Truck className="h-5 w-5" />,
                title: "هماهنگی ارسال تخصصی",
                desc: "انتخاب میان باربری تخصصی بدنه، تیپاکس، پست ویژه و پیک اختصاصی در تسویه‌حساب.",
              },
            ].map((item) => (
              <div key={item.title} className="liquid-glass rounded-2xl p-5">
                <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf4ff] text-[#1769f5]">
                  {item.icon}
                </div>
                <h3 className="text-sm font-extrabold text-[#13294b]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-6 text-[#5b7294]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Purchase Guide */}
      <section className="w-full py-14 sm:py-18">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold text-[#1769f5]">مسیر ساده سفارش</p>
              <h2 className="mt-1 text-2xl font-extrabold text-[#13294b] sm:text-3xl">
                راهنمای خرید
              </h2>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: 1, title: "انتخاب مدل خودرو", icon: <SearchCheck className="h-4 w-4" />, desc: "مدل خودرو و نوع قطعه را از کاتالوگ یا جستجو انتخاب کنید." },
              { step: 2, title: "بررسی جهت و کد فنی", icon: <ShieldCheck className="h-4 w-4" />, desc: "سمت چپ یا راست، وضعیت رنگ و سازگاری خودرو را تأیید کنید." },
              { step: 3, title: "افزودن به سبد خرید", icon: <ShoppingBag className="h-4 w-4" />, desc: "تعداد را تنظیم کرده و تخفیف‌های فعال را در سبد ببینید." },
              { step: 4, title: "ثبت و پیگیری نمایشی", icon: <PackageCheck className="h-4 w-4" />, desc: "روش ارسال و پرداخت آزمایشی را انتخاب و کد پیگیری دریافت کنید." },
            ].map((s) => (
              <div key={s.step} className="surface-card relative rounded-2xl p-5">
                <span className="tabular-nums inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#1769f5] text-xs font-extrabold text-white">
                  {toPersianDigits(s.step)}
                </span>
                <h3 className="mt-3 text-sm font-extrabold text-[#13294b]">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-6 text-[#5b7294]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Testimonials (explicitly labeled as sample placeholder content) */}
      <section className="w-full border-y border-[#1769f5]/12 bg-[#eaf4ff]/45 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="inline-block rounded-lg border border-[#1769f5]/20 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1769f5]">
                داده‌های نمونه نمایشی
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-[#13294b] sm:text-3xl">
                دیدگاه‌های نمونه کاربران
              </h2>
            </div>
            <p className="text-[11px] text-[#5b7294]">
              این بخش فقط برای نمایش طرح دیدگاه‌ها است و نظر مشتری واقعی نیست.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {DEMO_REVIEWS.map((rev) => (
              <article key={rev.name} className="liquid-glass-strong rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#13294b]">{rev.name}</span>
                  <span className="rounded-lg bg-[#eaf4ff] px-2 py-0.5 text-[10.5px] font-bold text-[#1769f5]">
                    {rev.car}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-7 text-[#3b5275]">{rev.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="w-full py-14 sm:py-20">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          <div className="mb-8 text-center">
            <p className="text-xs font-bold text-[#1769f5]">پاسخ به سوالات رایج</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#13294b] sm:text-3xl">
              پرسش‌های متداول
            </h2>
          </div>

          <div className="space-y-2.5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="liquid-glass overflow-hidden rounded-2xl"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-start text-sm font-bold text-[#13294b] transition-colors hover:bg-[#eaf4ff]/50"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#1769f5] transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-[#1769f5]/10 px-5 pb-4 pt-3 text-xs leading-7 text-[#3b5275]">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
