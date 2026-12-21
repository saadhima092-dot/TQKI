import { NextResponse } from "next/server";
import { lookupQueueByPhoneOrNumber } from "@/lib/sqlite-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json({ results: [] });
  }
  const results = await lookupQueueByPhoneOrNumber(q);
  return NextResponse.json({ results });
}
