import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { validateRuntimeEnv } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

// Minimal operational health endpoint: never exposes secrets, filesystem paths, or PII/counts.
export async function GET() {
  let dbOk = false;
  try {
    const row = getDb().prepare(`SELECT 1 AS ok`).get() as { ok: number } | undefined;
    dbOk = row?.ok === 1;
  } catch {
    dbOk = false;
  }

  const envHealth = validateRuntimeEnv();
  const healthy = dbOk && envHealth.checks.secretsAreDistinct;

  return NextResponse.json(
    {
      ok: healthy,
      status: healthy ? "healthy" : "degraded",
      db: dbOk ? "ok" : "error",
      smsConfigured: envHealth.checks.smsConfigured,
      smsProvider: envHealth.checks.smsProvider,
      envSecretsDistinct: envHealth.checks.secretsAreDistinct,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503, headers: NO_STORE }
  );
}
