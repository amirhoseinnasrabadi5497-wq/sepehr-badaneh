import { z } from "zod";
import { isValidImagePath } from "./format";
import { isValidIranianMobile } from "./phone";

export const PART_CATEGORIES = [
  "bumper",
  "headlight",
  "taillight",
  "hood",
  "fender",
  "door",
  "mirror",
  "grille",
  "trunk",
  "foglamp",
  "accessories",
] as const;

export const ORDER_STATUSES = [
  "registered",
  "pending_payment",
  "reviewing",
  "ready_to_ship",
  "completed",
  "cancelled",
  "pending",
  "confirmed",
  "shipped",
] as const;

export const PAYMENT_METHODS = ["online_demo", "card_to_card", "phone"] as const;

export const PAYMENT_STATUSES = [
  "pending",
  "simulated_paid",
  "receipt_uploaded",
  "awaiting_call",
  "cancelled",
] as const;

export const SHIPPING_METHODS = [
  "barbari",
  "tipax",
  "post",
  "tehran_courier",
] as const;

export const SHIPPING_STATUSES = [
  "pending",
  "processing",
  "ready",
  "shipped",
  "delivered",
] as const;

const safeImageSchema = z
  .string()
  .trim()
  .min(1, "تصویر قطعه الزامی است")
  .max(260)
  .refine(isValidImagePath, "مسیر تصویر مجاز نیست");

const optionalReceiptImageSchema = z
  .string()
  .trim()
  .max(260)
  .refine(
    (v) => !v || /^\/api\/admin\/receipts\/[a-f0-9-]+\.(jpg|png|webp)$/.test(v),
    "مسیر تصویر رسید نامعتبر است"
  )
  .optional()
  .default("");

export const loginSchema = z.object({
  username: z.string().trim().min(2, "نام کاربری وارد شود").max(64),
  password: z.string().min(6, "رمز عبور نامعتبر است").max(200),
  totpCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{6,24}$/)
    .optional()
    .or(z.literal("")),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "رمز فعلی الزامی است").max(200),
    newPassword: z
      .string()
      .min(10, "رمز جدید حداقل باید ۱۰ کاراکتر باشد")
      .max(200)
      .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v), {
        message: "رمز جدید باید شامل حروف بزرگ، کوچک و عدد باشد",
      }),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "تکرار رمز عبور مطابقت ندارد",
    path: ["confirmPassword"],
  });

export const partCreateSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(3, "کد فنی حداقل ۳ کاراکتر باشد")
    .max(40)
    .regex(/^[A-Za-z0-9-_]+$/, "کد فنی فقط شامل حروف انگلیسی، عدد، - و _ است"),
  carId: z.coerce.number().int().positive("انتخاب خودرو الزامی است"),
  compatibleCarIds: z.array(z.coerce.number().int().positive()).max(20).optional().default([]),
  category: z.enum(PART_CATEGORIES),
  nameFa: z.string().trim().min(3, "نام قطعه حداقل ۳ کاراکتر باشد").max(120),
  brandOrigin: z.string().trim().min(2).max(60).default("نمونه نمایشی"),
  materialNote: z.string().trim().max(80).default(""),
  colorStatus: z.string().trim().max(40).default("خام"),
  side: z.string().trim().max(24).default("جلو"),
  priceToman: z.coerce
    .number()
    .int("قیمت باید عدد صحیح باشد")
    .min(10_000, "قیمت حداقل ۱۰٬۰۰۰ تومان است")
    .max(500_000_000, "قیمت خارج از بازه مجاز است"),
  discountPercent: z.coerce
    .number()
    .int("درصد تخفیف باید عدد صحیح باشد")
    .min(0)
    .max(95, "حداکثر تخفیف ۹۵ درصد است")
    .default(0),
  stockCount: z.coerce
    .number()
    .int("موجودی باید عدد صحیح باشد")
    .min(0)
    .max(100_000),
  isAvailable: z.boolean().default(true),
  soldCount: z.coerce.number().int().min(0).max(1_000_000).default(0),
  imageUrl: safeImageSchema,
  galleryUrls: z.array(safeImageSchema).max(6).optional().default([]),
  weightKg: z.coerce.number().min(0).max(200).optional().default(0),
  description: z.string().trim().max(1200).default(""),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const partPatchSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Za-z0-9-_]+$/)
    .optional(),
  carId: z.coerce.number().int().positive().optional(),
  compatibleCarIds: z.array(z.coerce.number().int().positive()).max(20).optional(),
  category: z.enum(PART_CATEGORIES).optional(),
  nameFa: z.string().trim().min(3).max(120).optional(),
  brandOrigin: z.string().trim().min(2).max(60).optional(),
  materialNote: z.string().trim().max(80).optional(),
  colorStatus: z.string().trim().max(40).optional(),
  side: z.string().trim().max(24).optional(),
  priceToman: z.coerce.number().int().min(10_000).max(500_000_000).optional(),
  discountPercent: z.coerce.number().int().min(0).max(95).optional(),
  stockCount: z.coerce.number().int().min(0).max(100_000).optional(),
  isAvailable: z.boolean().optional(),
  soldCount: z.coerce.number().int().min(0).max(1_000_000).optional(),
  imageUrl: safeImageSchema.optional(),
  galleryUrls: z.array(safeImageSchema).max(6).optional(),
  weightKg: z.coerce.number().min(0).max(200).optional(),
  description: z.string().trim().max(1200).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const carPatchSchema = z.object({
  nameFa: z.string().trim().min(2).max(60).optional(),
  tagline: z.string().trim().max(140).optional(),
  years: z.string().trim().max(40).optional(),
  isActive: z.boolean().optional(),
});

