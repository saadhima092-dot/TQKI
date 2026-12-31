import { NextResponse } from "next/server";
import { getBookedTimeSlotsForDateInDb } from "@/lib/sqlite-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/appointment-requests/booked-slots?date=YYYY-MM-DD
 * Public privacy-safe endpoint returning ONLY already-booked HH:MM slot strings
 * for a given date (NO patient names, NO phone numbers, NO notes).
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const date = (searchParams.get("date") ?? "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json(
      { ok: false, error: "يرجى تمرير تاريخ صالح بصيغة YYYY-MM-DD." },
      { status: 400 }
    );
  }

  try {
    const bookedSlots = await getBookedTimeSlotsForDateInDb(date);
    return NextResponse.json({ ok: true, date, bookedSlots });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "تعذر جلب الأوقات المحجوزة حالياً.",
      },
      { status: 400 }
    );
  }
}
