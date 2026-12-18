"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AnatomicalSite,
  Appointment,
  ClinicExpense,
  ClinicIncome,
  ClinicSettings,
  ExpenseCategory,
  FinancialOverrides,
  IncomeCategory,
  InventoryItem,
  MonthlyHistoricalMetric,
  PatientEHR,
  Prescription,
  PrescriptionItem,
  QueueOverrides,
  QueueStatus,
  StaffRole,
  StaffSession,
  UploadedRadiograph,
  VisitType,
} from "./types";
import {
  ALL_DAILY_TIME_SLOTS,
  BASE_PRIOR_DAYS_MONTHLY_PATIENTS,
  DEFAULT_CLINIC_SETTINGS,
  DEFAULT_FINANCIAL_OVERRIDES,
  DEFAULT_QUEUE_OVERRIDES,
  getInitialAppointments,
  getInitialExpenses,
  getInitialIncomes,
  getInitialInventory,
  getInitialPatients,
  getInitialPrescriptions,
  getTodayISO,
  HISTORICAL_MONTHS,
  SSR_STATIC_DATE,
} from "./seed-data";

const CHANNEL_NAME = "orthopedic_clinic_sqlite_realtime_sync";

interface ClinicSnapshotState {
  appointments: Appointment[];
  patients: PatientEHR[];
  prescriptions: Prescription[];
  expenses: ClinicExpense[];
  incomes: ClinicIncome[];
  historicalMonths: MonthlyHistoricalMetric[];
  inventory: InventoryItem[];
  clinicSettings: ClinicSettings;
  queueOverrides: QueueOverrides;
  financialOverrides: FinancialOverrides;
  nextQueueCounter: number;
  nextSerialCounter: number;
}

export interface BookAppointmentInput {
  patientName: string;
  patientPhone: string;
  visitType: VisitType;
  date: string;
  time: string;
  complaint: string;
  injurySite: AnatomicalSite;
  attachments: UploadedRadiograph[];
  isEmergency?: boolean;
  paid?: boolean;
}

export interface LiveQueueMetrics {
  todayTotalRegistered: number;
  currentExamQueueNumber: number | null;
  currentExamPatientName: string | null;
  waitingCount: number;
  completedCount: number;
  estimatedWaitMinutes: number;
}

export interface FinancialMetrics {
  todayIncome: number;
  monthlyIncome: number;
  totalMonthlyExpenses: number;
  netMonthlyProfit: number;
  profitMarginPct: number;
  monthlyComparisonSeries: MonthlyHistoricalMetric[];
}

interface ClinicContextValue {
  hydrated: boolean;
  backendMode: "sqlite" | "firebase" | "local";
  appointments: Appointment[];
  patients: PatientEHR[];
  prescriptions: Prescription[];
  expenses: ClinicExpense[];
  incomes: ClinicIncome[];
  historicalMonths: MonthlyHistoricalMetric[];
  inventory: InventoryItem[];
  clinicSettings: ClinicSettings;
  queueOverrides: QueueOverrides;
  financialOverrides: FinancialOverrides;
  staffSession: StaffSession | null;
  queueMetrics: LiveQueueMetrics;
  financialMetrics: FinancialMetrics;
  getAvailableSlots: (date: string, excludeAppointmentId?: string) => string[];
  bookAppointment: (input: BookAppointmentInput) => Promise<Appointment>;
  updateAppointmentStatus: (
    appointmentId: string,
    status: QueueStatus
  ) => Promise<void>;
  toggleAppointmentPaid: (appointmentId: string) => Promise<void>;
  rescheduleAppointment: (
    appointmentId: string,
    newDate: string,
    newTime: string
  ) => Promise<void>;
  cancelAppointment: (appointmentId: string) => Promise<void>;
  updateAppointmentReminders: (
    appointmentId: string,
    reminder24h: boolean,
    reminder2h: boolean
  ) => Promise<void>;
  updatePatientEHR: (patient: PatientEHR) => Promise<void>;
  addExpense: (input: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
  }) => Promise<void>;
  updateExpense: (expense: ClinicExpense) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  addIncome: (input: {
    title: string;
    category: IncomeCategory;
    amount: number;
    date: string;
  }) => Promise<void>;
  updateIncome: (income: ClinicIncome) => Promise<void>;
  deleteIncome: (incomeId: string) => Promise<void>;
  updateHistoricalMonth: (metric: MonthlyHistoricalMetric) => Promise<void>;
  setFinancialKPIOverride: (
    field: "todayIncome" | "monthlyIncome" | "totalMonthlyExpenses" | "netMonthlyProfit",
    targetValue: number
  ) => Promise<void>;
  setQueueManualMetrics: (input: {
    todayTotalRegistered?: number;
    completedCount?: number;
    currentExamQueueNumber?: number | null;
    estimatedWaitMinutes?: number | null;
  }) => Promise<void>;
  resetDailyQueueCounters: () => Promise<void>;
  updateClinicSettings: (settings: ClinicSettings) => Promise<void>;
  createPrescription: (input: {
    patientId: string;
    patientName: string;
    patientPhone: string;
    diagnosis: string;
    notes: string;
    items: Omit<PrescriptionItem, "id">[];
  }) => Promise<Prescription>;
  adjustInventory: (itemId: string, delta: number) => Promise<void>;
  addInventoryItem: (input: {
    name: string;
    unit: string;
    quantity: number;
    minThreshold: number;
    maxCapacity: number;
  }) => Promise<void>;
  signInStaff: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  switchDemoRole: (role: StaffRole) => void;
  signOutStaff: () => Promise<void>;
}

