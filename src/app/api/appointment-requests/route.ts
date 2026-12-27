import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  convertAppointmentRequestToQueueInDb,
  createAppointmentRequestInDb,
  DayClosedError,
  deleteAppointmentRequestInDb,
  getAppointmentRequestsInDb,
  updateAppointmentRequestStatusInDb,
  verifySessionToken,
} from "@/lib/sqlite-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_NAME = "ortho_staff_token";

async function getAuthenticatedStaff() {
  const jar = await cookies();
  return verifySessionToken(jar.get(COOKIE_NAME)?.value);
}

/**
 * GET /api/appointment-requests
 * Protected: doctor & secretary only
 */
export async function GET() {
  const session = await getAuthenticatedStaff();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "يجب تسجيل الدخول لعرض طلبات المواعيد." },
      { status: 401 }
    );
  }

  try {
    const requests = await getAppointmentRequestsInDb();
    return NextResponse.json({ ok: true, requests });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "تعذر جلب طلبات المواعيد.",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/appointment-requests
 * Public: allows patients to submit a hybrid appointment request (does NOT enter queue)
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const request = await createAppointmentRequestInDb({
      patientName: String(body?.patientName ?? ""),
      phone: String(body?.phone ?? ""),
      preferredDate: String(body?.preferredDate ?? ""),
      preferredTime: String(body?.preferredTime ?? ""),
      notes: String(body?.notes ?? ""),
    });
    return NextResponse.json({ ok: true, request }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "تعذر إرسال طلب الموعد.",
      },
      { status: 400 }
    );
  }
}

/**
 * PATCH /api/appointment-requests
 * Protected: doctor & secretary only
 * Supports action: "confirm" | "cancel" | "restore" | "convert_to_queue"
 */
export async function PATCH(req: Request) {
  const session = await getAuthenticatedStaff();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "غير مصرح: يرجى تسجيل الدخول أولاً." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = String(body?.id ?? "").trim();
    const action = String(body?.action ?? "").trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "معرّف الطلب مطلوب." },
        { status: 400 }
      );
    }

    let result: unknown = null;
    if (action === "confirm") {
      result = await updateAppointmentRequestStatusInDb(id, "confirmed");
    } else if (action === "cancel") {
      result = await updateAppointmentRequestStatusInDb(id, "cancelled");
    } else if (action === "restore") {
      result = await updateAppointmentRequestStatusInDb(id, "pending");
    } else if (action === "convert_to_queue") {
      if (session.role !== "secretary") {
        return NextResponse.json(
          {
            ok: false,
            error: "صلاحية مرفوضة: إدخال المرضى إلى الطابور محصور في حساب السكرتيرة فقط.",
          },
          { status: 403 }
        );
      }
      result = await convertAppointmentRequestToQueueInDb(id, session);
    } else {
      return NextResponse.json(
        { ok: false, error: "إجراء غير صالح." },
        { status: 400 }
      );
    }

    const requests = await getAppointmentRequestsInDb();
    return NextResponse.json({ ok: true, result, requests });
  } catch (err) {
    if (err instanceof DayClosedError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: 403 }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "تعذر تحديث طلب الموعد.",
      },
      { status: 400 }
    );
  }
}

/**
 * DELETE /api/appointment-requests?id=...
 * Protected: doctor & secretary only
 */
export async function DELETE(req: Request) {
  const session = await getAuthenticatedStaff();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "غير مصرح: يرجى تسجيل الدخول أولاً." },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    let id = (searchParams.get("id") ?? "").trim();
    if (!id) {
      try {
        const body = (await req.json()) as Record<string, unknown>;
        id = String(body?.id ?? "").trim();
      } catch {
        // ignore missing body
      }
    }
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "معرّف الطلب مطلوب." },
        { status: 400 }
      );
    }
    await deleteAppointmentRequestInDb(id);
    const requests = await getAppointmentRequestsInDb();
    return NextResponse.json({ ok: true, requests });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "تعذر حذف طلب الموعد.",
      },
      { status: 400 }
    );
  }
}
