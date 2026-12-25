import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getUploadsDir } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_EXT = /\.(jpg|jpeg|png|webp)$/i;

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ("error" in auth) return auth.error;

  const images: { url: string; name: string; source: "catalog" | "upload" }[] = [];

  const partsDir = path.join(process.cwd(), "public", "images", "parts");
  if (fs.existsSync(partsDir)) {
    for (const file of fs.readdirSync(partsDir)) {
      if (ALLOWED_EXT.test(file)) {
        images.push({
          url: `/images/parts/${file}`,
          name: file,
          source: "catalog",
        });
      }
    }
  }

  const uploadsDir = getUploadsDir();
  if (fs.existsSync(uploadsDir)) {
    for (const file of fs.readdirSync(uploadsDir)) {
      if (/^[a-f0-9-]+\.(jpg|png|webp)$/.test(file)) {
        images.push({
          url: `/api/uploads/${file}`,
          name: file,
          source: "upload",
        });
      }
    }
  }

  return NextResponse.json({ images });
}
