import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getUploadsDir } from "@/lib/db";
import { sanitizeAndEncodeImage } from "@/lib/image-sanitize";
import { detectImageExtension, getClientIp } from "@/lib/security";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "آپلود فایل نامعتبر است" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایل تصویر انتخاب نشده است" }, { status: 400 });
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "حجم فایل باید کمتر از ۵ مگابایت باشد" },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: "فقط فرمت‌های JPG، PNG و WebP مجاز هستند" },
      { status: 400 }
    );
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  if (!detectImageExtension(rawBuffer)) {
    return NextResponse.json(
      { error: "محتوای فایل با فرمت تصویر معتبر مطابقت ندارد" },
      { status: 400 }
    );
  }

  let sanitized;
  try {
    sanitized = await sanitizeAndEncodeImage(rawBuffer, { quality: 82, maxEdge: 1600 });
  } catch (err) {
    const msg =
      err instanceof Error && /[\u0600-\u06FF]/.test(err.message)
        ? err.message
        : "پردازش یا رمزگشایی تصویر انجام نشد (فایل ممکن است خراب یا غیرایمن باشد)";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const filename = `${crypto.randomUUID()}.${sanitized.ext}`;
  const dest = path.join(/*turbopackIgnore: true*/ getUploadsDir(), filename);
  fs.writeFileSync(dest, sanitized.buffer);

  const imageUrl = `/api/uploads/${filename}`;
  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "IMAGE_UPLOAD",
    targetType: "media",
    targetId: filename,
    summary: `آپلود و بهینه‌سازی تصویر WebP (${Math.round(sanitized.buffer.length / 1024)} KB، بدون EXIF)`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ imageUrl }, { status: 201 });
}
