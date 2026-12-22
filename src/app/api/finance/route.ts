import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getClinicSettings,
  getMonthlyFinanceReport,
  getTodayServerISO,
  verifySessionToken,
} from "@/lib/sqlite-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_NAME = "ortho_staff_token";

export async function GET(req: Request) {
  const jar = await cookies();
  const session = verifySessionToken(jar.get(COOKIE_NAME)?.value);

  if (!session) {
    return NextResponse.json(
      { ok: false, error: "يجب تسجيل الدخول أولاً." },
      { status: 401 }
    );
  }

  if (session.role !== "doctor") {
    return NextResponse.json(
      { ok: false, error: "ممنوع: التقارير المالية والأرباح الشهرية خاصة بالطبيب فقط." },
      { status: 403 }
    );
  }

  const settings = await getClinicSettings();
  if (!settings.enableProfitTracking) {
    return NextResponse.json(
      {
        ok: false,
        error: "تم تعطيل تبويب المصاريف والأرباح الشهرية من إعدادات العيادة.",
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const monthParam = searchParams.get("month");
  const monthKey =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : getTodayServerISO().slice(0, 7);

  const report = await getMonthlyFinanceReport(monthKey);
  return NextResponse.json({ ok: true, report });
}
