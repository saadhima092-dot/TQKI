import { NextResponse } from "next/server";
import { lookupAppointmentRequestsByPhoneInDb } from "@/lib/sqlite-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/appointment-requests/lookup?phone=...
 * Public privacy-safe appointment status lookup by phone ONLY (NO queue number, NO full phone, NO notes).
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const phone = (searchParams.get("phone") ?? "").trim();

  if (!phone) {
    return NextResponse.json(
      { ok: false, error: "يرجى إدخال رقم الهاتف للتحقق من حالة موعدك." },
      { status: 400 }
    );
  }

  try {
    const results = await lookupAppointmentRequestsByPhoneInDb(phone);
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "تعذر التحقق من حالة الموعد حالياً.",
      },
      { status: 400 }
    );
  }
}
