import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  addComparisonMonthInDb,
  addDebtInDb,
  addExpenseInDb,
  addVisitInDb,
  archiveVisitFromQueueInDb,
  callNextPatientInDb,
  clearFinishedFromQueueInDb,
  closeDailyRegisterInDb,
  confirmCheckoutPaymentInDb,
  DayClosedError,
  deleteExpenseInDb,
  deleteServiceInDb,
  deleteVisitInDb,
  getClinicSettings,
  getDailyClosingsHistory,
  getDailyClosingSummary,
  getLiveQueueMetrics,
  getMonthlyFinanceReport,
  getPatientDebtsInDb,
  getPatientsSummaryInDb,
  getServicesInDb,
  getSettledDebtsInDb,
  getTodayServerISO,
  getVisitsForDate,
  recordPaymentInDb,
  removeComparisonMonthInDb,
  reorderVisitInDb,
  resetFinanceDataInDb,
  FinanceResetScope,
  setClinicStatusInDb,
  updateClinicSettingsInDb,
  updateDebtMetaInDb,
  updateVisitServicesInDb,
  updateVisitStatusInDb,
  upsertServiceInDb,
  verifySessionToken,
} from "@/lib/sqlite-db";
import { ClinicStatus, ExpenseType, QueueStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_NAME = "ortho_staff_token";

function buildRoleScopedDashboardPayload(role: "doctor" | "secretary") {
  const today = getTodayServerISO();
  const base = {
    serverDate: today,
    clinicSettings: getClinicSettings(),
    queueMetrics: getLiveQueueMetrics(today),
    services: getServicesInDb(),
    patients: getPatientsSummaryInDb(),
    todayVisits: getVisitsForDate(today),
    debts: getPatientDebtsInDb(),
    settledDebts: getSettledDebtsInDb(),
    todayClosing: getDailyClosingSummary(today),
  };

  if (role === "doctor") {
    return {
      ...base,
      dailyClosingsHistory: getDailyClosingsHistory(),
      monthlyFinance: getMonthlyFinanceReport(today.slice(0, 7)),
    };
  }

  // Strictly omit expenses, monthly profit & past closings for secretary
  return {
    ...base,
    dailyClosingsHistory: [],
    monthlyFinance: null,
  };
}

export async function GET() {
  const jar = await cookies();
  const session = verifySessionToken(jar.get(COOKIE_NAME)?.value);

  if (!session) {
    return NextResponse.json(
      { ok: false, error: "يجب تسجيل الدخول للوصول إلى بيانات العيادة." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    ...buildRoleScopedDashboardPayload(session.role),
  });
}

const DOCTOR_ONLY_ACTIONS = new Set([
  "callNextPatient",
  "closeDailyRegister",
  "upsertService",
  "deleteService",
  "updateClinicSettings",
  "addExpense",
  "deleteExpense",
  "addComparisonMonth",
  "removeComparisonMonth",
  "resetFinanceData",
]);

const SECRETARY_ONLY_ACTIONS = new Set([
  "addVisit",
  "confirmCheckoutPayment",
  "addDebt",
  "updateDebtMeta",
]);

export async function POST(req: Request) {
  const jar = await cookies();
  const session = verifySessionToken(jar.get(COOKIE_NAME)?.value);

  if (!session) {
    return NextResponse.json(
      { ok: false, error: "غير مصرح: يرجى تسجيل الدخول أولاً." },
      { status: 401 }
    );
  }

  const body = (await req.json()) as Record<string, unknown>;
  const action = String(body?.action ?? "");

  if (DOCTOR_ONLY_ACTIONS.has(action) && session.role !== "doctor") {
    return NextResponse.json(
      {
        ok: false,
        error: "صلاحية مرفوضة: هذا الإجراء مخصّص للطبيب فقط.",
      },
      { status: 403 }
    );
  }

  if (SECRETARY_ONLY_ACTIONS.has(action) && session.role !== "secretary") {
    return NextResponse.json(
      {
        ok: false,
        error: "صلاحية مرفوضة: تسجيل المرضى وإدارة الديون محصورة في حساب السكرتيرة فقط.",
      },
      { status: 403 }
    );
  }

  if (
    action === "recordPayment" &&
    body?.forceType === "debt_repayment" &&
    session.role !== "secretary"
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "صلاحية مرفوضة: تسديد الديون محصور في حساب السكرتيرة فقط (حساب الطبيب للعرض فقط).",
      },
      { status: 403 }
    );
  }

  try {
    let result: unknown = null;

    switch (action) {
      case "setClinicStatus": {
        const raw = String(body?.status ?? "open");
        const status: ClinicStatus =
          raw === "break" || raw === "closed" ? raw : "open";
        result = setClinicStatusInDb(status);
        break;
      }

      case "addVisit": {
        const patientName = String(body?.patientName ?? "").trim();
        const patientPhone = String(body?.patientPhone ?? "").trim();
        if (!patientName || !patientPhone) {
          return NextResponse.json(
            { ok: false, error: "اسم المريض ورقم الهاتف مطلوبان." },
            { status: 400 }
          );
        }
        result = addVisitInDb(
          {
            patientId: body?.patientId ? String(body.patientId) : undefined,
            patientName,
            patientPhone,
            patientAge:
              body?.patientAge !== undefined &&
              body?.patientAge !== null &&
              body?.patientAge !== ""
                ? Number(body.patientAge)
                : null,
            visitTypeCode: body?.visitTypeCode
              ? String(body.visitTypeCode)
              : undefined,
            acteIds: Array.isArray(body?.acteIds)
              ? body.acteIds.map(String)
              : [],
            complaint: String(body?.complaint ?? ""),
            frontOfQueue: Boolean(body?.frontOfQueue),
            isUrgent: Boolean(body?.isUrgent),
            isControl: Boolean(body?.isControl),
          },
          session
        );
        break;
      }

      case "confirmCheckoutPayment": {
        confirmCheckoutPaymentInDb(
          {
            visitId: String(body?.visitId ?? ""),
            paidNow: Number(body?.paidNow ?? 0),
            note: String(body?.note ?? ""),
          },
          session
        );
        break;
      }

      case "updateVisitStatus": {
        updateVisitStatusInDb(
          String(body?.visitId ?? ""),
          String(body?.status ?? "في الانتظار") as QueueStatus
        );
        break;
      }

      case "callNextPatient": {
        result = callNextPatientInDb({
          visitTypeCode: body?.visitTypeCode
            ? String(body.visitTypeCode)
            : undefined,
          acteIds: Array.isArray(body?.acteIds)
            ? body.acteIds.map(String)
            : undefined,
          finalAmount:
            body?.finalAmount !== undefined && body?.finalAmount !== null && body?.finalAmount !== ""
              ? Number(body.finalAmount)
              : undefined,
        });
        break;
      }

      case "reorderVisit": {
        const dir = String(body?.direction ?? "up");
        reorderVisitInDb(
          String(body?.visitId ?? ""),
          dir === "down" || dir === "front" ? dir : "up"
        );
        break;
      }

      case "updateVisitServices": {
        updateVisitServicesInDb(
          String(body?.visitId ?? ""),
          String(body?.visitTypeCode ?? "consultation"),
          Array.isArray(body?.acteIds) ? body.acteIds.map(String) : []
        );
        break;
      }

      case "deleteVisit": {
        deleteVisitInDb(String(body?.visitId ?? ""));
        break;
      }

      case "archiveVisitFromQueue": {
        archiveVisitFromQueueInDb(String(body?.visitId ?? ""));
        break;
      }

      case "clearFinishedFromQueue": {
        result = clearFinishedFromQueueInDb(getTodayServerISO());
        break;
      }

      case "recordPayment": {
        recordPaymentInDb(
          {
            visitId: String(body?.visitId ?? ""),
            amount: Number(body?.amount ?? 0),
            note: String(body?.note ?? ""),
            forceType:
              body?.forceType === "debt_repayment" ||
              body?.forceType === "visit_payment"
                ? body.forceType
                : undefined,
          },
          session
        );
        break;
      }

      case "addDebt": {
        result = addDebtInDb(
          {
            patientId: body?.patientId ? String(body.patientId) : undefined,
            patientName: String(body?.patientName ?? ""),
            patientPhone: String(body?.patientPhone ?? ""),
            amount: Number(body?.amount ?? 0),
            note: String(body?.note ?? ""),
            dueDate: body?.dueDate ? String(body.dueDate) : undefined,
            paidImmediately: Boolean(body?.paidImmediately),
          },
          session
        );
        break;
      }

      case "updateDebtMeta": {
        updateDebtMetaInDb({
          visitId: String(body?.visitId ?? ""),
          patientPhone: String(body?.patientPhone ?? ""),
          note: String(body?.note ?? ""),
        });
        break;
      }

      case "closeDailyRegister": {
        const date = String(body?.date ?? getTodayServerISO());
        result = closeDailyRegisterInDb(
          date,
          Number(body?.actualCash ?? 0),
          String(body?.note ?? ""),
          session
        );
        break;
      }

      case "upsertService": {
        result = upsertServiceInDb({
          id: body?.id ? String(body.id) : undefined,
          code: String(body?.code ?? ""),
          nameAr: String(body?.nameAr ?? ""),
          nameFr: String(body?.nameFr ?? ""),
          category: body?.category === "visit" ? "visit" : "acte",
          price: Number(body?.price ?? 0),
          isActive: body?.isActive !== false,
        });
        break;
      }

      case "deleteService": {
        result = deleteServiceInDb(String(body?.serviceId ?? ""));
        break;
      }

      case "updateClinicSettings": {
        const settings = (body?.settings ?? {}) as Record<string, unknown>;
        result = updateClinicSettingsInDb(settings);
        break;
      }

      case "addExpense": {
        result = addExpenseInDb(
          {
            title: String(body?.title ?? ""),
            expenseType: (body?.expenseType === "fixed"
              ? "fixed"
              : "variable") as ExpenseType,
            category: String(body?.category ?? ""),
            amount: Number(body?.amount ?? 0),
            expenseDate: String(body?.expenseDate ?? getTodayServerISO()),
            note: String(body?.note ?? ""),
          },
          session
        );
        break;
      }

      case "deleteExpense": {
        deleteExpenseInDb(String(body?.expenseId ?? ""));
        break;
      }

      case "addComparisonMonth": {
        result = addComparisonMonthInDb(String(body?.monthKey ?? ""));
        break;
      }

      case "removeComparisonMonth": {
        removeComparisonMonthInDb(String(body?.monthKey ?? ""));
        break;
      }

      case "resetFinanceData": {
        const rawScope = String(body?.scope ?? "");
        const validScopes = new Set([
          "income",
          "debts",
          "expenses",
          "profit",
          "chart_previous",
          "chart_all",
        ]);
        if (!validScopes.has(rawScope)) {
          return NextResponse.json(
            { ok: false, error: "نطاق التصفير غير صالح." },
            { status: 400 }
          );
        }
        resetFinanceDataInDb({
          scope: rawScope as FinanceResetScope,
          monthKey: String(body?.monthKey ?? getTodayServerISO().slice(0, 7)),
        });
        break;
      }

      default:
        return NextResponse.json(
          { ok: false, error: "إجراء غير مدعوم." },
          { status: 400 }
        );
    }

    return NextResponse.json({
      ok: true,
      result,
      ...buildRoleScopedDashboardPayload(session.role),
    });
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
        error: err instanceof Error ? err.message : "حدث خطأ غير متوقع.",
      },
      { status: 400 }
    );
  }
}
