import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "../src/lib/db";
import { hashPassword } from "../src/lib/security";

const ENV_LOCAL_PATH = path.join(process.cwd(), ".env.local");

function loadOrCreateEnvLocal(): { adminUsername: string; adminPassword: string } {
  const existing: Record<string, string> = {};
  if (fs.existsSync(ENV_LOCAL_PATH)) {
    for (const line of fs.readFileSync(ENV_LOCAL_PATH, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      existing[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }

  let changed = false;
  if (!existing.SESSION_SECRET || existing.SESSION_SECRET.length < 32) {
    existing.SESSION_SECRET = crypto.randomBytes(32).toString("hex");
    changed = true;
  }
  if (!existing.ADMIN_USERNAME) {
    existing.ADMIN_USERNAME = "admin";
    changed = true;
  }
  if (!existing.ADMIN_INITIAL_PASSWORD || existing.ADMIN_INITIAL_PASSWORD.length < 10) {
    const rand = crypto.randomBytes(9).toString("base64url");
    existing.ADMIN_INITIAL_PASSWORD = `Sb@${rand}9A`;
    changed = true;
  }

  if (changed) {
    const content = [
      "# Generated locally for Sepehr Badaneh. Do NOT commit to git.",
      `SESSION_SECRET=${existing.SESSION_SECRET}`,
      `ADMIN_USERNAME=${existing.ADMIN_USERNAME}`,
      `ADMIN_INITIAL_PASSWORD=${existing.ADMIN_INITIAL_PASSWORD}`,
      "",
    ].join("\n");
    fs.writeFileSync(ENV_LOCAL_PATH, content, { encoding: "utf8", mode: 0o600 });
  }

  return {
    adminUsername: existing.ADMIN_USERNAME,
    adminPassword: existing.ADMIN_INITIAL_PASSWORD,
  };
}

const CARS = [
  {
    slug: "peugeot-206",
    nameFa: "پژو ۲۰۶",
    nameEn: "Peugeot 206",
    manufacturer: "ایران‌خودرو",
    bodyStyle: "هاچ‌بک / SD",
    years: "۱۳۸۰ تا ۱۴۰۲",
    tagline: "کامل‌ترین موجودی سپر، چراغ، کاپوت و درب‌های تیپ ۲ و ۵.",
    imageUrl: "/images/cars/peugeot-206.jpg",
    accentColor: "#e99a3c",
    sortOrder: 1,
  },
  {
    slug: "peugeot-pars",
    nameFa: "پژو پارس",
    nameEn: "Peugeot Pars",
    manufacturer: "ایران‌خودرو",
    bodyStyle: "سدان",
    years: "۱۳۷۹ تا ۱۴۰۳",
    tagline: "سپرهای مهرخواه و سروصنعت، چراغ خطر دودی و گلگیر فابریک پارس.",
    imageUrl: "/images/cars/peugeot-pars.jpg",
    accentColor: "#e99a3c",
    sortOrder: 2,
  },
  {
    slug: "peugeot-405",
    nameFa: "پژو ۴۰۵",
    nameEn: "Peugeot 405",
    manufacturer: "ایران‌خودرو",
    bodyStyle: "سدان",
    years: "۱۳۶۹ تا ۱۳۹۹",
    tagline: "بدنه ورق گالوانیزه GLX و SLX با تطابق خط درز کارخانه.",
    imageUrl: "/images/cars/peugeot-405.jpg",
    accentColor: "#d9923b",
    sortOrder: 3,
  },
  {
    slug: "samand",
    nameFa: "سمند",
    nameEn: "IKCO Samand",
    manufacturer: "ایران‌خودرو",
    bodyStyle: "سدان",
    years: "۱۳۸۱ تا ۱۴۰۱",
    tagline: "قطعات بدنه و روشنایی سمند LX و سورن پلاس با ضمانت قالب.",
    imageUrl: "/images/cars/samand.jpg",
    accentColor: "#c8964e",
    sortOrder: 4,
  },
  {
    slug: "dena-plus",
    nameFa: "دنا پلاس",
    nameEn: "IKCO Dena Plus",
    manufacturer: "ایران‌خودرو",
    bodyStyle: "سدان",
    years: "۱۳۹۶ تا ۱۴۰۴",
    tagline: "سپر جلو خام، چراغ جلو لنزی مدرن و آینه بغل کروز دنا پلاس.",
    imageUrl: "/images/cars/dena-plus.jpg",
    accentColor: "#e99a3c",
    sortOrder: 5,
  },
  {
    slug: "tara",
    nameFa: "تارا",
    nameEn: "IKCO Tara",
    manufacturer: "ایران‌خودرو",
    bodyStyle: "سدان",
    years: "۱۴۰۰ تا ۱۴۰۴",
    tagline: "تأمین قطعات اصلی بدنه و آینه‌های راهنمادار تارا V1 و V4.",
    imageUrl: "/images/cars/tara.jpg",
    accentColor: "#e99a3c",
    sortOrder: 6,
  },
  {
    slug: "pride",
    nameFa: "پراید",
    nameEn: "Saipa Pride",
    manufacturer: "سایپا",
    bodyStyle: "سدان / هاچ‌بک",
    years: "۱۳۷۲ تا ۱۳۹۹",
    tagline: "سپر، کاپوت، گلگیر، چراغ و روکش درب اقتصادی و شرکتی سایپا یدک.",
    imageUrl: "/images/cars/pride.jpg",
    accentColor: "#d9923b",
    sortOrder: 7,
  },
  {
    slug: "quick",
    nameFa: "کوییک",
    nameEn: "Saipa Quik",
    manufacturer: "سایپا",
    bodyStyle: "هاچ‌بک کراس",
    years: "۱۳۹۷ تا ۱۴۰۴",
    tagline: "قطعات بدنه کوییک معمولی، R و S با ارسال سریع و بسته‌بندی ایمن.",
    imageUrl: "/images/cars/quick.jpg",
    accentColor: "#e99a3c",
    sortOrder: 8,
  },
];

interface SeedPart {
  sku: string;
  carSlug: string;
  category: string;
  nameFa: string;
  brandOrigin: string;
  materialNote: string;
  colorStatus: string;
  side: string;
  priceToman: number;
  discountPercent: number;
  stockCount: number;
  soldCount: number;
  imageUrl: string;
  description: string;
  isFeatured?: boolean;
}

const PARTS: SeedPart[] = [
  // Peugeot 206
  {
    sku: "P206-BMP-R01",
    carSlug: "peugeot-206",
    category: "bumper",
    nameFa: "سپر کامل عقب پژو ۲۰۶ هاچ‌بک",
    brandOrigin: "مهرخواه اصلی",
    materialNote: "پلی‌پروپیلن مقاوم ضربه",
    colorStatus: "نقره‌ای",
    side: "عقب",
    priceToman: 3_450_000,
    discountPercent: 12,
    stockCount: 14,
    soldCount: 184,
    imageUrl: "/images/parts/bumper-206.webp",
    description: "قالب فابریک تیپ ۲ و ۵ با جای پیچ و خارهای دقیق بدنه.",
    isFeatured: true,
  },
  {
    sku: "P206-HDL-P02",
    carSlug: "peugeot-206",
    category: "headlight",
    nameFa: "چراغ جلو پژو ۲۰۶ (جفت کریستالی)",
    brandOrigin: "فن‌آوران",
    materialNote: "طلق پلی‌کربنات ضد UV",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 4_850_000,
    discountPercent: 15,
    stockCount: 19,
    soldCount: 312,
    imageUrl: "/images/parts/headlight-206.webp",
    description: "کاسه چراغ شفاف بدون کدری با آب‌بندی کامل رطوبت.",
    isFeatured: true,
  },
  {
    sku: "P206-TLL-P03",
    carSlug: "peugeot-206",
    category: "taillight",
    nameFa: "چراغ عقب پژو ۲۰۶ هاچ‌بک (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "لنز مقاوم حرارت",
    colorStatus: "قرمز فابریک",
    side: "جفت",
    priceToman: 2_680_000,
    discountPercent: 10,
    stockCount: 22,
    soldCount: 267,
    imageUrl: "/images/parts/taillight-206.webp",
    description: "مجموعه چراغ خطر عقب چپ و راست هاچ‌بک با سوکت فابریک.",
    isFeatured: true,
  },
  {
    sku: "P206-HOD-F04",
    carSlug: "peugeot-206",
    category: "hood",
    nameFa: "کاپوت (درب موتور) پژو ۲۰۶",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "ورق فولادی ضخیم با آستر کوره",
    colorStatus: "خام آستردار",
    side: "جلو",
    priceToman: 8_900_000,
    discountPercent: 8,
    stockCount: 6,
    soldCount: 96,
    imageUrl: "/images/parts/hood-206.webp",
    description: "دریچه‌های هواکش دقیق روی کاپوت، آماده رنگ‌آمیزی در کارگاه.",
  },
  {
    sku: "P206-DOR-FL5",
    carSlug: "peugeot-206",
    category: "door",
    nameFa: "درب کامل جلو چپ پژو ۲۰۶",
    brandOrigin: "ایساکو اصلی",
    materialNote: "ورق گالوانیزه کارخانه",
    colorStatus: "خام",
    side: "جلو چپ",
    priceToman: 12_400_000,
    discountPercent: 5,
    stockCount: 4,
    soldCount: 54,
    imageUrl: "/images/parts/door-206.webp",
    description: "درب فابریک کد 0600101106 با هم‌راستایی دقیق ستون و گلگیر.",
  },
  {
    sku: "P206-MIR-R06",
    carSlug: "peugeot-206",
    category: "mirror",
    nameFa: "آینه بغل برقی پژو ۲۰۶ راست",
    brandOrigin: "کروز اصلی",
    materialNote: "موتور تنظیم برقی بی‌صدا",
    colorStatus: "مشکی خام",
    side: "راست",
    priceToman: 2_390_000,
    discountPercent: 0,
    stockCount: 16,
    soldCount: 148,
    imageUrl: "/images/parts/mirror-206.webp",
    description: "شیشه محدب دید باز همراه با فیش فابریک کروز.",
  },
  {
    sku: "P206-FOG-P07",
    carSlug: "peugeot-206",
    category: "foglamp",
    nameFa: "مه‌شکن جلو پژو ۲۰۶ (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "بدنه مقاوم آب و سنگ‌ریزه",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 1_190_000,
    discountPercent: 18,
    stockCount: 31,
    soldCount: 229,
    imageUrl: "/images/parts/foglamp-206.webp",
    description: "پایه نصب فابریک سپر ۲۰۶ تیپ ۲، ۵ و SD.",
    isFeatured: true,
  },
  {
    sku: "P206-TRK-H08",
    carSlug: "peugeot-206",
    category: "trunk",
    nameFa: "دستگیره و زه درب صندوق پژو ۲۰۶",
    brandOrigin: "IPNC شرکتی",
    materialNote: "ABS رنگ ثابت",
    colorStatus: "نقره‌ای",
    side: "عقب",
    priceToman: 690_000,
    discountPercent: 0,
    stockCount: 28,
    soldCount: 112,
    imageUrl: "/images/parts/trunk-206.webp",
    description: "قطعه ظاهری بالای پلاک عقب مناسب ۲۰۶ هاچ‌بک.",
  },

  // Peugeot Pars
  {
    sku: "PARS-BMP-F01",
    carSlug: "peugeot-pars",
    category: "bumper",
    nameFa: "سپر کامل جلو پژو پارس",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "مواد نو مقاوم ضربه",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 4_150_000,
    discountPercent: 10,
    stockCount: 11,
    soldCount: 215,
    imageUrl: "/images/parts/bumper-pars-front.webp",
    description: "نصب مستقیم روی پارس سال، TU5 و ELX بدون نیاز به اصلاح.",
    isFeatured: true,
  },
  {
    sku: "PARS-BMP-W02",
    carSlug: "peugeot-pars",
    category: "bumper",
    nameFa: "پوسته سپر جلو پژو پارس سفید",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "رنگ کوره‌ای کارخانه",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 3_320_000,
    discountPercent: 14,
    stockCount: 9,
    soldCount: 138,
    imageUrl: "/images/parts/bumper-pars.webp",
    description: "پوسته سپر سبک و مقاوم با جای مه‌شکن دقیق.",
  },
  {
    sku: "PARS-TLL-S03",
    carSlug: "peugeot-pars",
    category: "taillight",
    nameFa: "چراغ عقب پژو پارس لنز دودی چپ",
    brandOrigin: "کروز اصلی",
    materialNote: "طلق ضد خط و UV",
    colorStatus: "دودی فابریک",
    side: "چپ",
    priceToman: 1_940_000,
    discountPercent: 12,
    stockCount: 18,
    soldCount: 243,
    imageUrl: "/images/parts/taillight-pars.webp",
    description: "چراغ خطر اصلی کروز مناسب پارس ELX و سال.",
    isFeatured: true,
  },
  {
    sku: "PARS-FND-R04",
    carSlug: "peugeot-pars",
    category: "fender",
    nameFa: "گلگیر جلو راست پژو پارس",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "ورق فولادی پرس دقیق",
    colorStatus: "خام آستردار",
    side: "جلو راست",
    priceToman: 3_680_000,
    discountPercent: 0,
    stockCount: 7,
    soldCount: 89,
    imageUrl: "/images/parts/fender-pars.webp",
    description: "دارای خط درز کاملاً هماهنگ با درب جلو و چراغ پارس.",
  },
  {
    sku: "PARS-MIR-R05",
    carSlug: "peugeot-pars",
    category: "mirror",
    nameFa: "آینه بغل برقی تاشو پژو پارس",
    brandOrigin: "کروز اصلی",
    materialNote: "راهنمادار با سوکت فابریک",
    colorStatus: "مشکی خام",
    side: "راست",
    priceToman: 2_890_000,
    discountPercent: 7,
    stockCount: 12,
    soldCount: 121,
    imageUrl: "/images/parts/mirror-pars.webp",
    description: "تنظیم برقی آینه با کلید تاشو دستی فابریک پارس.",
  },
  {
    sku: "PARS-FOG-P06",
    carSlug: "peugeot-pars",
    category: "foglamp",
    nameFa: "مه‌شکن جلو پژو پارس (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "پخش نور استاندارد مه",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 1_450_000,
    discountPercent: 10,
    stockCount: 25,
    soldCount: 173,
    imageUrl: "/images/parts/foglamp-pars.webp",
    description: "پروژکتور سپر جلو پارس با آب‌بندی کامل.",
  },

  // Peugeot 405
  {
    sku: "P405-BMP-F01",
    carSlug: "peugeot-405",
    category: "bumper",
    nameFa: "سپر کامل جلو پژو ۴۰۵ SLX با دیاق",
    brandOrigin: "مهرخواه اصلی",
    materialNote: "همراه با دیاق فلزی تقویت‌شده",
    colorStatus: "خام / طوسی",
    side: "جلو",
    priceToman: 4_790_000,
    discountPercent: 11,
    stockCount: 8,
    soldCount: 141,
    imageUrl: "/images/parts/bumper-405.webp",
    description: "ست کامل سپر و دیاق فلزی مناسب پژو ۴۰۵ SLX.",
  },
  {
    sku: "P405-HDL-R02",
    carSlug: "peugeot-405",
    category: "headlight",
    nameFa: "چراغ جلو پژو ۴۰۵ SLX راست",
    brandOrigin: "SNT شرکتی",
    materialNote: "رفلکتور نور قوی",
    colorStatus: "شفاف",
    side: "راست",
    priceToman: 1_820_000,
    discountPercent: 9,
    stockCount: 15,
    soldCount: 158,
    imageUrl: "/images/parts/headlight-405.webp",
    description: "چراغ جلو استاندارد با خط کات دقیق نور.",
  },
  {
    sku: "P405-TLL-P03",
    carSlug: "peugeot-405",
    category: "taillight",
    nameFa: "چراغ عقب پژو ۴۰۵ (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "طلق شفاف مقاوم آفتاب",
    colorStatus: "قرمز دودی",
    side: "جفت",
    priceToman: 2_190_000,
    discountPercent: 15,
    stockCount: 19,
    soldCount: 192,
    imageUrl: "/images/parts/taillight-405.webp",
    description: "جفت چراغ خطر عقب پژو ۴۰۵ GLX و SLX.",
  },
  {
    sku: "P405-HOD-F04",
    carSlug: "peugeot-405",
    category: "hood",
    nameFa: "کاپوت پژو ۴۰۵ ایساکو",
    brandOrigin: "ایساکو اصلی",
    materialNote: "ورق ضخیم کد 0600500613",
    colorStatus: "خام",
    side: "جلو",
    priceToman: 9_650_000,
    discountPercent: 0,
    stockCount: 3,
    soldCount: 68,
    imageUrl: "/images/parts/hood-405.webp",
    description: "درب موتور فابریک ایساکو با آستر کارخانه‌ای.",
  },
  {
    sku: "P405-FND-R05",
    carSlug: "peugeot-405",
    category: "fender",
    nameFa: "گلگیر عقب پژو ۴۰۵ راست",
    brandOrigin: "ایساکو اصلی",
    materialNote: "کد 135020500",
    colorStatus: "خام",
    side: "عقب راست",
    priceToman: 5_400_000,
    discountPercent: 6,
    stockCount: 5,
    soldCount: 44,
    imageUrl: "/images/parts/fender-405.webp",
    description: "پنل گلگیر عقب فابریک پژو ۴۰۵ آماده صافکاری و رنگ.",
  },
  {
    sku: "P405-DOR-FR6",
    carSlug: "peugeot-405",
    category: "door",
    nameFa: "درب جلو راست پژو ۴۰۵",
    brandOrigin: "ایساکو اصلی",
    materialNote: "لولا قدیم شرکتی",
    colorStatus: "خام",
    side: "جلو راست",
    priceToman: 11_800_000,
    discountPercent: 5,
    stockCount: 4,
    soldCount: 37,
    imageUrl: "/images/parts/door-405.webp",
    description: "درب جلو خام فابریک با قالب استاندارد کارخانه.",
  },

  // Samand
  {
    sku: "SMD-BMP-F01",
    carSlug: "samand",
    category: "bumper",
    nameFa: "سپر کامل جلو سمند LX همراه جلوپنجره",
    brandOrigin: "مهرخواه اصلی",
    materialNote: "مجموعه سپر و توری فابریک",
    colorStatus: "نقره‌ای",
    side: "جلو",
    priceToman: 5_650_000,
    discountPercent: 13,
    stockCount: 9,
    soldCount: 164,
    imageUrl: "/images/parts/bumper-samand.webp",
    description: "مجموعه کامل سپر جلو سمند LX شامل جلوپنجره و لوگو.",
    isFeatured: true,
  },
  {
    sku: "SMD-HDL-P02",
    carSlug: "samand",
    category: "headlight",
    nameFa: "چراغ جلو سمند LX (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "رفلکتور دوگانه نور بالا و پایین",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 5_100_000,
    discountPercent: 10,
    stockCount: 12,
    soldCount: 179,
    imageUrl: "/images/parts/headlight-samand.webp",
    description: "چراغ جلو استاندارد سمند با شفافیت بالا و آب‌بندی دقیق.",
  },
  {
    sku: "SMD-TLL-P03",
    carSlug: "samand",
    category: "taillight",
    nameFa: "چراغ عقب روی گلگیر سمند LX (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "پلی‌کربنات مقاوم حرارت",
    colorStatus: "قرمز فابریک",
    side: "جفت",
    priceToman: 2_450_000,
    discountPercent: 8,
    stockCount: 15,
    soldCount: 104,
    imageUrl: "/images/parts/taillight-samand.webp",
    description: "چراغ خطر بیرونی نصب روی گلگیر سمند LX.",
  },
  {
    sku: "SMD-HOD-F04",
    carSlug: "samand",
    category: "hood",
    nameFa: "کاپوت سمند معمولی و LX",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "با جای آب‌پاش شیشه",
    colorStatus: "خام آستردار",
    side: "جلو",
    priceToman: 10_200_000,
    discountPercent: 6,
    stockCount: 5,
    soldCount: 52,
    imageUrl: "/images/parts/hood-samand.webp",
    description: "قالب فابریک سمند با جای قفل و لولای دقیق.",
  },
  {
    sku: "SMD-FND-R05",
    carSlug: "samand",
    category: "fender",
    nameFa: "گلگیر جلو راست سمند",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "ورق فولادی ضخیم",
    colorStatus: "خام",
    side: "جلو راست",
    priceToman: 3_890_000,
    discountPercent: 0,
    stockCount: 10,
    soldCount: 74,
    imageUrl: "/images/parts/fender-samand.webp",
    description: "مناسب سمند LX و EF7 با آستر ضدزنگ.",
  },
  {
    sku: "SMD-MIR-L06",
    carSlug: "samand",
    category: "mirror",
    nameFa: "آینه بغل برقی سمند LX چپ",
    brandOrigin: "برازش شرکتی",
    materialNote: "قاب مقاوم UV",
    colorStatus: "خام",
    side: "چپ",
    priceToman: 2_180_000,
    discountPercent: 5,
    stockCount: 14,
    soldCount: 83,
    imageUrl: "/images/parts/mirror-samand.webp",
    description: "آینه بغل برقی سمت راننده مناسب سمند LX.",
  },
  {
    sku: "SMD-FOG-P07",
    carSlug: "samand",
    category: "foglamp",
    nameFa: "مه‌شکن جلو سمند سورن (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "نصب مستقیم سپر سورن",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 1_580_000,
    discountPercent: 12,
    stockCount: 17,
    soldCount: 91,
    imageUrl: "/images/parts/foglamp-samand.webp",
    description: "نوردهی یکنواخت در مه و باران شدید.",
  },

  // Dena Plus
  {
    sku: "DEN-BMP-F01",
    carSlug: "dena-plus",
    category: "bumper",
    nameFa: "پوسته سپر جلو دنا پلاس",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "همراه با توری جلوپنجره مشکی",
    colorStatus: "خام",
    side: "جلو",
    priceToman: 6_250_000,
    discountPercent: 10,
    stockCount: 7,
    soldCount: 146,
    imageUrl: "/images/parts/bumper-dena.webp",
    description: "پوسته سپر فابریک دنا پلاس با انعطاف استاندارد ضربه.",
    isFeatured: true,
  },
  {
    sku: "DEN-HDL-L02",
    carSlug: "dena-plus",
    category: "headlight",
    nameFa: "چراغ جلو لنزی دنا پلاس چپ",
    brandOrigin: "مدرن اصلی",
    materialNote: "دی‌لایت LED فابریک",
    colorStatus: "شفاف داخل مشکی",
    side: "چپ",
    priceToman: 7_450_000,
    discountPercent: 14,
    stockCount: 8,
    soldCount: 204,
    imageUrl: "/images/parts/headlight-dena.webp",
    description: "چراغ جلو لنزدار دنا پلاس با نور روزروشن و سوکت فابریک.",
    isFeatured: true,
  },
  {
    sku: "DEN-MIR-L03",
    carSlug: "dena-plus",
    category: "mirror",
    nameFa: "آینه بغل کروز دنا چپ",
    brandOrigin: "کروز اصلی",
    materialNote: "مکانیزم تاشو دقیق",
    colorStatus: "خام",
    side: "چپ",
    priceToman: 4_120_000,
    discountPercent: 8,
    stockCount: 6,
    soldCount: 63,
    imageUrl: "/images/parts/mirror-dena.webp",
    description: "آینه بغل فابریک خط تولید دنا و دنا پلاس.",
  },
  {
    sku: "DEN-FOG-R04",
    carSlug: "dena-plus",
    category: "foglamp",
    nameFa: "چراغ مه‌شکن عقب دنا",
    brandOrigin: "گازارپلاست",
    materialNote: "طلق قرمز شفاف",
    colorStatus: "قرمز",
    side: "عقب",
    priceToman: 840_000,
    discountPercent: 0,
    stockCount: 21,
    soldCount: 77,
    imageUrl: "/images/parts/foglamp-dena.webp",
    description: "مه‌شکن سپر عقب دنا و دنا پلاس با نصب آسان.",
  },

  // Tara
  {
    sku: "TAR-MIR-L01",
    carSlug: "tara",
    category: "mirror",
    nameFa: "آینه بغل راهنمادار تارا چپ",
    brandOrigin: "کروز اصلی",
    materialNote: "همراه با راهنمای LED روی قاب",
    colorStatus: "مشکی خام",
    side: "چپ",
    priceToman: 5_380_000,
    discountPercent: 10,
    stockCount: 5,
    soldCount: 118,
    imageUrl: "/images/parts/mirror-tara.webp",
    description: "آینه بغل فابریک کروز در بسته‌بندی اصلی مناسب تارا V1 و V4.",
  },
  {
    sku: "TAR-HDL-L02",
    carSlug: "tara",
    category: "headlight",
    nameFa: "چراغ جلو مدرن لنزی (پلتفرم تارا/دنا)",
    brandOrigin: "کروز / مدرن",
    materialNote: "پخش نور لنز پروژکتوری",
    colorStatus: "شفاف",
    side: "چپ",
    priceToman: 8_200_000,
    discountPercent: 7,
    stockCount: 2,
    soldCount: 49,
    imageUrl: "/images/parts/headlight-dena.webp",
    description: "چراغ جلو با کیفیت اصلی — موجودی محدود.",
  },

  // Pride
  {
    sku: "PRD-BMP-F01",
    carSlug: "pride",
    category: "bumper",
    nameFa: "پوسته سپر جلو پراید ۱۳۱",
    brandOrigin: "پارسیان شرکتی",
    materialNote: "ضخامت استاندارد سپر",
    colorStatus: "مشکی خام",
    side: "جلو",
    priceToman: 1_190_000,
    discountPercent: 15,
    stockCount: 34,
    soldCount: 288,
    imageUrl: "/images/parts/bumper-pride.webp",
    description: "پوسته سپر جلو مناسب پراید ۱۳۱ و صبا با انعطاف عالی.",
  },
  {
    sku: "PRD-HDL-P02",
    carSlug: "pride",
    category: "headlight",
    nameFa: "چراغ جلو پراید ۱۳۱ (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "کاسه چراغ فلزی مقاوم حرارت",
    colorStatus: "شفاف",
    side: "جفت",
    priceToman: 1_650_000,
    discountPercent: 12,
    stockCount: 29,
    soldCount: 301,
    imageUrl: "/images/parts/headlight-pride.webp",
    description: "مجموعه چراغ جلو چپ و راست پراید ۱۳۱ با فیش فابریک.",
    isFeatured: true,
  },
  {
    sku: "PRD-TLL-P03",
    carSlug: "pride",
    category: "taillight",
    nameFa: "چراغ عقب پراید ۱۳۱ (جفت)",
    brandOrigin: "فن‌آوران",
    materialNote: "طلق ضد تغییر رنگ",
    colorStatus: "قرمز سفید",
    side: "جفت",
    priceToman: 1_180_000,
    discountPercent: 10,
    stockCount: 26,
    soldCount: 211,
    imageUrl: "/images/parts/taillight-pride.webp",
    description: "جفت چراغ خطر عقب پراید ۱۳۱ بدون موتور.",
  },
  {
    sku: "PRD-HOD-F04",
    carSlug: "pride",
    category: "hood",
    nameFa: "کاپوت پراید صبا و ۱۳۱ شرکتی",
    brandOrigin: "سایپا یدک",
    materialNote: "ورق استاندارد سایپا",
    colorStatus: "خام آستردار",
    side: "جلو",
    priceToman: 4_850_000,
    discountPercent: 5,
    stockCount: 7,
    soldCount: 109,
    imageUrl: "/images/parts/hood-pride.webp",
    description: "درب موتور فابریک با جای لولا و قفل دقیق.",
  },
  {
    sku: "PRD-FND-R05",
    carSlug: "pride",
    category: "fender",
    nameFa: "هلالی گلگیر عقب پراید بلند راست",
    brandOrigin: "سرو صنعت سپاهان",
    materialNote: "ورق آماده جوش و رنگ",
    colorStatus: "خام",
    side: "عقب راست",
    priceToman: 980_000,
    discountPercent: 0,
    stockCount: 15,
    soldCount: 76,
    imageUrl: "/images/parts/fender-pride.webp",
    description: "تعمیری استاندارد برای بازسازی هلالی گلگیر عقب.",
  },
  {
    sku: "PRD-DOR-FL6",
    carSlug: "pride",
    category: "door",
    nameFa: "روکش درب جلو چپ پراید",
    brandOrigin: "بی‌نی‌سی آستردار",
    materialNote: "ورق آستردار ضدزنگ",
    colorStatus: "خام آستردار",
    side: "جلو چپ",
    priceToman: 2_390_000,
    discountPercent: 8,
    stockCount: 11,
    soldCount: 94,
    imageUrl: "/images/parts/door-pride.webp",
    description: "روکش درب جانبی جلو چپ پراید آماده نصب.",
  },
  {
    sku: "PRD-MIR-L07",
    carSlug: "pride",
    category: "mirror",
    nameFa: "آینه بغل تاشو پراید چپ",
    brandOrigin: "کاوج شرکتی",
    materialNote: "شیشه رفلکس ضد تابش",
    colorStatus: "مشکی",
    side: "چپ",
    priceToman: 760_000,
    discountPercent: 0,
    stockCount: 24,
    soldCount: 132,
    imageUrl: "/images/parts/mirror-pride.webp",
    description: "آینه جانبی تاشو مکانیکی مناسب پراید صبا و ۱۴۱.",
  },

  // Quick
  {
    sku: "QIK-BMP-F01",
    carSlug: "quick",
    category: "bumper",
    nameFa: "پوسته سپر جلو کوییک سفید",
    brandOrigin: "حامد شرکتی",
    materialNote: "مناسب کوییک معمولی و R",
    colorStatus: "سفید",
    side: "جلو",
    priceToman: 3_680_000,
    discountPercent: 12,
    stockCount: 10,
    soldCount: 162,
    imageUrl: "/images/parts/bumper-quick.webp",
    description: "سپر جلو با قالب فابریک سایپا و جای سنسور و مه‌شکن.",
    isFeatured: true,
  },
  {
    sku: "QIK-HDL-R02",
    carSlug: "quick",
    category: "headlight",
    nameFa: "چراغ جلو کوییک راست",
    brandOrigin: "SNT شرکتی",
    materialNote: "بدون موتور تنظیم ارتفاع",
    colorStatus: "شفاف",
    side: "راست",
    priceToman: 2_950_000,
    discountPercent: 10,
    stockCount: 13,
    soldCount: 147,
    imageUrl: "/images/parts/headlight-quick.webp",
    description: "چراغ جلو فابریک کوییک با شفافیت و خط نور استاندارد.",
  },
  {
    sku: "QIK-MIR-R03",
    carSlug: "quick",
    category: "mirror",
    nameFa: "آینه بغل برقی کوییک راست",
    brandOrigin: "برازش شرکتی",
    materialNote: "تنظیم برقی با سوکت فابریک",
    colorStatus: "خام",
    side: "راست",
    priceToman: 2_690_000,
    discountPercent: 6,
    stockCount: 9,
    soldCount: 81,
    imageUrl: "/images/parts/mirror-quick.webp",
    description: "آینه جانبی برقی مناسب کوییک معمولی، R و S.",
  },
  {
    sku: "QIK-FOG-P04",
    carSlug: "quick",
    category: "foglamp",
    nameFa: "مه‌شکن عقب کوییک (جفت)",
    brandOrigin: "نوراکو شرکتی",
    materialNote: "بدون سوکت، قالب فابریک",
    colorStatus: "قرمز شفاف",
    side: "جفت",
    priceToman: 980_000,
    discountPercent: 20,
    stockCount: 20,
    soldCount: 136,
    imageUrl: "/images/parts/foglamp-quick.webp",
    description: "جفت مه‌شکن پایین سپر عقب کوییک چپ و راست.",
  },
];

function main() {
  const { adminUsername, adminPassword } = loadOrCreateEnvLocal();
  const db = getDb();
  const now = new Date().toISOString();

  // Upsert admin user only if missing (preserves password/2FA changes!)
  const existingAdmin = db
    .prepare(`SELECT id FROM admin_users WHERE LOWER(username) = ?`)
    .get(adminUsername.toLowerCase()) as { id: number } | undefined;

  if (!existingAdmin) {
    db.prepare(
      `INSERT INTO admin_users
        (username, display_name, password_hash, role, created_at, updated_at)
       VALUES (?, ?, ?, 'admin', ?, ?)`
    ).run(adminUsername, "مدیر فروشگاه", hashPassword(adminPassword), now, now);
    console.log(`Created admin user '${adminUsername}' (credentials stored in .env.local).`);
  } else {
    console.log(`Admin user '${adminUsername}' already exists; skipping password reset.`);
  }

  // Upsert cars
  const upsertCar = db.prepare(
    `INSERT INTO cars
      (slug, name_fa, name_en, manufacturer, body_style, years, tagline, image_url, accent_color, sort_order, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT(slug) DO UPDATE SET
       name_fa = excluded.name_fa,
       name_en = excluded.name_en,
       manufacturer = excluded.manufacturer,
       body_style = excluded.body_style,
       years = excluded.years,
       tagline = excluded.tagline,
       image_url = excluded.image_url,
       accent_color = excluded.accent_color,
       sort_order = excluded.sort_order`
  );

  for (const c of CARS) {
    upsertCar.run(
      c.slug,
      c.nameFa,
      c.nameEn,
      c.manufacturer,
      c.bodyStyle,
      c.years,
      c.tagline,
      c.imageUrl,
      c.accentColor,
      c.sortOrder,
      now
    );
  }

  const carIdBySlug = new Map<string, number>();
  for (const row of db.prepare(`SELECT id, slug FROM cars`).all() as {
    id: number;
    slug: string;
  }[]) {
    carIdBySlug.set(row.slug, row.id);
  }

  const insertPart = db.prepare(
    `INSERT OR IGNORE INTO parts
      (sku, car_id, category, name_fa, brand_origin, material_note, color_status, side,
       price_toman, discount_percent, stock_count, sold_count, image_url, description,
       is_featured, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );

  let inserted = 0;
  for (const p of PARTS) {
    const carId = carIdBySlug.get(p.carSlug);
    if (!carId) continue;
    const res = insertPart.run(
      p.sku,
      carId,
      p.category,
      p.nameFa,
      p.brandOrigin,
      p.materialNote,
      p.colorStatus,
      p.side,
      p.priceToman,
      p.discountPercent,
      p.stockCount,
      p.soldCount,
      p.imageUrl,
      p.description,
      p.isFeatured ? 1 : 0,
      now,
      now
    );
    inserted += Number(res.changes);
  }

  console.log(`Seed complete: ${CARS.length} cars synced, ${inserted} new parts inserted.`);
}

main();
