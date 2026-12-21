"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  ClinicSettings,
  ClinicStatus,
  DailyClosingRecord,
  DailyClosingSummary,
  DebtItem,
  ExpenseType,
  LiveQueueMetrics,
  MonthlyFinanceReport,
  PatientDebtGroup,
  PatientSummary,
  PublicClinicPayload,
  QueueStatus,
  ServiceItem,
  StaffSession,
  VisitRecord,
} from "./types";
import { DEFAULT_CLINIC_SETTINGS, SSR_STATIC_DATE } from "./seed-data";

export interface DashboardPayload {
  serverDate: string;
  clinicSettings: ClinicSettings;
  queueMetrics: LiveQueueMetrics;
  services: ServiceItem[];
  patients: PatientSummary[];
  todayVisits: VisitRecord[];
  debts: PatientDebtGroup[];
  settledDebts: DebtItem[];
  todayClosing: DailyClosingSummary;
  dailyClosingsHistory: DailyClosingRecord[];
  monthlyFinance: MonthlyFinanceReport | null;
}

interface ClinicContextValue {
  hydrated: boolean;
  serverDate: string;
  clinicSettings: ClinicSettings;
  queueMetrics: LiveQueueMetrics;
  staffSession: StaffSession | null;
  dashboard: DashboardPayload | null;
  dashboardLoading: boolean;
  refreshPublic: () => Promise<void>;
  refreshDashboard: () => Promise<void>;
  signInStaff: (input: {
    mode: "password" | "pin";
    username: string;
    password?: string;
    pin?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  signOutStaff: () => Promise<void>;
  mutateClinic: (
    body: Record<string, unknown>
  ) => Promise<{ ok: boolean; error?: string; result?: unknown }>;
  setClinicStatus: (
    status: ClinicStatus
  ) => Promise<{ ok: boolean; error?: string }>;
  addVisit: (input: {
    patientId?: string;
    patientName: string;
    patientPhone: string;
    patientAge?: number | null;
    visitTypeCode?: string;
    acteIds?: string[];
    complaint?: string;
    paidToday?: number;
    frontOfQueue?: boolean;
    isUrgent?: boolean;
    isControl?: boolean;
    paymentNote?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  confirmCheckoutPayment: (input: {
    visitId: string;
    paidNow: number;
    note?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateVisitStatus: (
    visitId: string,
    status: QueueStatus
  ) => Promise<{ ok: boolean; error?: string }>;
  callNextPatient: (input?: {
    visitTypeCode?: string;
    acteIds?: string[];
    finalAmount?: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  reorderVisit: (
    visitId: string,
    direction: "up" | "down" | "front"
  ) => Promise<{ ok: boolean; error?: string }>;
  updateVisitServices: (
    visitId: string,
    visitTypeCode: string,
    acteIds: string[]
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteVisit: (visitId: string) => Promise<{ ok: boolean; error?: string }>;
  archiveVisitFromQueue: (
    visitId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  clearFinishedFromQueue: () => Promise<{
    ok: boolean;
    error?: string;
    result?: unknown;
  }>;
  recordPayment: (input: {
    visitId: string;
    amount: number;
    note?: string;
    forceType?: "visit_payment" | "debt_repayment";
  }) => Promise<{ ok: boolean; error?: string }>;
  addDebt: (input: {
    patientId?: string;
    patientName: string;
    patientPhone: string;
    amount: number;
    note?: string;
    dueDate?: string;
    paidImmediately?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateDebtMeta: (input: {
    visitId: string;
    patientPhone: string;
    note: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  closeDailyRegister: (input: {
    date: string;
    actualCash: number;
    note?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  upsertService: (input: {
    id?: string;
    code: string;
    nameAr: string;
    nameFr?: string;
    category: "visit" | "acte";
    price: number;
    isActive?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteService: (
    serviceId: string
  ) => Promise<{ ok: boolean; error?: string; result?: unknown }>;
  updateClinicSettings: (
    settings: Partial<ClinicSettings>
  ) => Promise<{ ok: boolean; error?: string }>;
  addExpense: (input: {
    title: string;
    expenseType: ExpenseType;
    category: string;
    amount: number;
    expenseDate: string;
    note?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteExpense: (
    expenseId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  addComparisonMonth: (
    monthKey: string
  ) => Promise<{ ok: boolean; error?: string }>;
  removeComparisonMonth: (
    monthKey: string
  ) => Promise<{ ok: boolean; error?: string }>;
  resetFinanceData: (input: {
    scope:
      | "income"
      | "debts"
      | "expenses"
      | "profit"
      | "chart_previous"
      | "chart_all";
    monthKey: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const DEFAULT_QUEUE_METRICS: LiveQueueMetrics = {
  clinicStatus: "open",
  todayTotalRegistered: 0,
  currentExamQueueNumber: null,
  currentExamVisitId: null,
  waitingCount: 0,
  completedCount: 0,
  estimatedWaitMinutes: 0,
};

const ClinicContext = createContext<ClinicContextValue | null>(null);

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [serverDate, setServerDate] = useState(SSR_STATIC_DATE);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings>(
    DEFAULT_CLINIC_SETTINGS
  );
  const [queueMetrics, setQueueMetrics] = useState<LiveQueueMetrics>(
    DEFAULT_QUEUE_METRICS
  );
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  const applyPublicPayload = useCallback((data: PublicClinicPayload) => {
    setClinicSettings(data.clinicSettings);
    setQueueMetrics(data.queueMetrics);
    setServerDate(data.serverDate);
  }, []);

  const applyDashboardPayload = useCallback((data: DashboardPayload) => {
    setDashboard(data);
    setClinicSettings(data.clinicSettings);
    setQueueMetrics(data.queueMetrics);
    setServerDate(data.serverDate);
  }, []);

  const refreshPublic = useCallback(async () => {
    try {
      const res = await fetch("/api/public", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as PublicClinicPayload;
        applyPublicPayload(json);
      }
    } catch {
      // ignore transient network error
    }
  }, [applyPublicPayload]);

  const refreshDashboard = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const res = await fetch("/api/clinic", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as DashboardPayload & { ok: boolean };
        applyDashboardPayload(json);
      } else if (res.status === 401) {
        setStaffSession(null);
        setDashboard(null);
      }
    } catch {
      // ignore transient error
    } finally {
      setDashboardLoading(false);
    }
  }, [applyDashboardPayload]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [pubRes, authRes] = await Promise.all([
          fetch("/api/public", { cache: "no-store" }),
          fetch("/api/auth", { cache: "no-store" }),
        ]);

        if (active && pubRes.ok) {
          const pubJson = (await pubRes.json()) as PublicClinicPayload;
          applyPublicPayload(pubJson);
        }

        if (active && authRes.ok) {
          const authJson = (await authRes.json()) as {
            staffSession: StaffSession | null;
          };
          setStaffSession(authJson.staffSession);
          if (authJson.staffSession) {
            const dashRes = await fetch("/api/clinic", { cache: "no-store" });
            if (active && dashRes.ok) {
              const dashJson = (await dashRes.json()) as DashboardPayload;
              applyDashboardPayload(dashJson);
            }
          }
        }
      } finally {
        if (active) setHydrated(true);
      }
    }

    void bootstrap();

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void refreshPublic();
      }
    }, 20000);

    const onVisibilityOrFocus = () => {
      if (!document.hidden) {
        void refreshPublic();
      }
    };
    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
    };
  }, [applyDashboardPayload, applyPublicPayload, refreshPublic]);

  const signInStaff = useCallback(
    async (input: {
      mode: "password" | "pin";
      username: string;
      password?: string;
      pin?: string;
    }) => {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        staffSession?: StaffSession | null;
      };
      if (!res.ok || !json.ok || !json.staffSession) {
        return { ok: false, error: json.error ?? "تعذر تسجيل الدخول." };
      }
      setStaffSession(json.staffSession);
      await refreshDashboard();
      return { ok: true };
    },
    [refreshDashboard]
  );

  const signOutStaff = useCallback(async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setStaffSession(null);
    setDashboard(null);
  }, []);

  const mutateClinic = useCallback(
    async (body: Record<string, unknown>) => {
      try {
        const res = await fetch("/api/clinic", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = (await res.json()) as DashboardPayload & {
          ok: boolean;
          error?: string;
          result?: unknown;
        };
        if (!res.ok || !json.ok) {
          return {
            ok: false,
            error: json.error ?? "تعذر تنفيذ العملية.",
          };
        }
        applyDashboardPayload(json);
        return { ok: true, result: json.result };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم." };
      }
    },
    [applyDashboardPayload]
  );

  const setClinicStatus = useCallback(
    (status: ClinicStatus) => mutateClinic({ action: "setClinicStatus", status }),
    [mutateClinic]
  );

  const addVisit = useCallback(
    (input: {
      patientId?: string;
      patientName: string;
      patientPhone: string;
      patientAge?: number | null;
      visitTypeCode?: string;
      acteIds?: string[];
      complaint?: string;
      paidToday?: number;
      frontOfQueue?: boolean;
      isUrgent?: boolean;
      isControl?: boolean;
      paymentNote?: string;
    }) => mutateClinic({ action: "addVisit", ...input }),
    [mutateClinic]
  );

  const confirmCheckoutPayment = useCallback(
    (input: { visitId: string; paidNow: number; note?: string }) =>
      mutateClinic({ action: "confirmCheckoutPayment", ...input }),
    [mutateClinic]
  );

  const updateVisitStatus = useCallback(
    (visitId: string, status: QueueStatus) =>
      mutateClinic({ action: "updateVisitStatus", visitId, status }),
    [mutateClinic]
  );

  const callNextPatient = useCallback(
    (input?: {
      visitTypeCode?: string;
      acteIds?: string[];
      finalAmount?: number;
    }) => mutateClinic({ action: "callNextPatient", ...(input ?? {}) }),
    [mutateClinic]
  );

  const reorderVisit = useCallback(
    (visitId: string, direction: "up" | "down" | "front") =>
      mutateClinic({ action: "reorderVisit", visitId, direction }),
    [mutateClinic]
  );

  const updateVisitServices = useCallback(
    (visitId: string, visitTypeCode: string, acteIds: string[]) =>
      mutateClinic({
        action: "updateVisitServices",
        visitId,
        visitTypeCode,
        acteIds,
      }),
    [mutateClinic]
  );

  const deleteVisit = useCallback(
    (visitId: string) => mutateClinic({ action: "deleteVisit", visitId }),
    [mutateClinic]
  );

  const archiveVisitFromQueue = useCallback(
    (visitId: string) =>
      mutateClinic({ action: "archiveVisitFromQueue", visitId }),
    [mutateClinic]
  );

  const clearFinishedFromQueue = useCallback(
    () => mutateClinic({ action: "clearFinishedFromQueue" }),
    [mutateClinic]
  );

  const recordPayment = useCallback(
    (input: {
      visitId: string;
      amount: number;
      note?: string;
      forceType?: "visit_payment" | "debt_repayment";
    }) => mutateClinic({ action: "recordPayment", ...input }),
    [mutateClinic]
  );

  const addDebt = useCallback(
    (input: {
      patientId?: string;
      patientName: string;
      patientPhone: string;
      amount: number;
      note?: string;
      dueDate?: string;
      paidImmediately?: boolean;
    }) => mutateClinic({ action: "addDebt", ...input }),
    [mutateClinic]
  );

  const updateDebtMeta = useCallback(
    (input: { visitId: string; patientPhone: string; note: string }) =>
      mutateClinic({ action: "updateDebtMeta", ...input }),
    [mutateClinic]
  );

  const closeDailyRegister = useCallback(
    (input: { date: string; actualCash: number; note?: string }) =>
      mutateClinic({ action: "closeDailyRegister", ...input }),
    [mutateClinic]
  );

  const upsertService = useCallback(
    (input: {
      id?: string;
      code: string;
      nameAr: string;
      nameFr?: string;
      category: "visit" | "acte";
      price: number;
      isActive?: boolean;
    }) => mutateClinic({ action: "upsertService", ...input }),
    [mutateClinic]
  );

  const deleteService = useCallback(
    (serviceId: string) => mutateClinic({ action: "deleteService", serviceId }),
    [mutateClinic]
  );

  const updateClinicSettings = useCallback(
    (settings: Partial<ClinicSettings>) =>
      mutateClinic({ action: "updateClinicSettings", settings }),
    [mutateClinic]
  );

  const addExpense = useCallback(
    (input: {
      title: string;
      expenseType: ExpenseType;
      category: string;
      amount: number;
      expenseDate: string;
      note?: string;
    }) => mutateClinic({ action: "addExpense", ...input }),
    [mutateClinic]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => mutateClinic({ action: "deleteExpense", expenseId }),
    [mutateClinic]
  );

  const addComparisonMonth = useCallback(
    (monthKey: string) =>
      mutateClinic({ action: "addComparisonMonth", monthKey }),
    [mutateClinic]
  );

  const removeComparisonMonth = useCallback(
    (monthKey: string) =>
      mutateClinic({ action: "removeComparisonMonth", monthKey }),
    [mutateClinic]
  );

  const resetFinanceData = useCallback(
    (input: {
      scope:
        | "income"
        | "debts"
        | "expenses"
        | "profit"
        | "chart_previous"
        | "chart_all";
      monthKey: string;
    }) => mutateClinic({ action: "resetFinanceData", ...input }),
    [mutateClinic]
  );

  return (
    <ClinicContext.Provider
      value={{
        hydrated,
        serverDate,
        clinicSettings,
        queueMetrics,
        staffSession,
        dashboard,
        dashboardLoading,
        refreshPublic,
        refreshDashboard,
        signInStaff,
        signOutStaff,
        mutateClinic,
        setClinicStatus,
        addVisit,
        confirmCheckoutPayment,
        updateVisitStatus,
        callNextPatient,
        reorderVisit,
        updateVisitServices,
        deleteVisit,
        archiveVisitFromQueue,
        clearFinishedFromQueue,
        recordPayment,
        addDebt,
        updateDebtMeta,
        closeDailyRegister,
        upsertService,
        deleteService,
        updateClinicSettings,
        addExpense,
        deleteExpense,
        addComparisonMonth,
        removeComparisonMonth,
        resetFinanceData,
      }}
    >
      {children}
    </ClinicContext.Provider>
  );
}

export function useClinic() {
  const ctx = useContext(ClinicContext);
  if (!ctx) {
    throw new Error("useClinic must be used within ClinicProvider");
  }
  return ctx;
}