function buildFallbackInitialState(): ClinicSnapshotState {
  return {
    appointments: getInitialAppointments(SSR_STATIC_DATE),
    patients: getInitialPatients(),
    prescriptions: getInitialPrescriptions(),
    expenses: getInitialExpenses(SSR_STATIC_DATE),
    incomes: getInitialIncomes(SSR_STATIC_DATE),
    historicalMonths: HISTORICAL_MONTHS,
    inventory: getInitialInventory(),
    clinicSettings: DEFAULT_CLINIC_SETTINGS,
    queueOverrides: DEFAULT_QUEUE_OVERRIDES,
    financialOverrides: DEFAULT_FINANCIAL_OVERRIDES,
    nextQueueCounter: 17,
    nextSerialCounter: 817,
  };
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<ClinicSnapshotState>(
    buildFallbackInitialState
  );
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);

  const normalizeSnapshot = useCallback(
    (snap: Partial<ClinicSnapshotState>): ClinicSnapshotState => ({
      appointments: snap.appointments ?? getInitialAppointments(),
      patients: snap.patients ?? getInitialPatients(),
      prescriptions: snap.prescriptions ?? getInitialPrescriptions(),
      expenses: snap.expenses ?? getInitialExpenses(),
      incomes: snap.incomes ?? getInitialIncomes(),
      historicalMonths: snap.historicalMonths?.length
        ? snap.historicalMonths
        : HISTORICAL_MONTHS,
      inventory: snap.inventory ?? getInitialInventory(),
      clinicSettings: {
        ...DEFAULT_CLINIC_SETTINGS,
        ...(snap.clinicSettings ?? {}),
        visitPrices: {
          ...DEFAULT_CLINIC_SETTINGS.visitPrices,
          ...(snap.clinicSettings?.visitPrices ?? {}),
        },
      },
      queueOverrides: {
        ...DEFAULT_QUEUE_OVERRIDES,
        ...(snap.queueOverrides ?? {}),
      },
      financialOverrides: {
        ...DEFAULT_FINANCIAL_OVERRIDES,
        ...(snap.financialOverrides ?? {}),
      },
      nextQueueCounter: snap.nextQueueCounter ?? 17,
      nextSerialCounter: snap.nextSerialCounter ?? 817,
    }),
    []
  );

  const applySnapshot = useCallback(
    (snapshot: Partial<ClinicSnapshotState>, broadcast = false) => {
      const normalized = normalizeSnapshot(snapshot);
      setState(normalized);
      if (
        broadcast &&
        typeof window !== "undefined" &&
        typeof BroadcastChannel !== "undefined"
      ) {
        const bc = new BroadcastChannel(CHANNEL_NAME);
        bc.postMessage({ type: "SQLITE_SNAPSHOT", snapshot: normalized });
        bc.close();
      }
    },
    [normalizeSnapshot]
  );

  const refreshFromDatabase = useCallback(async () => {
    try {
      const res = await fetch("/api/clinic", { cache: "no-store" });
      if (res.ok) {
        const snap = (await res.json()) as Partial<ClinicSnapshotState>;
        setState(normalizeSnapshot(snap));
      }
    } catch {
      // ignore network hiccup
    }
  }, [normalizeSnapshot]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [clinicRes, authRes] = await Promise.all([
          fetch("/api/clinic", { cache: "no-store" }),
          fetch("/api/auth", { cache: "no-store" }),
        ]);

        if (active && clinicRes.ok) {
          const snap = (await clinicRes.json()) as Partial<ClinicSnapshotState>;
          setState(normalizeSnapshot(snap));
        }

        if (active && authRes.ok) {
          const authJson = (await authRes.json()) as {
            staffSession: StaffSession | null;
          };
          setStaffSession(authJson.staffSession);
        }
      } finally {
        if (active) setHydrated(true);
      }
    }

    void bootstrap();

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (ev.data?.type === "SQLITE_SNAPSHOT" && ev.data.snapshot) {
          setState(normalizeSnapshot(ev.data.snapshot));
        }
      };
    }

    const intervalId = window.setInterval(() => {
      void refreshFromDatabase();
    }, 4000);

    const onFocus = () => {
      void refreshFromDatabase();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      bc?.close();
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
    };
  }, [normalizeSnapshot, refreshFromDatabase]);

  const mutateDatabase = useCallback(
    async <T = unknown,>(body: Record<string, unknown>): Promise<T> => {
      const res = await fetch("/api/clinic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        result?: T;
        snapshot?: Partial<ClinicSnapshotState>;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "فشل تحديث قاعدة البيانات.");
      }
      if (json.snapshot) {
        applySnapshot(json.snapshot, true);
      }
      return json.result as T;
    },
    [applySnapshot]
  );

  const getAvailableSlots = useCallback(
    (date: string, excludeAppointmentId?: string) => {
      const bookedTimes = new Set(
        state.appointments
          .filter(
            (a) =>
              a.date === date &&
              a.status !== "ملغى" &&
              a.id !== excludeAppointmentId
          )
          .map((a) => a.time)
      );
      return ALL_DAILY_TIME_SLOTS.filter((slot) => !bookedTimes.has(slot));
    },
    [state.appointments]
  );

  const bookAppointment = useCallback(
    async (input: BookAppointmentInput): Promise<Appointment> => {
      return mutateDatabase<Appointment>({
        action: "bookAppointment",
        payload: input,
      });
    },
    [mutateDatabase]
  );

  const updateAppointmentStatus = useCallback(
    async (appointmentId: string, status: QueueStatus) => {
      await mutateDatabase({
        action: "updateAppointmentStatus",
        appointmentId,
        status,
      });
    },
    [mutateDatabase]
  );

  const toggleAppointmentPaid = useCallback(
    async (appointmentId: string) => {
      await mutateDatabase({
        action: "toggleAppointmentPaid",
        appointmentId,
      });
    },
    [mutateDatabase]
  );

  const rescheduleAppointment = useCallback(
    async (appointmentId: string, newDate: string, newTime: string) => {
      await mutateDatabase({
        action: "rescheduleAppointment",
        appointmentId,
        newDate,
        newTime,
      });
    },
    [mutateDatabase]
  );

  const cancelAppointment = useCallback(
    async (appointmentId: string) => {
      await mutateDatabase({
        action: "cancelAppointment",
        appointmentId,
      });
    },
    [mutateDatabase]
  );

  const updateAppointmentReminders = useCallback(
    async (
      appointmentId: string,
      reminder24h: boolean,
      reminder2h: boolean
    ) => {
      await mutateDatabase({
        action: "updateAppointmentReminders",
        appointmentId,
        reminder24h,
        reminder2h,
      });
    },
    [mutateDatabase]
  );

  const updatePatientEHR = useCallback(
    async (patient: PatientEHR) => {
      await mutateDatabase({
        action: "updatePatientEHR",
        patient,
      });
    },
    [mutateDatabase]
  );

  const addExpense = useCallback(
    async (input: {
      title: string;
      category: ExpenseCategory;
      amount: number;
      date: string;
    }) => {
      await mutateDatabase({
        action: "addExpense",
        payload: input,
      });
    },
    [mutateDatabase]
  );

  const updateExpense = useCallback(
    async (expense: ClinicExpense) => {
      await mutateDatabase({
        action: "updateExpense",
        expense,
      });
    },
    [mutateDatabase]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      await mutateDatabase({
        action: "deleteExpense",
        expenseId,
      });
    },
    [mutateDatabase]
  );

  const addIncome = useCallback(
    async (input: {
      title: string;
      category: IncomeCategory;
      amount: number;
      date: string;
    }) => {
      await mutateDatabase({
        action: "addIncome",
        payload: input,
      });
    },
    [mutateDatabase]
  );

  const updateIncome = useCallback(
    async (income: ClinicIncome) => {
      await mutateDatabase({
        action: "updateIncome",
        income,
      });
    },
    [mutateDatabase]
  );

  const deleteIncome = useCallback(
    async (incomeId: string) => {
      await mutateDatabase({
        action: "deleteIncome",
        incomeId,
      });
    },
    [mutateDatabase]
  );

  const updateHistoricalMonth = useCallback(
    async (metric: MonthlyHistoricalMetric) => {
      await mutateDatabase({
        action: "updateHistoricalMonth",
        metric,
      });
    },
    [mutateDatabase]
  );

  const queueMetrics = useMemo<LiveQueueMetrics>(() => {
    const today = hydrated ? getTodayISO() : SSR_STATIC_DATE;
    const todayActive = state.appointments.filter(
      (a) => a.date === today && a.status !== "ملغى"
    );
    const inExam = todayActive.find((a) => a.status === "داخل الفحص");
    const waiting = todayActive.filter((a) => a.status === "في الانتظار");
    const completed = todayActive.filter((a) => a.status === "تم الفحص");
    const qOv = state.queueOverrides;

    const todayTotalRegistered = Math.max(
      0,
      20 + todayActive.length + qOv.todayTotalOffset
    );
    const completedCount = Math.max(
      0,
      12 + completed.length + qOv.completedOffset
    );

    const currentExamQueueNumber =
      qOv.currentExamOverride !== null
        ? qOv.currentExamOverride > 0
          ? qOv.currentExamOverride
          : null
        : inExam
        ? inExam.queueNumber
        : null;

    const estimatedWaitMinutes =
      qOv.estimatedWaitOverride !== null
        ? Math.max(0, qOv.estimatedWaitOverride)
        : waiting.length * 12;

    return {
      todayTotalRegistered,
      currentExamQueueNumber,
      currentExamPatientName:
        qOv.currentExamOverride !== null
          ? null
          : inExam
          ? inExam.patientName
          : null,
      waitingCount: waiting.length,
      completedCount,
      estimatedWaitMinutes,
    };
  }, [hydrated, state.appointments, state.queueOverrides]);

  const rawFinanceTotals = useMemo(() => {
    const today = hydrated ? getTodayISO() : SSR_STATIC_DATE;
    const currentMonthPrefix = today.slice(0, 7);

    const todayAptIncome = state.appointments
      .filter((a) => a.date === today && a.status !== "ملغى" && a.paid)
      .reduce((sum, a) => sum + a.fee, 0);

    const monthAptIncome = state.appointments
      .filter(
        (a) =>
          a.date.startsWith(currentMonthPrefix) &&
          a.status !== "ملغى" &&
          a.paid
      )
      .reduce((sum, a) => sum + a.fee, 0);

    const todayManualIncome = state.incomes
      .filter((inc) => inc.date === today)
      .reduce((sum, inc) => sum + Number(inc.amount || 0), 0);

    const monthManualIncome = state.incomes
      .filter((inc) => inc.date.startsWith(currentMonthPrefix))
      .reduce((sum, inc) => sum + Number(inc.amount || 0), 0);

    const expensesSum = state.expenses.reduce(
      (sum, e) => sum + Number(e.amount || 0),
      0
    );

    return {
      todayAptIncome,
      monthAptIncome,
      todayManualIncome,
      monthManualIncome,
      expensesSum,
      currentMonthPrefix,
    };
  }, [hydrated, state.appointments, state.expenses, state.incomes]);

  const financialMetrics = useMemo<FinancialMetrics>(() => {
    const fOv = state.financialOverrides;
    const todayIncome = Math.max(
      0,
      fOv.todayIncomeBase +
        rawFinanceTotals.todayAptIncome +
        rawFinanceTotals.todayManualIncome
    );
    const monthlyIncome = Math.max(
      0,
      fOv.monthlyIncomeBase +
        rawFinanceTotals.monthAptIncome +
        rawFinanceTotals.monthManualIncome
    );
    const totalMonthlyExpenses = Math.max(
      0,
      rawFinanceTotals.expensesSum + fOv.expensesAdjustment
    );
    const netMonthlyProfit =
      monthlyIncome - totalMonthlyExpenses + fOv.netProfitAdjustment;
    const profitMarginPct =
      monthlyIncome > 0
        ? Math.round((netMonthlyProfit / monthlyIncome) * 100)
        : 0;

    const currentMonthPatients =
      BASE_PRIOR_DAYS_MONTHLY_PATIENTS +
      state.appointments.filter((a) => a.status !== "ملغى").length;

    const monthlyComparisonSeries: MonthlyHistoricalMetric[] = [
      ...state.historicalMonths,
      {
        monthKey: rawFinanceTotals.currentMonthPrefix,
        monthLabel: "الشهر الحالي",
        revenue: monthlyIncome,
        expenses: totalMonthlyExpenses,
        netProfit: netMonthlyProfit,
        patientsCount: currentMonthPatients,
      },
    ];

    return {
      todayIncome,
      monthlyIncome,
      totalMonthlyExpenses,
      netMonthlyProfit,
      profitMarginPct,
      monthlyComparisonSeries,
    };
  }, [
    rawFinanceTotals,
    state.appointments,
    state.financialOverrides,
    state.historicalMonths,
  ]);

  const setFinancialKPIOverride = useCallback(
    async (
      field:
        | "todayIncome"
        | "monthlyIncome"
        | "totalMonthlyExpenses"
        | "netMonthlyProfit",
      targetValue: number
    ) => {
      const val = Math.max(0, Number(targetValue) || 0);
      const next: FinancialOverrides = { ...state.financialOverrides };

      if (field === "todayIncome") {
        next.todayIncomeBase =
          val -
          (rawFinanceTotals.todayAptIncome +
            rawFinanceTotals.todayManualIncome);
      } else if (field === "monthlyIncome") {
        next.monthlyIncomeBase =
          val -
          (rawFinanceTotals.monthAptIncome +
            rawFinanceTotals.monthManualIncome);
      } else if (field === "totalMonthlyExpenses") {
        next.expensesAdjustment = val - rawFinanceTotals.expensesSum;
      } else if (field === "netMonthlyProfit") {
        const currentGrossMinusExp =
          financialMetrics.monthlyIncome -
          financialMetrics.totalMonthlyExpenses;
        next.netProfitAdjustment = val - currentGrossMinusExp;
      }

      await mutateDatabase({
        action: "setFinancialOverrides",
        overrides: next,
      });
    },
    [
      financialMetrics.monthlyIncome,
      financialMetrics.totalMonthlyExpenses,
      mutateDatabase,
      rawFinanceTotals,
      state.financialOverrides,
    ]
  );

  const setQueueManualMetrics = useCallback(
    async (input: {
      todayTotalRegistered?: number;
      completedCount?: number;
      currentExamQueueNumber?: number | null;
      estimatedWaitMinutes?: number | null;
    }) => {
      const today = getTodayISO();
      const todayActive = state.appointments.filter(
        (a) => a.date === today && a.status !== "ملغى"
      );
      const completed = todayActive.filter((a) => a.status === "تم الفحص");
      const next: QueueOverrides = { ...state.queueOverrides };

      if (input.todayTotalRegistered !== undefined) {
        next.todayTotalOffset =
          Math.max(0, input.todayTotalRegistered) - (20 + todayActive.length);
      }
      if (input.completedCount !== undefined) {
        next.completedOffset =
          Math.max(0, input.completedCount) - (12 + completed.length);
      }
      if (input.currentExamQueueNumber !== undefined) {
        next.currentExamOverride = input.currentExamQueueNumber;
      }
      if (input.estimatedWaitMinutes !== undefined) {
        next.estimatedWaitOverride = input.estimatedWaitMinutes;
      }

      await mutateDatabase({
        action: "setQueueOverrides",
        overrides: next,
      });
    },
    [mutateDatabase, state.appointments, state.queueOverrides]
  );

  const resetDailyQueueCounters = useCallback(async () => {
    const today = getTodayISO();
    const todayActive = state.appointments.filter(
      (a) => a.date === today && a.status !== "ملغى"
    );
    const completed = todayActive.filter((a) => a.status === "تم الفحص");
    const next: QueueOverrides = {
      todayTotalOffset: -(20 + todayActive.length),
      completedOffset: -(12 + completed.length),
      currentExamOverride: 0,
      estimatedWaitOverride: 0,
    };
    await mutateDatabase({
      action: "setQueueOverrides",
      overrides: next,
    });
  }, [mutateDatabase, state.appointments]);

  const updateClinicSettings = useCallback(
    async (settings: ClinicSettings) => {
      await mutateDatabase({
        action: "updateClinicSettings",
        settings,
      });
    },
    [mutateDatabase]
  );

  const createPrescription = useCallback(
    async (input: {
      patientId: string;
      patientName: string;
      patientPhone: string;
      diagnosis: string;
      notes: string;
      items: Omit<PrescriptionItem, "id">[];
    }): Promise<Prescription> => {
      return mutateDatabase<Prescription>({
        action: "createPrescription",
        payload: input,
      });
    },
    [mutateDatabase]
  );

  const adjustInventory = useCallback(
    async (itemId: string, delta: number) => {
      await mutateDatabase({
        action: "adjustInventory",
        itemId,
        delta,
      });
    },
    [mutateDatabase]
  );

  const addInventoryItem = useCallback(
    async (input: {
      name: string;
      unit: string;
      quantity: number;
      minThreshold: number;
      maxCapacity: number;
    }) => {
      await mutateDatabase({
        action: "addInventoryItem",
        payload: input,
      });
    },
    [mutateDatabase]
  );

  const signInStaff = useCallback(async (email: string, password: string) => {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = (await res.json()) as {
      ok: boolean;
      error?: string;
      staffSession?: StaffSession;
    };
    if (!res.ok || !json.ok || !json.staffSession) {
      return {
        ok: false,
        error:
          json.error ||
          "بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.",
      };
    }
    setStaffSession(json.staffSession);
    return { ok: true };
  }, []);

  const switchDemoRole = useCallback((role: StaffRole) => {
    void (async () => {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "switchRole", role }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          ok: boolean;
          staffSession?: StaffSession;
        };
        if (json.ok && json.staffSession) {
          setStaffSession(json.staffSession);
        }
      }
    })();
  }, []);

  const signOutStaff = useCallback(async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setStaffSession(null);
  }, []);

  const value = useMemo<ClinicContextValue>(
    () => ({
      hydrated,
      backendMode: "sqlite",
      appointments: state.appointments,
      patients: state.patients,
      prescriptions: state.prescriptions,
      expenses: state.expenses,
      incomes: state.incomes,
      historicalMonths: state.historicalMonths,
      inventory: state.inventory,
      clinicSettings: state.clinicSettings,
      queueOverrides: state.queueOverrides,
      financialOverrides: state.financialOverrides,
      staffSession,
      queueMetrics,
      financialMetrics,
      getAvailableSlots,
      bookAppointment,
      updateAppointmentStatus,
      toggleAppointmentPaid,
      rescheduleAppointment,
      cancelAppointment,
      updateAppointmentReminders,
      updatePatientEHR,
      addExpense,
      updateExpense,
      deleteExpense,
      addIncome,
      updateIncome,
      deleteIncome,
      updateHistoricalMonth,
      setFinancialKPIOverride,
      setQueueManualMetrics,
      resetDailyQueueCounters,
      updateClinicSettings,
      createPrescription,
      adjustInventory,
      addInventoryItem,
      signInStaff,
      switchDemoRole,
      signOutStaff,
    }),
    [
      hydrated,
      state,
      staffSession,
      queueMetrics,
      financialMetrics,
      getAvailableSlots,
      bookAppointment,
      updateAppointmentStatus,
      toggleAppointmentPaid,
      rescheduleAppointment,
      cancelAppointment,
      updateAppointmentReminders,
      updatePatientEHR,
      addExpense,
      updateExpense,
      deleteExpense,
      addIncome,
      updateIncome,
      deleteIncome,
      updateHistoricalMonth,
      setFinancialKPIOverride,
      setQueueManualMetrics,
      resetDailyQueueCounters,
      updateClinicSettings,
      createPrescription,
      adjustInventory,
      addInventoryItem,
      signInStaff,
      switchDemoRole,
      signOutStaff,
    ]
  );

  return (
    <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>
  );
}

export function useClinic() {
  const ctx = useContext(ClinicContext);
  if (!ctx) {
    throw new Error("useClinic must be used within ClinicProvider");
  }
  return ctx;
}
