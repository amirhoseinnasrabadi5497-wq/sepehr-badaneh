"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Factory,
  Headphones,
  Plus,
  ShieldCheck,
  Truck,
} from "lucide-react";

const WHY_ITEMS = [
  {
    icon: Factory,
    title: "خرید بی‌واسطه از تولیدکننده",
    desc: "حذف واسطه‌های اضافه با ساختار شفاف قیمت‌گذاری",
  },
  {
    icon: ShieldCheck,
    title: "ضمانت فیت‌بودن قطعه",
    desc: "نمایش صریح مدل و سال خودروهای سازگار پیش از سفارش",
  },
  {
    icon: Truck,
    title: "تحویل فوری در تهران و شهرستان‌ها",
    desc: "بسته‌بندی ایمن ویژه قطعات بدنه و ارسال با باربری تخصصی",
  },
  {
    icon: Headphones,
    title: "پشتیبانی آنلاین",
    desc: "پاسخ‌گویی برای تطبیق سمت چپ/راست و کد فنی قطعه",
  },
];

const FAQS = [
  {
    q: "آیا قطعات بدنه به صورت رنگ‌شده ارسال می‌شوند؟",
    a: "بسته به مدل خودرو، برخی سپرها و جلوپنجره‌ها به‌صورت رنگ‌شده شرکتی و قطعات ورق بدنه مانند کاپوت، گلگیر و درب معمولاً به‌صورت خام آستردار عرضه می‌شوند. وضعیت رنگ هر قطعه در صفحه محصول درج شده است.",
  },
  {
    q: "نحوه تضمین اصالت و سلامت فیزیکی کالا چگونه است؟",
    a: "سازگاری هر قطعه بر اساس کد فنی و مدل خودرو کنترل می‌شود و بسته‌بندی قطعات حساس (چراغ، سپر و درب) برای جلوگیری از آسیب در حمل‌ونقل با ضربه‌گیر انجام می‌شود.",
  },
  {
    q: "شرایط مرجوعی کالا در صورت عدم تطابق چیست؟",
    a: "پیش از نصب یا رنگ‌کاری، در صورت مغایرت قطعه با سفارش ثبت‌شده یا آسیب‌دیدگی در ارسال، امکان بررسی و ثبت درخواست مرجوعی مطابق صفحه رویه بازگشت کالا وجود دارد.",
  },
  {
    q: "آیا قیمت‌ها و پرداخت‌ها در این نسخه واقعی هستند؟",
    a: "خیر. این وب‌سایت یک پیش‌نمایش نمایشی پیش از راه‌اندازی است و تمام قیمت‌ها، موجودی‌ها و فرآیندهای پرداخت صرفاً جهت نمایش آزمایشی شبیه‌سازی شده‌اند.",
  },
];

export function HomepageSections() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <>
      {/* Why Choose Us Strip (4-Column Glass Cards) */}
      <section className="w-full py-10 sm:py-12">
        <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6">
          <h2 className="mb-6 text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            چرا سپهر بدنه؟
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
            {WHY_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="liquid-glass flex items-center gap-3.5 rounded-2xl px-4 py-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#0EA5E9]/20 bg-[#EDF4FB] text-[#2563EB]">
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[13px] font-extrabold text-[#0F172A]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-5 text-[#64748B]">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Full-Width Frosted FAQ Accordion */}
      <section id="faq" className="w-full py-10 sm:py-14">
        <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-6">
          <h2 className="mb-6 text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            پرسش‌های متداول
          </h2>

          <div className="space-y-2.5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="liquid-glass overflow-hidden rounded-2xl transition-shadow duration-200"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-start text-[13.5px] font-bold text-[#0F172A] transition-colors hover:bg-[#EDF4FB]/55 sm:text-sm"
                  >
                    <span>{item.q}</span>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 ${
                        isOpen
                          ? "rotate-45 border-[#2563EB]/30 bg-[#EFF6FF] text-[#2563EB]"
                          : "border-[#94A3B8]/25 bg-white/80 text-[#475569]"
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                    </span>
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
                        <p className="border-t border-[#94A3B8]/15 px-5 pb-4 pt-3 text-[13px] leading-7 text-[#475569]">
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
