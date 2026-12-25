import type {
  OrderStatus,
  PartCategory,
  PaymentMethod,
  PaymentStatus,
  ShippingMethod,
  ShippingStatus,
} from "./types";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatToman(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  const withCommas = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  return `${toPersianDigits(withCommas)} تومان`;
}

export function formatNumberFa(num: number): string {
  const withCommas = Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  return toPersianDigits(withCommas);
}

export function calcFinalPrice(priceToman: number, discountPercent: number): number {
  const price = Math.max(0, Math.round(priceToman));
  const discount = Math.min(95, Math.max(0, Math.round(discountPercent)));
  if (discount === 0) return price;
  return Math.round((price * (100 - discount)) / 100);
}

export function formatDateFa(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function formatShortDateFa(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export const CATEGORY_LABELS: Record<PartCategory, string> = {
  bumper: "سپر جلو و عقب",
  fender: "گلگیر",
  hood: "کاپوت",
  door: "درب خودرو",
  headlight: "چراغ جلو",
  taillight: "چراغ عقب",
  mirror: "آینه جانبی",
  grille: "جلوپنجره",
  trunk: "درب صندوق",
  foglamp: "مه‌شکن",
  accessories: "متعلقات بدنه",
};

export const STOREFRONT_CATEGORY_CARDS: {
  value: PartCategory | "accessories_group";
  filterCategories: PartCategory[];
  label: string;
  shortDesc: string;
}[] = [
  { value: "bumper", filterCategories: ["bumper"], label: "سپر جلو و عقب", shortDesc: "پوسته خام و رنگی با قالب فابریک" },
  { value: "fender", filterCategories: ["fender"], label: "گلگیر", shortDesc: "ورق فولادی و آستردار جلو و عقب" },
  { value: "hood", filterCategories: ["hood"], label: "کاپوت", shortDesc: "درب موتور پرس دقیق و ضدزنگ" },
  { value: "door", filterCategories: ["door"], label: "درب خودرو", shortDesc: "درب کامل و روکش جانبی فابریک" },
  { value: "headlight", filterCategories: ["headlight"], label: "چراغ جلو", shortDesc: "کریستالی، لنزی و دی‌لایت‌دار" },
  { value: "taillight", filterCategories: ["taillight"], label: "چراغ عقب", shortDesc: "خطر عقب شفاف، دودی و LED" },
  { value: "mirror", filterCategories: ["mirror"], label: "آینه جانبی", shortDesc: "برقی، تاشو و راهنمادار" },
  { value: "grille", filterCategories: ["grille"], label: "جلوپنجره", shortDesc: "طرح فابریک با توری مقاوم" },
  { value: "accessories_group", filterCategories: ["trunk", "foglamp", "accessories"], label: "متعلقات بدنه", shortDesc: "مه‌شکن، زه و قطعات درب صندوق" },
];

export const CATEGORY_LIST: { value: PartCategory; label: string }[] = (
  Object.entries(CATEGORY_LABELS) as [PartCategory, string][]
).map(([value, label]) => ({ value, label }));

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  registered: "ثبت شده",
  pending_payment: "در انتظار پرداخت",
  reviewing: "در حال بررسی",
  ready_to_ship: "آماده ارسال",
  completed: "تکمیل شده",
  cancelled: "لغو شده",
  pending: "ثبت شده",
  confirmed: "در حال بررسی",
  shipped: "آماده ارسال",
};

export const ORDER_STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "registered", label: "ثبت شده" },
  { value: "pending_payment", label: "در انتظار پرداخت" },
  { value: "reviewing", label: "در حال بررسی" },
  { value: "ready_to_ship", label: "آماده ارسال" },
  { value: "completed", label: "تکمیل شده" },
  { value: "cancelled", label: "لغو شده" },
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  online_demo: "درگاه آنلاین (شبیه‌سازی)",
  card_to_card: "کارت‌به‌کارت",
  phone: "سفارش تلفنی",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "در انتظار پرداخت",
  simulated_paid: "پرداخت آزمایشی ثبت شد",
  receipt_uploaded: "رسید بارگذاری شده (در انتظار بررسی)",
  awaiting_call: "در انتظار تماس هماهنگی",
  cancelled: "لغو شده",
};

export const SHIPPING_METHOD_LABELS: Record<ShippingMethod, string> = {
  barbari: "باربری تخصصی بدنه (پس‌کرایه)",
  tipax: "تیپاکس اکسپرس",
  post: "پست ویژه قطعات سبک",
  tehran_courier: "پیک اختصاصی تهران",
};

export const SHIPPING_STATUS_LABELS: Record<ShippingStatus, string> = {
  pending: "در انتظار پردازش",
  processing: "در حال آماده‌سازی",
  ready: "آماده تحویل به حمل‌ونقل",
  shipped: "تحویل باربری / پیک",
  delivered: "تحویل‌شده به مشتری",
};

export const SIDE_OPTIONS = [
  "جلو",
  "عقب",
  "چپ",
  "راست",
  "جلو چپ",
  "جلو راست",
  "عقب چپ",
  "عقب راست",
  "جفت",
];

export const IRAN_PROVINCES = [
  "تهران",
  "البرز",
  "اصفهان",
  "فارس",
  "خراسان رضوی",
  "آذربایجان شرقی",
  "آذربایجان غربی",
  "مازندران",
  "گیلان",
  "خوزستان",
  "کرمان",
  "یزد",
  "قم",
  "قزوین",
  "همدان",
  "مرکزی",
  "زنجان",
  "کرمانشاه",
  "لرستان",
  "گلستان",
  "هرمزگان",
  "بوشهر",
  "سمنان",
  "اردبیل",
  "کردستان",
  "سیستان و بلوچستان",
  "چهارمحال و بختیاری",
  "کهگیلویه و بویراحمد",
  "ایلام",
  "خراسان شمالی",
  "خراسان جنوبی",
];

export function isPartPurchasable(part: {
  isAvailable: boolean;
  stockCount: number;
}): boolean {
  return part.isAvailable && part.stockCount > 0;
}

export function isValidImagePath(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/images/")) {
    return !trimmed.includes("..") && !trimmed.includes("\\");
  }
  if (trimmed.startsWith("/api/uploads/")) {
    return /^\/api\/uploads\/[a-f0-9-]+\.(jpg|png|webp)$/.test(trimmed);
  }
  return false;
}
