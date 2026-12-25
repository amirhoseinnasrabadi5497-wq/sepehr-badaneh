import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getStoreSettings, updateStoreSettings } from "@/lib/catalog";
import { getClientIp } from "@/lib/security";
import { storeSettingsPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ("error" in auth) return auth.error;
  return NextResponse.json({ settings: getStoreSettings(), allOutOfStock: getStoreSettings().allOutOfStock });
}

export async function PATCH(req: NextRequest) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است" }, { status: 400 });
  }

  const parsed = storeSettingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "مقدار تنظیمات نامعتبر است" }, { status: 400 });
  }

  const updated = updateStoreSettings(parsed.data);

  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "STORE_SETTINGS_UPDATE",
    targetType: "settings",
    targetId: "store_settings",
    summary: `بروزرسانی تنظیمات فروشگاه (${Object.keys(parsed.data).join("، ")})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ settings: updated, allOutOfStock: updated.allOutOfStock });
}