export const orderCreateSchema = z.object({
  customerName: z.string().trim().min(2, "نام و نام خانوادگی وارد شود").max(80),
  customerPhone: z
    .string()
    .trim()
    .optional()
    .default(""),
  province: z.string().trim().max(60).optional().default(""),
  city: z.string().trim().min(2, "نام شهر وارد شود").max(60),
  address: z.string().trim().min(8, "آدرس کامل‌تر وارد کنید").max(350),
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{10}|[۰-۹]{10}|)$/, "کد پستی باید ۱۰ رقم باشد")
    .optional()
    .default(""),
  note: z.string().trim().max(400).optional().default(""),
  shippingMethod: z.enum(SHIPPING_METHODS).optional().default("barbari"),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default("phone"),
  simulatePaid: z.boolean().optional().default(false),
  receiptImageUrl: optionalReceiptImageSchema,
  items: z
    .array(
      z.object({
        partId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().min(1).max(20),
      })
    )
    .min(1, "سبد خرید خالی است")
    .max(30),
});

export const orderStatusPatchSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  shippingStatus: z.enum(SHIPPING_STATUSES).optional(),
});

export const availabilityBulkSchema = z.object({
  action: z.enum([
    "unavailable_all",
    "restore_all",
    "unavailable_selected",
    "restore_selected",
  ]),
  partIds: z.array(z.coerce.number().int().positive()).max(500).optional().default([]),
});

export const discountCreateSchema = z
  .object({
    title: z.string().trim().min(2, "عنوان کمپین تخفیف وارد شود").max(100),
    type: z.enum(["percent", "fixed"]),
    value: z.coerce.number().int().min(1, "مقدار تخفیف باید مثبت باشد"),
    scope: z.enum(["all", "category", "product", "group"]),
    targetCategory: z.enum(PART_CATEGORIES).nullable().optional(),
    targetPartIds: z.array(z.coerce.number().int().positive()).max(200).optional().default([]),
    startsAt: z.string().trim().nullable().optional(),
    expiresAt: z.string().trim().nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .superRefine((d, ctx) => {
    if (d.type === "percent" && d.value > 95) {
      ctx.addIssue({
        code: "custom",
        message: "تخفیف درصدی حداکثر ۹۵٪ می‌تواند باشد",
        path: ["value"],
      });
    }
    if (d.type === "fixed" && d.value < 1_000) {
      ctx.addIssue({
        code: "custom",
        message: "تخفیف مبلغی باید حداقل ۱٬۰۰۰ تومان باشد",
        path: ["value"],
      });
    }
    if (d.scope === "category" && !d.targetCategory) {
      ctx.addIssue({
        code: "custom",
        message: "برای تخفیف دسته‌ای باید دسته‌بندی را انتخاب کنید",
        path: ["targetCategory"],
      });
    }
    if ((d.scope === "product" || d.scope === "group") && d.targetPartIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "حداقل یک محصول را انتخاب کنید",
        path: ["targetPartIds"],
      });
    }
    if (d.startsAt && d.expiresAt && new Date(d.expiresAt) <= new Date(d.startsAt)) {
      ctx.addIssue({
        code: "custom",
        message: "تاریخ پایان باید بعد از تاریخ شروع باشد",
        path: ["expiresAt"],
      });
    }
  });

