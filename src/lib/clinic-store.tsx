"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  AppointmentRequestRecord,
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
  QueueDaysSummary,
  QueueStatus,
  ServiceItem,
  StaffAccountMeta,
  StaffRole,
  StaffSession,
  VisitRecord,
} from "./types";
import { DEFAULT_CLINIC_SETTINGS, SSR_STATIC_DATE } from "./seed-data";
import { AppointmentRequestModal } from "@/components/AppointmentRequestModal";

export interface DashboardPayload {
  serverDate: string;
  selectedQueueDate: string;
  selectedQueueVisits: VisitRecord[];
  selectedQueueIsClosed: boolean;
  queueDaysSummary: QueueDaysSummary;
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
  appointmentRequests: AppointmentRequestRecord[];
  staffAccounts?: StaffAccountMeta[];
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
  refreshDashboard: (queueDate?: string) => Promise<void>;
  selectedQueueDate: string;
  selectQueueDate: (date: string) => Promise<void>;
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
  setLiveQueueOverride: (input: {
    waitingCount: number;
    estimatedWaitMinutes?: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  addVisit: (input: {
    patientId?: string;
    patientName: string;
    patientPhone: string;
    patientAge?: number | null;
    visitDate?: string;
    visitTypeCode?: string;
    acteIds?: string[];
    complaint?: string;
    paidToday?: number;
    frontOfQueue?: boolean;
    isUrgent?: boolean;
    isControl?: boolean;
    paymentNote?: string;
  }) => Promise<{ ok: boolean; error?: string; result?: unknown }>;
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
  clearFinishedFromQueue: (date?: string) => Promise<{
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
  updateStaffCredentials: (input: {
    targetRole: StaffRole;
    newUsername?: string;
    newPassword?: string;
    newPin?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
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
  isRequestModalOpen: boolean;
  openRequestModal: () => void;
  closeRequestModal: () => void;
  externalSubmittedRequestInfo: {
    patientName: string;
    phone: string;
    preferredDate: string;
    preferredTime: string;
  } | null;
  openRequestModalWithConfirmation: (info: {
    patientName: string;
    phone: string;
    preferredDate: string;
    preferredTime: string;
  }) => void;
  clearRequestModalConfirmation: () => void;
  submitAppointmentRequest: (input: {
    patientName: string;
    phone: string;
    preferredDate: string;
    preferredTime: string;
    notes?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateAppointmentRequest: (
    id: string,
    action: "confirm" | "cancel" | "restore" | "convert_to_queue"
  ) => Promise<{ ok: boolean; error?: string; result?: unknown }>;
  deleteAppointmentRequest: (
    id: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

const DEFAULT_QUEUE_METRICS: LiveQueueMetrics = {
  clinicStatus: "open",
  todayTotalRegistered: 0,
  currentExamQueueNumber: null,
  currentExamVisitId: null,
  waitingCount: 0,
  completedCount: 0,
  estimatedWaitMinutes: 0,
  lastUpdatedAt: null,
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
  const [selectedQueueDate, setSelectedQueueDate] = useState("");
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [externalSubmittedRequestInfo, setExternalSubmittedRequestInfo] =
    useState<{
      patientName: string;
      phone: string;
      preferredDate: string;
      preferredTime: string;
    } | null>(null);

  const openRequestModal = useCallback(() => {
    setExternalSubmittedRequestInfo(null);
    setIsRequestModalOpen(true);
  }, []);
  const openRequestModalWithConfirmation = useCallback(
    (info: {
      patientName: string;
      phone: string;
      preferredDate: string;
      preferredTime: string;
    }) => {
      setExternalSubmittedRequestInfo(info);
      setIsRequestModalOpen(true);
    },
    []
  );
  const clearRequestModalConfirmation = useCallback(() => {
    setExternalSubmittedRequestInfo(null);
  }, []);
  const closeRequestModal = useCallback(() => setIsRequestModalOpen(false), []);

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

  const refreshDashboard = useCallback(
    async (queueDateOverride?: string) => {
      setDashboardLoading(true);
      try {
        const qDate = queueDateOverride ?? (selectedQueueDate || "");
        const url =
          qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)
            ? `/api/clinic?queueDate=${encodeURIComponent(qDate)}`
            : "/api/clinic";
        const res = await fetch(url, { cache: "no-store" });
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
    },
    [applyDashboardPayload, selectedQueueDate]
  );

  const selectQueueDate = useCallback(
    async (date: string) => {
      setSelectedQueueDate(date);
      await refreshDashboard(date);
    },
    [refreshDashboard]
  );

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
          body: JSON.stringify({
            ...(selectedQueueDate ? { queueDate: selectedQueueDate } : {}),
            ...body,
          }),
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
    [applyDashboardPayload, selectedQueueDate]
  );

  const setClinicStatus = useCallback(
    (status: ClinicStatus) => mutateClinic({ action: "setClinicStatus", status }),
    [mutateClinic]
  );

  const setLiveQueueOverride = useCallback(
    (input: { waitingCount: number; estimatedWaitMinutes?: number | null }) =>
      mutateClinic({ action: "setLiveQueueOverride", ...input }),
    [mutateClinic]
  );

  const addVisit = useCallback(
    (input: {
      patientId?: string;
      patientName: string;
      patientPhone: string;
      patientAge?: number | null;
      visitDate?: string;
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
    (date?: string) =>
      mutateClinic({ action: "clearFinishedFromQueue", ...(date ? { date } : {}) }),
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

  const updateStaffCredentials = useCallback(
    (input: {
      targetRole: StaffRole;
      newUsername?: string;
      newPassword?: string;
      newPin?: string;
    }) => mutateClinic({ action: "updateStaffCredentials", ...input }),
    [mutateClinic]
  );

  const submitAppointmentRequest = useCallback(
    async (input: {
      patientName: string;
      phone: string;
      preferredDate: string;
      preferredTime: string;
      notes?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch("/api/appointment-requests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !json.ok) {
          return {
            ok: false,
            error: json.error ?? "تعذر إرسال طلب الموعد.",
          };
        }
        return { ok: true };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم، حاول مجدداً." };
      }
    },
    []
  );

  const updateAppointmentRequest = useCallback(
    async (
      id: string,
      action: "confirm" | "cancel" | "restore" | "convert_to_queue"
    ): Promise<{ ok: boolean; error?: string; result?: unknown }> => {
      try {
        const res = await fetch("/api/appointment-requests", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          result?: unknown;
          requests?: AppointmentRequestRecord[];
        };
        if (!res.ok || !json.ok) {
          return { ok: false, error: json.error ?? "تعذر تحديث الطلب." };
        }
        if (action === "convert_to_queue") {
          await refreshDashboard();
        } else if (json.requests) {
          setDashboard((prev) =>
            prev ? { ...prev, appointmentRequests: json.requests! } : prev
          );
        }
        return { ok: true, result: json.result };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم." };
      }
    },
    [refreshDashboard]
  );

  const deleteAppointmentRequest = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch(
          `/api/appointment-requests?id=${encodeURIComponent(id)}`,
          { method: "DELETE" }
        );
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          requests?: AppointmentRequestRecord[];
        };
        if (!res.ok || !json.ok) {
          return { ok: false, error: json.error ?? "تعذر حذف الطلب." };
        }
        if (json.requests) {
          setDashboard((prev) =>
            prev ? { ...prev, appointmentRequests: json.requests! } : prev
          );
        }
        return { ok: true };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم." };
      }
    },
    []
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
        selectedQueueDate,
        selectQueueDate,
        signInStaff,
        signOutStaff,
        mutateClinic,
        setClinicStatus,
        setLiveQueueOverride,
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
        updateStaffCredentials,
        addExpense,
        deleteExpense,
        addComparisonMonth,
        removeComparisonMonth,
        resetFinanceData,
        isRequestModalOpen,
        openRequestModal,
        closeRequestModal,
        externalSubmittedRequestInfo,
        openRequestModalWithConfirmation,
        clearRequestModalConfirmation,
        submitAppointmentRequest,
        updateAppointmentRequest,
        deleteAppointmentRequest,
      }}
    >
      {children}
      <AppointmentRequestModal />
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
