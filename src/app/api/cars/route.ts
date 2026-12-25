import { NextResponse } from "next/server";
import { listCars } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const cars = listCars(false);
  return NextResponse.json({ cars });
}
