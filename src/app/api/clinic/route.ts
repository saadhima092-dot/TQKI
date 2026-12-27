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
  getAppointmentRequestsInDb,
  getClinicSettings,
  getDailyClosingsHistory,
  getDailyClosingSummary,
  getLiveQueueMetrics,
  getMonthlyFinanceReport,
  getPatientDebtsInDb,
  getPatientsSummaryInDb,
  getQueueDaysSummaryInDb,
  getServicesInDb,
  getSettledDebtsInDb,
  getTodayServerISO,
  getVisitsForDate,
  isDayClosed,
  listStaffAccountsInDb,
  recordPaymentInDb,
  removeComparisonMonthInDb,
  reorderVisitInDb,
  resetFinanceDataInDb,
  FinanceResetScope,
  setClinicStatusInDb,
  setLiveQueueOverrideInDb,
  signSessionToken,
  updateClinicSettingsInDb,
  updateDebtMetaInDb,
  updateStaffCredentialsInDb,
  updateVisitServicesInDb,
  updateVisitStatusInDb,
  upsertServiceInDb,
  verifySessionToken,
} from "@/lib/sqlite-db";
import { ClinicStatus, ExpenseType, QueueStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_NAME = "ortho_staff_token";

function sanitizeDateParam(raw: unknown, fallback: string): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

async function buildRoleScopedDashboardPayload(
  role: "doctor" | "secretary",
  queueDateParam?: string
) {
  const today = getTodayServerISO();
  const selectedQueueDate = sanitizeDateParam(queueDateParam, today);
  const [
    clinicSettings,
    queueMetrics,
    services,
    patients,
    todayVisits,
    selectedQueueVisits,
    selectedQueueIsClosed,
    queueDaysSummary,
    debts,
    settledDebts,
    todayClosing,
    appointmentRequests,
  ] = await Promise.all([
    getClinicSettings(),
    getLiveQueueMetrics(today),
    getServicesInDb(),
    getPatientsSummaryInDb(),
    getVisitsForDate(today),
    selectedQueueDate === today
      ? getVisitsForDate(today)
      : getVisitsForDate(selectedQueueDate),
    isDayClosed(selectedQueueDate),
    getQueueDaysSummaryInDb(today),
    getPatientDebtsInDb(),
    getSettledDebtsInDb(),
    getDailyClosingSummary(today),
    getAppointmentRequestsInDb(),
  ]);

  const base = {
    serverDate: today,
    selectedQueueDate,
    selectedQueueVisits,
    selectedQueueIsClosed,
    queueDaysSummary,
    clinicSettings,
    queueMetrics,
    services,
    patients,
    todayVisits,
    debts,
    settledDebts,
    todayClosing,
    appointmentRequests,
  };

  if (role === "doctor") {
    const [dailyClosingsHistory, monthlyFinance, staffAccounts] =
      await Promise.all([
        getDailyClosingsHistory(),
        clinicSettings.enableProfitTracking
          ? getMonthlyFinanceReport(today.slice(0, 7))
          : Promise.resolve(null),
        listStaffAccountsInDb(),
      ]);
    return {
      ...base,
      dailyClosingsHistory,
      monthlyFinance,
      staffAccounts,
    };
  }

  // Strictly omit expenses, monthly profit, staff accounts & past closings for secretary
  return {
    ...base,
    dailyClosingsHistory: [],
    monthlyFinance: null,
    staffAccounts: [],
  };
}

export async function GET(req: Request) {
  const jar = await cookies();
  const session = verifySessionToken(jar.get(COOKIE_NAME)?.value);

  if (!session) {
    return NextResponse.json(
      { ok: false, error: "يجب تسجيل الدخول للوصول إلى بيانات العيادة." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const queueDateParam = searchParams.get("queueDate") ?? undefined;

  return NextResponse.json({
    ok: true,
    ...(await buildRoleScopedDashboardPayload(session.role, queueDateParam)),
  });
}

const DOCTOR_ONLY_ACTIONS = new Set([
  "closeDailyRegister",
  "upsertService",
  "deleteService",
  "updateClinicSettings",
  "updateStaffCredentials",
  "addExpense",
  "deleteExpense",
  "addComparisonMonth",
  "removeComparisonMonth",
  "resetFinanceData",
]);

const SECRETARY_ONLY_ACTIONS = new Set([
  "addVisit",
  "callNextPatient",
  "updateVisitStatus",
  "reorderVisit",
  "updateVisitServices",
  "deleteVisit",
  "archiveVisitFromQueue",
  "clearFinishedFromQueue",
  "confirmCheckoutPayment",
  "recordPayment",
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
        error: "صلاحية مرفوضة: إدارة الطابور اليومي وتحصيل الدفعات والديون محصورة في حساب السكرتيرة فقط (حساب الطبيب للمراقبة فقط).",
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
        result = await setClinicStatusInDb(status);
        break;
      }

      case "setLiveQueueOverride": {
        const waitingCount = Number(body?.waitingCount ?? 0);
        const estRaw = body?.estimatedWaitMinutes;
        const estimatedWaitMinutes =
          estRaw === null || estRaw === undefined || estRaw === ""
            ? null
            : Number(estRaw);
        result = await setLiveQueueOverrideInDb({
          waitingCount,
          estimatedWaitMinutes,
        });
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
        result = await addVisitInDb(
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
            visitDate: body?.visitDate ? String(body.visitDate) : undefined,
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
        await confirmCheckoutPaymentInDb(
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
        await updateVisitStatusInDb(
          String(body?.visitId ?? ""),
          String(body?.status ?? "في الانتظار") as QueueStatus
        );
        break;
      }

      case "callNextPatient": {
        result = await callNextPatientInDb({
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
        await reorderVisitInDb(
          String(body?.visitId ?? ""),
          dir === "down" || dir === "front" ? dir : "up"
        );
        break;
      }

      case "updateVisitServices": {
        await updateVisitServicesInDb(
          String(body?.visitId ?? ""),
          String(body?.visitTypeCode ?? "consultation"),
          Array.isArray(body?.acteIds) ? body.acteIds.map(String) : []
        );
        break;
      }

      case "deleteVisit": {
        await deleteVisitInDb(String(body?.visitId ?? ""));
        break;
      }

      case "archiveVisitFromQueue": {
        await archiveVisitFromQueueInDb(String(body?.visitId ?? ""));
        break;
      }

      case "clearFinishedFromQueue": {
        const targetDate = sanitizeDateParam(body?.date, getTodayServerISO());
        result = await clearFinishedFromQueueInDb(targetDate);
        break;
      }

      case "recordPayment": {
        await recordPaymentInDb(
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
        result = await addDebtInDb(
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
        await updateDebtMetaInDb({
          visitId: String(body?.visitId ?? ""),
          patientPhone: String(body?.patientPhone ?? ""),
          note: String(body?.note ?? ""),
        });
        break;
      }

      case "closeDailyRegister": {
        const date = String(body?.date ?? getTodayServerISO());
        result = await closeDailyRegisterInDb(
          date,
          Number(body?.actualCash ?? 0),
          String(body?.note ?? ""),
          session
        );
        break;
      }

      case "upsertService": {
        result = await upsertServiceInDb({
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
        result = await deleteServiceInDb(String(body?.serviceId ?? ""));
        break;
      }

      case "updateClinicSettings": {
        const settings = (body?.settings ?? {}) as Record<string, unknown>;
        result = await updateClinicSettingsInDb(settings);
        break;
      }

      case "updateStaffCredentials": {
        const targetRole =
          body?.targetRole === "secretary" ? "secretary" : "doctor";
        const newUsername = body?.newUsername
          ? String(body.newUsername)
          : undefined;
        const newPassword = body?.newPassword
          ? String(body.newPassword)
          : undefined;
        const newPin = body?.newPin ? String(body.newPin) : undefined;
        const updatedAcc = await updateStaffCredentialsInDb({
          role: targetRole,
          newUsername,
          newPassword,
          newPin,
        });
        result = updatedAcc;
        // Keep the doctor's active session cookie in sync if their own username changed
        if (targetRole === "doctor" && updatedAcc.username !== session.username) {
          const isHttps =
            req.url.startsWith("https://") ||
            req.headers.get("x-forwarded-proto") === "https";
          jar.set(
            COOKIE_NAME,
            signSessionToken({ ...session, username: updatedAcc.username }),
            {
              httpOnly: true,
              secure: isHttps,
              sameSite: "lax",
              path: "/",
              maxAge: 60 * 60 * 24 * 7,
            }
          );
        }
        break;
      }

      case "addExpense": {
        result = await addExpenseInDb(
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
        await deleteExpenseInDb(String(body?.expenseId ?? ""));
        break;
      }

      case "addComparisonMonth": {
        result = await addComparisonMonthInDb(String(body?.monthKey ?? ""));
        break;
      }

      case "removeComparisonMonth": {
        await removeComparisonMonthInDb(String(body?.monthKey ?? ""));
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
        await resetFinanceDataInDb({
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

    const activeQueueDate = body?.queueDate
      ? String(body.queueDate)
      : undefined;

    return NextResponse.json({
      ok: true,
      result,
      ...(await buildRoleScopedDashboardPayload(session.role, activeQueueDate)),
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
