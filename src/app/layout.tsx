import type { Metadata } from "next";
import { CartProvider } from "@/components/CartContext";
import { ToastProvider } from "@/components/ToastContext";
import { WishlistProvider } from "@/components/WishlistContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "سپهر بدنه | مرجع تخصصی قطعات بدنه و ظاهری خودروهای ایرانی",
  description:
    "کاتالوگ نمایشی قطعات بدنه و روشنایی خودروهای ایرانی: پژو ۲۰۶، پارس، سمند، دنا، دنا پلاس، تیبا، ساینا، کوییک، شاهین، ۴۰۵، تارا و پراید.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen overflow-x-clip bg-[#F8FBFF] text-[#0F172A] antialiased">
        <ToastProvider>
          <WishlistProvider>
            <CartProvider>{children}</CartProvider>
          </WishlistProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
