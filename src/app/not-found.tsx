import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandCrest } from "@/components/Navbar";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-4">
      <div className="surface-card max-w-md rounded-3xl p-8 text-center">
        <BrandCrest className="mx-auto mb-4 h-11 w-11" />
        <p className="tabular-nums text-5xl font-extrabold text-[#2563eb]">۴۰۴</p>
        <h1 className="mt-2 text-lg font-bold text-[#0f172a]">صفحه پیدا نشد</h1>
        <p className="mt-2 text-sm text-[#475569]">
          مسیر مورد نظر در کاتالوگ سپهر بدنه وجود ندارد یا جابه‌جا شده است.
        </p>
        <Link
          href="/"
          className="btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
        >
          <ArrowRight className="h-4 w-4" />
          <span>بازگشت به فروشگاه</span>
        </Link>
      </div>
    </main>
  );
}
