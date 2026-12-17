import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  addExpenseInDb,
  addIncomeInDb,
  addInventoryItemInDb,
  adjustInventoryInDb,
  bookAppointmentInDb,
  cancelAppointmentInDb,
  createPrescriptionInDb,
  deleteExpenseInDb,
  deleteIncomeInDb,
  getClinicSnapshot,
  rescheduleAppointmentInDb,
  setFinancialOverridesInDb,
  setQueueOverridesInDb,
  toggleAppointmentPaidInDb,
  updateAppointmentRemindersInDb,
  updateAppointmentStatusInDb,
  updateClinicSettingsInDb,
  updateExpenseInDb,
  updateHistoricalMonthInDb,
  updateIncomeInDb,
  updatePatientEHRInDb,
  verifySessionToken,
} from "@/lib/sqlite-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_NAME = "ortho_staff_token";

export async function GET() {
  const snapshot = getClinicSnapshot();
  return NextResponse.json(snapshot);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const jar = await cookies();
    const session = verifySessionToken(jar.get(COOKIE_NAME)?.value);

    const isStaff =
      session?.role === "doctor" || session?.role === "secretary";

    // Staff-only actions (both Doctor & Secretary have full access to Finance, Queue Override, and Clinic Settings)
    const staffOnlyActions = new Set([
      "addExpense",
      "updateExpense",
      "deleteExpense",
      "addIncome",
      "updateIncome",
      "deleteIncome",
      "updateHistoricalMonth",
      "setFinancialOverrides",
      "setQueueOverrides",
      "updateClinicSettings",
      "adjustInventory",
      "addInventoryItem",
    ]);

    const doctorOnlyActions = new Set([
      "createPrescription",
      "updatePatientEHR",
    ]);

    if (doctorOnlyActions.has(action) && session?.role !== "doctor") {
      return NextResponse.json(
        { error: "هذه العملية تتطلب صلاحية طبيب العظام." },
        { status: 403 }
      );
    }

    if (staffOnlyActions.has(action) && !isStaff) {
      return NextResponse.json(
        { error: "يرجى تسجيل الدخول بصلاحية الطبيب أو السكرتير." },
        { status: 403 }
      );
    }

    let result: unknown = null;

    switch (action) {
      case "bookAppointment":
        result = bookAppointmentInDb(body.payload);
        break;
      case "updateAppointmentStatus":
        updateAppointmentStatusInDb(body.appointmentId, body.status);
        break;
      case "toggleAppointmentPaid":
        toggleAppointmentPaidInDb(body.appointmentId);
        break;
      case "rescheduleAppointment":
        rescheduleAppointmentInDb(
          body.appointmentId,
          body.newDate,
          body.newTime
        );
        break;
      case "cancelAppointment":
        cancelAppointmentInDb(body.appointmentId);
        break;
      case "updateAppointmentReminders":
        updateAppointmentRemindersInDb(
          body.appointmentId,
          Boolean(body.reminder24h),
          Boolean(body.reminder2h)
        );
        break;
      case "updatePatientEHR":
        updatePatientEHRInDb(body.patient);
        break;
      case "addExpense":
        addExpenseInDb(body.payload);
        break;
      case "updateExpense":
        updateExpenseInDb(body.expense);
        break;
      case "deleteExpense":
        deleteExpenseInDb(body.expenseId);
        break;
      case "addIncome":
        addIncomeInDb(body.payload);
        break;
      case "updateIncome":
        updateIncomeInDb(body.income);
        break;
      case "deleteIncome":
        deleteIncomeInDb(body.incomeId);
        break;
      case "updateHistoricalMonth":
        updateHistoricalMonthInDb(body.metric);
        break;
      case "setFinancialOverrides":
        setFinancialOverridesInDb(body.overrides);
        break;
      case "setQueueOverrides":
        setQueueOverridesInDb(body.overrides);
        break;
      case "updateClinicSettings":
        updateClinicSettingsInDb(body.settings);
        break;
      case "createPrescription":
        result = createPrescriptionInDb(body.payload);
        break;
      case "adjustInventory":
        adjustInventoryInDb(body.itemId, Number(body.delta));
        break;
      case "addInventoryItem":
        addInventoryItemInDb(body.payload);
        break;
      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }

    const snapshot = getClinicSnapshot();
    return NextResponse.json({ ok: true, result, snapshot });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "حدث خطأ في قاعدة البيانات.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
