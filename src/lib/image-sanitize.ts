import sharp from "sharp";

const MAX_INPUT_PIXELS = 25_000_000; // ~5000x5000 max to prevent decompression bombs
const MAX_DIMENSION_PX = 4096;
const TARGET_MAX_PX = 1600;
const ALLOWED_INPUT_FORMATS = new Set(["jpeg", "png", "webp"]);

export interface SanitizedImageResult {
  buffer: Buffer;
  ext: "webp";
  mime: "image/webp";
  width: number;
  height: number;
  originalFormat: string;
}

/**
 * Decodes untrusted image bytes with sharp, enforces pixel/dimension bounds,
 * applies orientation rotation, strips ALL metadata (EXIF/GPS/XMP/IPTC/ICC),
 * downscales excessively large images, and re-encodes as clean WebP.
 * Throws a safe Error message on invalid, polyglot, or oversized images.
 */
export async function sanitizeAndEncodeImage(
  input: Buffer,
  options?: { quality?: number; maxEdge?: number }
): Promise<SanitizedImageResult> {
  const quality = Math.min(92, Math.max(60, options?.quality ?? 82));
  const maxEdge = Math.min(TARGET_MAX_PX, Math.max(64, options?.maxEdge ?? TARGET_MAX_PX));

  const decoder = sharp(input, {
    limitInputPixels: MAX_INPUT_PIXELS,
    failOn: "error",
    animated: false,
  });

  const meta = await decoder.metadata();
  if (!meta.format || !ALLOWED_INPUT_FORMATS.has(meta.format)) {
    throw new Error("فرمت واقعی فایل تصویر مجاز نیست");
  }
  if (!meta.width || !meta.height || meta.width <= 0 || meta.height <= 0) {
    throw new Error("ابعاد تصویر نامعتبر است");
  }
  if (meta.width > MAX_DIMENSION_PX || meta.height > MAX_DIMENSION_PX) {
    throw new Error("ابعاد تصویر بیش از حد مجاز است (حداکثر ۴۰۹۶ پیکسل)");
  }

  // Not calling `.withMetadata()` ensures EXIF, GPS, XMP, and camera tags are completely stripped.
  const output = await sharp(input, {
    limitInputPixels: MAX_INPUT_PIXELS,
    failOn: "error",
    animated: false,
  })
    .rotate()
    .resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: output.data,
    ext: "webp",
    mime: "image/webp",
    width: output.info.width,
    height: output.info.height,
    originalFormat: meta.format,
  };
}
