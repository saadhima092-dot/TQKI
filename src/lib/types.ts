export type StaffRole = "doctor" | "secretary";

export type ClinicStatus = "open" | "break" | "closed";

export type QueueStatus =
  | "في الانتظار"
  | "داخل الفحص"
  | "بانتظار الدفع"
  | "تم الفحص"
  | "غائب"
  | "ملغى"
  | "دين مسجل";

export type ServiceCategory = "visit" | "acte";

export type ExpenseType = "fixed" | "variable";

export interface StaffSession {
  uid: string;
  username: string;
  displayName: string;
  role: StaffRole;
}

export interface StaffAccountMeta {
  id: string;
  username: string;
  displayName: string;
  role: StaffRole;
}

export interface ServiceItem {
  id: string;
  code: string;
  nameAr: string;
  nameFr: string;
  category: ServiceCategory;
  price: number;
  isActive: boolean;
  sortOrder: number;
}

export interface PatientSummary {
  id: string;
  fullName: string;
  phone: string;
  age: number | null;
  notes: string;
  lastVisitDate: string | null;
  daysSinceLastVisit: number | null;
  isWithinControlWindow: boolean;
  totalDebt: number;
  visitsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface VisitServiceLine {
  id: string;
  visitId: string;
  serviceId: string;
  serviceName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface PaymentRecord {
  id: string;
  visitId: string;
  patientId: string;
  patientName?: string;
  amount: number;
  paymentDate: string;
  paymentType: "visit_payment" | "debt_repayment";
  note: string;
  recordedBy: string;
  createdAt: string;
}

export interface VisitRecord {
  id: string;
  queueNumber: number;
  sortOrder: number;
  patientId: string;
  patientName: string;
  patientPhone: string;
  patientAge: number | null;
  visitDate: string;
  visitTypeCode: string;
  visitTypeName: string;
  status: QueueStatus;
  isUrgent: boolean;
  isControl: boolean;
  complaint: string;
  basePrice: number;
  actesTotal: number;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  services: VisitServiceLine[];
  patientPriorDebt: number;
  patientWithinControlWindow: boolean;
  patientLastVisitDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DebtItem {
  visitId: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  visitDate: string;
  visitTypeName: string;
  complaint: string;
  isManualDebt: boolean;
  isSettled: boolean;
  recordedBy: string;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  servicesSummary: string;
  payments: PaymentRecord[];
}

export interface PatientDebtGroup {
  patientId: string;
  patientName: string;
  patientPhone: string;
  totalDebt: number;
  unpaidVisits: DebtItem[];
}

export interface DailyClosingSummary {
  date: string;
  isClosed: boolean;
  closingRecord: DailyClosingRecord | null;
  completedVisitsCount: number;
  waitingVisitsCount: number;
  totalBilledToday: number;
  newDebtsToday: number;
  oldDebtRepaymentsToday: number;
  expectedCash: number;
  todayPayments: PaymentRecord[];
}

export interface DailyClosingRecord {
  id: string;
  closingDate: string;
  completedVisitsCount: number;
  totalBilledToday: number;
  newDebtsToday: number;
  oldDebtRepaymentsToday: number;
  expectedCash: number;
  actualCash: number;
  variance: number;
  note: string;
  closedBy: string;
  closedAt: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  expenseType: ExpenseType;
  category: string;
  amount: number;
  expenseDate: string;
  monthKey: string;
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface MonthlyChartPoint {
  monthKey: string;
  monthLabel: string;
  incomeCash: number;
  expensesTotal: number;
  netProfit: number;
  visitsCount: number;
}

export interface MonthlyFinanceReport {
  monthKey: string; // YYYY-MM
  totalCashCollected: number;
  visitCashCollected: number;
  debtRepaymentsCollected: number;
  outstandingDebtsTotal: number;
  totalExpenses: number;
  fixedExpensesTotal: number;
  variableExpensesTotal: number;
  netProfit: number;
  expenses: ExpenseRecord[];
  monthlySeries: MonthlyChartPoint[];
}

export interface ClinicSettings {
  clinicStatus: ClinicStatus;
  doctorName: string;
  clinicName: string;
  subspecialty: string;
  licenseNumber: string;
  phone: string;
  landline: string;
  whatsappNumber: string;
  address: string;
  workingHoursWeekdays: string;
  workingHoursFriday: string;
  googleMapsUrl: string;
  googleMapsEmbedUrl: string;
  currency: string;
  controlWindowDays: number;
  avgMinutesPerVisit: number;
  enableProfitTracking: boolean;
}

export type AppointmentRequestStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "converted_to_queue";

export interface AppointmentRequestRecord {
  id: string;
  patientName: string;
  phone: string;
  preferredDate: string;
  preferredTime: string;
  notes: string;
  status: AppointmentRequestStatus;
  createdAt: string;
}

export interface PublicAppointmentStatusItem {
  id: string;
  patientNameMasked: string;
  preferredDate: string;
  preferredTime: string;
  status: AppointmentRequestStatus;
  createdAt: string;
}

export interface QueueDayChip {
  date: string;
  count: number;
  waitingCount: number;
}

export interface QueueDaysSummary {
  todayCount: number;
  upcomingDays: QueueDayChip[];
}

export interface LiveQueueMetrics {
  clinicStatus: ClinicStatus;
  todayTotalRegistered: number;
  currentExamQueueNumber: number | null;
  currentExamVisitId: string | null;
  waitingCount: number;
  completedCount: number;
  estimatedWaitMinutes: number;
  lastUpdatedAt: string | null;
  isManualOverride?: boolean;
  manualEstimatedWaitMinutes?: number | null;
}

export interface PublicClinicPayload {
  clinicSettings: ClinicSettings;
  queueMetrics: LiveQueueMetrics;
  serverDate: string;
}

export interface QueueLookupItem {
  queueNumber: number;
  patientNameMasked: string;
  status: QueueStatus;
  visitTypeName: string;
  isUrgent: boolean;
  isControl: boolean;
  patientsAhead: number;
  estimatedWaitMinutes: number;
}
