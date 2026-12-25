import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin, writeAuditLog } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { carPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(req, { csrf: true });
  if ("error" in auth) return auth.error;

  const { id: idStr } = await context.params;
  const id = Number(idStr);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "شناسه نامعتبر است" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "بدنه درخواست نامعتبر است" }, { status: 400 });
  }

  const parsed = carPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "مقادیر نامعتبر است" }, { status: 400 });
  }

  const d = parsed.data;
  const updates: string[] = [];
  const args: (string | number)[] = [];

  if (d.nameFa !== undefined) {
    updates.push("name_fa = ?");
    args.push(d.nameFa);
  }
  if (d.tagline !== undefined) {
    updates.push("tagline = ?");
    args.push(d.tagline);
  }
  if (d.years !== undefined) {
    updates.push("years = ?");
    args.push(d.years);
  }
  if (d.isActive !== undefined) {
    updates.push("is_active = ?");
    args.push(d.isActive ? 1 : 0);
  }

  if (updates.length === 0) {
    return NextResponse.json({ ok: true });
  }

  args.push(id);
  const db = getDb();
  const res = db
    .prepare(`UPDATE cars SET ${updates.join(", ")} WHERE id = ?`)
    .run(...args);

  if (Number(res.changes) === 0) {
    return NextResponse.json({ error: "خودرو یافت نشد" }, { status: 404 });
  }

  writeAuditLog({
    actorUsername: auth.session.user.username,
    action: "CAR_UPDATE",
    targetType: "car",
    targetId: String(id),
    summary: `ویرایش مشخصات خودرو #${id}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
