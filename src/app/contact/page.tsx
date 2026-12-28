import { getStoreSettings } from "@/lib/catalog";
import { LegalPageShell } from "@/components/LegalPageShell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function ContactPage() {
  const settings = getStoreSettings();
  return (
    <LegalPageShell
      settings={settings}
      activePath="/contact"
      title="تماس با ما"
      subtitle="اطلاعات تماس رسمی فروشگاه (در نسخه فعلی با مقادیر نگهدارنده نمایشی)."
      sections={[
        {
          title: "اطلاعات تماس نیازمند تکمیل توسط مالک",
          paragraphs: [
            "برای حفظ شفافیت و رعایت الزامات احراز هویت فروشگاه‌های اینترنتی (از جمله دریافت اینماد)، اطلاعات تماس زیر باید پیش از راه‌اندازی رسمی با مشخصات واقعی و قابل استعلام جایگزین شوند:",
          ],
          bullets: [
            "نام کامل بهره‌بردار: [نام شخص حقیقی یا شرکت ثبت‌شده]",
            "تلفن ثابت پاسخ‌گویی: [شماره تلفن ثابت تأییدشده با پیش‌شماره]",
            "پست الکترونیکی رسمی: [پست الکترونیکی رسمی روی دامنه فروشگاه]",
            "نشانی فیزیکی و کد پستی: [نشانی کامل فروشگاه/انبار] — کد پستی: [کد پستی ۱۰ رقمی]",
            "ساعات پاسخ‌گویی: [روزها و ساعات رسمی پاسخ‌گویی]",
          ],
        },
        {
          title: "مقادیر موقت تنظیم‌شده در محیط نمایشی",
          paragraphs: [
            `تلفن نمایشی پنل: ${settings.contactPhone} · نشانی نمایشی: ${settings.contactAddress} · ساعات نمایشی: ${settings.contactHours}. این مقادیر واقعی نیستند و نباید برای مراجعه یا واریز وجه استفاده شوند.`,
          ],
        },
      ]}
      ownerNotes={[
        "دریافت خط تلفن ثابت به نام مالک/شرکت و کد پستی تأییدشده جهت ثبت در سامانه اینماد.",
        "جایگزینی مقادیر نمایشی در تنظیمات سایت (/admin) پیش از انتشار عمومی.",
      ]}
    />
  );
}
