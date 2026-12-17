export type VisitType =
  | "كشف جديد"
  | "مراقبة بعد الجبس/العملية"
  | "قراءة أشعة"
  | "استشارة"
  | "حالة كسر طارئة";

export type QueueStatus =
  | "في الانتظار"
  | "داخل الفحص"
  | "تم الفحص"
  | "غائب"
  | "ملغى";

export type StaffRole = "doctor" | "secretary";

export type ExpenseCategory =
  | "رواتب"
  | "إيجار"
  | "مستلزمات الجبس والضمادات"
  | "صيانة الأجهزة";

export type IncomeCategory = "كشفية" | "تجبير" | "حقن" | "عملية";

export type AnatomicalSite =
  | "الكتف والترقوة"
  | "الساعد والرسغ"
  | "العمود الفقري القطني"
  | "الفقرات العنقية"
  | "مفصل الورك والحوض"
  | "مفصل الركبة والأربطة"
  | "الكاحل والقدم";

export interface UploadedRadiograph {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  stage: "قبل العلاج" | "بعد العلاج" | "مرفق الحجز";
  uploadedAt: string;
}

export interface Appointment {
  id: string;
  serialNumber: string;
  queueNumber: number;
  patientId: string;
  patientName: string;
  patientPhone: string;
  visitType: VisitType;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "10:00 ص"
  status: QueueStatus;
  fee: number;
  paid: boolean;
  isEmergency?: boolean;
  complaint: string;
  injurySite: AnatomicalSite;
  reminder24h: boolean;
  reminder2h: boolean;
  attachments: UploadedRadiograph[];
  createdAt: string;
}

export interface PatientEHR {
  id: string;
  fullName: string;
  phone: string;
  age: number;
  bloodType: string;
  chronicDiseases: string[];
  drugAllergies: string[];
  injurySite: AnatomicalSite;
  clinicalNotes: string;
  rehabInstructions: string[];
  xrayBeforeUrl: string;
  xrayBeforeDate: string;
  xrayAfterUrl: string;
  xrayAfterDate: string;
  updatedAt: string;
}

export interface PrescriptionItem {
  id: string;
  medicationName: string;
  category:
    | "مسكنات"
    | "مضادات التهاب"
    | "مرخيات عضلات"
    | "مكملات المفاصل وفيتامينات";
  dosage: string;
  duration: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  diagnosis: string;
  items: PrescriptionItem[];
  notes: string;
  issuedAt: string;
  doctorName: string;
}

export interface ClinicExpense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
}

export interface ClinicIncome {
  id: string;
  title: string;
  category: IncomeCategory;
  amount: number;
  date: string; // YYYY-MM-DD
}

export interface MonthlyHistoricalMetric {
  monthKey: string;
  monthLabel: string;
  revenue: number;
  expenses: number;
  netProfit: number;
  patientsCount: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  maxCapacity: number;
  lastRestocked: string;
}

export interface StaffSession {
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
}

export interface ClinicSettings {
  doctorName: string;
  clinicName: string;
  subspecialty: string;
  licenseNumber: string;
  emergencyPhone: string;
  whatsappNumber: string;
  address: string;
  workingHoursWeekdays: string;
  workingHoursFriday: string;
  currency: string;
  visitPrices: {
    newVisit: number;
    followUp: number;
    xrayRead: number;
    consultation: number;
    emergency: number;
  };
}

export interface QueueOverrides {
  todayTotalOffset: number;
  completedOffset: number;
  currentExamOverride: number | null;
  estimatedWaitOverride: number | null;
}

export interface FinancialOverrides {
  todayIncomeBase: number;
  monthlyIncomeBase: number;
  expensesAdjustment: number;
  netProfitAdjustment: number;
}
