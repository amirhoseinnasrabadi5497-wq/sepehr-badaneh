import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { bulkUpdateAvailability, getAllOutOfStock, listParts } from "@/lib/catalog";
import { getClientIp } from "@/lib/security";
import { availabilityBulkSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است" }, { status: 400 });
  }

  const parsed = availabilityBulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "عملیات انتخاب‌شده معتبر نیست" }, { status: 400 });
  }

  const { action, partIds } = parsed.data;
  if (
    (action === "unavailable_selected" || action === "restore_selected") &&
    partIds.length === 0
  ) {
    return NextResponse.json(
      { error: "حداقل یک محصول را برای این عملیات انتخاب کنید" },
      { status: 400 }
    );
  }

  const result = bulkUpdateAvailability(action, partIds);

  const labelMap = {
    unavailable_all: "ناموجود کردن تمام محصولات (حفظ تعداد انبار)",
    restore_all: "بازگردانی وضعیت تمام محصولات (حفظ تعداد انبار)",
    unavailable_selected: `ناموجود کردن ${partIds.length} محصول انتخاب‌شده`,
    restore_selected: `بازگردانی وضعیت ${partIds.length} محصول انتخاب‌شده`,
  };

  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: `BULK_AVAILABILITY_${action.toUpperCase()}`,
    targetType: "inventory",
    targetId: action,
    summary: `${labelMap[action]} | تعداد متاثر: ${result.affectedCount}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    affectedCount: result.affectedCount,
    allOutOfStock: getAllOutOfStock(),
    parts: listParts({ includeInactive: true, sort: "newest" }),
  });
}