export const discountPatchSchema = z.object({
  title: z.string().trim().min(2).max(100).optional(),
  type: z.enum(["percent", "fixed"]).optional(),
  value: z.coerce.number().int().min(1).optional(),
  scope: z.enum(["all", "category", "product", "group"]).optional(),
  targetCategory: z.enum(PART_CATEGORIES).nullable().optional(),
  targetPartIds: z.array(z.coerce.number().int().positive()).max(200).optional(),
  startsAt: z.string().trim().nullable().optional(),
  expiresAt: z.string().trim().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const totpVerifySchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "کد ۶ رقمی وارد کنید"),
});

export const totpDisableSchema = z.object({
  currentPassword: z.string().min(1, "رمز عبور فعلی الزامی است").max(200),
});

export const storeSettingsPatchSchema = z.object({
  allOutOfStock: z.boolean().optional(),
  storeName: z.string().trim().min(2).max(60).optional(),
  storeTagline: z.string().trim().max(140).optional(),
  announcementText: z.string().trim().max(180).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  contactAddress: z.string().trim().max(180).optional(),
  contactHours: z.string().trim().max(80).optional(),
  cardNumberDemo: z.string().trim().max(40).optional(),
  cardHolderDemo: z.string().trim().max(80).optional(),
  shippingNote: z.string().trim().max(260).optional(),
});

export const customerRegisterSchema = z.object({
  fullName: z.string().trim().min(2, "نام و نام خانوادگی وارد شود").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(09\d{9}|۰۹[۰-۹]{9})$/, "شماره موبایل معتبر وارد کنید"),
  email: z.string().trim().email("ایمیل معتبر نیست").optional().or(z.literal("")),
  password: z.string().min(6, "رمز عبور حداقل ۶ کاراکتر باشد").max(120),
});

export const customerLoginSchema = z.object({
  phone: z.string().trim().min(10, "شماره موبایل وارد شود").max(20),
  password: z.string().min(1, "رمز عبور وارد شود").max(120),
});

export const otpPurposeSchema = z.enum(["login", "register"]);

export const customerRequestOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(10, "شماره موبایل معتبر وارد کنید")
    .max(24)
    .refine(isValidIranianMobile, "شماره موبایل ایرانی معتبر وارد کنید (مثال: 09121234567)"),
  purpose: otpPurposeSchema.default("login"),
  fullName: z.string().trim().max(80).optional().default(""),
  email: z.string().trim().email("ایمیل معتبر نیست").max(120).optional().or(z.literal("")),
});

export const customerResendOtpSchema = z.object({
  challengeId: z.string().trim().min(12).max(64).regex(/^[A-Za-z0-9_-]+$/),
  phone: z
    .string()
    .trim()
    .min(10)
    .max(24)
    .refine(isValidIranianMobile, "شماره موبایل ایرانی معتبر وارد کنید"),
  purpose: otpPurposeSchema,
});

export const customerVerifyOtpSchema = z.object({
  challengeId: z.string().trim().min(12).max(64).regex(/^[A-Za-z0-9_-]+$/),
  phone: z
    .string()
    .trim()
    .min(10)
    .max(24)
    .refine(isValidIranianMobile, "شماره موبایل ایرانی معتبر وارد کنید"),
  purpose: otpPurposeSchema,
  code: z.string().trim().min(6, "کد ۶ رقمی وارد کنید").max(12),
  fullName: z.string().trim().max(80).optional().default(""),
  email: z.string().trim().email("ایمیل معتبر نیست").max(120).optional().or(z.literal("")),
});

export const customerProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "نام معتبر وارد کنید").max(80),
  email: z.string().trim().email("ایمیل معتبر نیست").max(120).optional().or(z.literal("")),
});

export const customerAddressSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(60),
  province: z.string().trim().min(1).max(60),
  city: z.string().trim().min(1).max(60),
  address: z.string().trim().min(5).max(350),
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{10}|[۰-۹]{10}|)$/, "کد پستی باید ۱۰ رقم باشد")
    .optional()
    .default(""),
  isDefault: z.boolean().optional().default(false),
});

export const customerAddressesUpdateSchema = z.object({
  addresses: z.array(customerAddressSchema).max(10),
});
