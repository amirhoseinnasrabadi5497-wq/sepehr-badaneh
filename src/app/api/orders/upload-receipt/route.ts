import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedCustomer } from "@/lib/customer-auth";
import { getReceiptsDir } from "@/lib/db";
import { sanitizeAndEncodeImage } from "@/lib/image-sanitize";
import { detectImageExtension } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const UPLOAD_WINDOW_MS = 10 * 60_000;
const MAX_UPLOADS_PER_WINDOW = 10;

// Lightweight single-node rate limiter (document multi-instance caveat in deployment guide).
const receiptUploadHistory = new Map<number, number[]>();

function allowReceiptUpload(customerId: number): boolean {
  const now = Date.now();
  const cutoff = now - UPLOAD_WINDOW_MS;
  const recent = (receiptUploadHistory.get(customerId) ?? []).filter((ts) => ts >= cutoff);
  if (recent.length >= MAX_UPLOADS_PER_WINDOW) {
    receiptUploadHistory.set(customerId, recent);
    return false;
  }
  recent.push(now);
  receiptUploadHistory.set(customerId, recent);
  return true;
}

export async function POST(req: NextRequest) {
  // Require verified customer session + same-origin + CSRF token to prevent anonymous disk-fill uploads.
  const auth = requireVerifiedCustomer(req, { csrf: true });
  if ("error" in auth) return auth.error;

  if (!allowReceiptUpload(auth.session.customer.id)) {
    return NextResponse.json(
      { error: "تعداد بارگذاری رسید در دقایق اخیر بیش از حد مجاز بوده است." },
      { status: 429, headers: NO_STORE }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "آپلود رسید نامعتبر است" },
      { status: 400, headers: NO_STORE }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "تصویر رسید انتخاب نشده است" },
      { status: 400, headers: NO_STORE }
    );
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "حجم فایل رسید باید کمتر از ۴ مگابایت باشد" },
      { status: 400, headers: NO_STORE }
    );
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: "فقط تصاویر JPG، PNG و WebP مجاز هستند" },
      { status: 400, headers: NO_STORE }
    );
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  if (!detectImageExtension(rawBuffer)) {
    return NextResponse.json(
      { error: "محتوای فایل با فرمت تصویر معتبر مطابقت ندارد" },
      { status: 400, headers: NO_STORE }
    );
  }

  let sanitized;
  try {
    // Re-encode receipt as WebP to neutralize polyglot payloads and strip EXIF/GPS metadata
    sanitized = await sanitizeAndEncodeImage(rawBuffer, { quality: 84, maxEdge: 1600 });
  } catch (err) {
    const msg =
      err instanceof Error && /[\u0600-\u06FF]/.test(err.message)
        ? err.message
        : "پردازش تصویر رسید انجام نشد";
    return NextResponse.json({ error: msg }, { status: 400, headers: NO_STORE });
  }

  const filename = `${crypto.randomUUID()}.${sanitized.ext}`;
  fs.writeFileSync(
    path.join(/*turbopackIgnore: true*/ getReceiptsDir(), filename),
    sanitized.buffer
  );
  return NextResponse.json(
    { receiptImageUrl: `/api/admin/receipts/${filename}` },
    { status: 201, headers: NO_STORE }
  );
}
