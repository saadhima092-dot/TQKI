import { ClinicSettings, ServiceItem } from "./types";

export const SSR_STATIC_DATE = "2026-01-01";

export const DEFAULT_CLINIC_SETTINGS: ClinicSettings = {
  clinicStatus: "open",
  doctorName: "د. عمار فلاح",
  clinicName: "عيادة د. عمار فلاح لطب وجراحة العظام",
  subspecialty: "طب وجراحة العظام والجراحة بالمنظار",
  licenseNumber: "سطيف — حي لمرارسة",
  phone: "0773 74 04 88",
  landline: "039 42 65 75",
  whatsappNumber: "213773740488",
  address: "حي لمرارسة، الطريق الرئيسي، قرب فندق زيدان — سطيف",
  workingHoursWeekdays: "السبت – الخميس: 09:00 صباحاً – 06:00 مساءً",
  workingHoursFriday: "الجمعة: عطلة رسمية (مغلق)",
  googleMapsUrl: "https://maps.app.goo.gl/aznysgqTThGUU8Hn6",
  googleMapsEmbedUrl:
    "https://www.openstreetmap.org/export/embed.html?bbox=5.4085%2C36.1977%2C5.4175%2C36.2033&layer=mapnik&marker=36.20051%2C5.41301",
  currency: "دج",
  controlWindowDays: 15,
  avgMinutesPerVisit: 15,
  enableProfitTracking: true,
};

export const FIXED_EXPENSE_CATEGORIES = [
  "الكراء",
  "راتب السكرتيرة",
  "الكهرباء والماء والإنترنت",
  "الضمان الاجتماعي (CASNOS)",
] as const;

export const VARIABLE_EXPENSE_CATEGORIES = [
  "شراء جبس وحقن وضمادات",
  "صيانة",
  "مستلزمات العيادة",
] as const;

export const INITIAL_SERVICES: ServiceItem[] = [
  {
    id: "srv-consultation",
    code: "consultation",
    nameAr: "فحص عادي",
    nameFr: "Consultation",
    category: "visit",
    price: 2000,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "srv-controle",
    code: "controle",
    nameAr: "مراقبة",
    nameFr: "Contrôle",
    category: "visit",
    price: 0,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: "srv-urgence",
    code: "urgence",
    nameAr: "حالة مستعجلة",
    nameFr: "Urgence",
    category: "visit",
    price: 2500,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: "srv-cast-fiber",
    code: "cast_fiber",
    nameAr: "جبس فايبرجلاس",
    nameFr: "Plâtre résine",
    category: "acte",
    price: 3500,
    isActive: true,
    sortOrder: 10,
  },
  {
    id: "srv-cast-remove",
    code: "cast_remove",
    nameAr: "نزع الجبس",
    nameFr: "Ablation plâtre",
    category: "acte",
    price: 1000,
    isActive: true,
    sortOrder: 11,
  },
  {
    id: "srv-xray-read",
    code: "xray_read",
    nameAr: "قراءة أشعة",
    nameFr: "Lecture radio",
    category: "acte",
    price: 1000,
    isActive: true,
    sortOrder: 12,
  },
  {
    id: "srv-prp",
    code: "prp",
    nameAr: "حقن PRP",
    nameFr: "Injection PRP",
    category: "acte",
    price: 8000,
    isActive: true,
    sortOrder: 13,
  },
  {
    id: "srv-dressing",
    code: "dressing",
    nameAr: "ضماد طبي",
    nameFr: "Pansement médical",
    category: "acte",
    price: 500,
    isActive: true,
    sortOrder: 14,
  },
];

export const SPECIALTIES = [
  {
    id: "arthroscopy",
    title: "الجراحة بالمنظار للركبة، الكتف والكاحل",
    titleFr: "Chirurgie arthroscopique du genou, épaule et cheville",
    icon: "arthroscopy" as const,
    details:
      "تدخلات دقيقة طفيفة التوغل باستخدام المنظار لعلاج تمزقات الغضروف الهلالي والأربطة المتصالبة ومشاكل الكتف والكاحل بتعافٍ أسرع.",
  },
  {
    id: "prosthetics",
    title: "جراحة استبدال المفاصل للحوض، الركبة والكتف",
    titleFr: "Chirurgie prothétique de la hanche, genou et épaule (PTH, PTG, PTE)",
    icon: "prosthesis" as const,
    details:
      "تقييم وجراحة تركيب المفاصل الاصطناعية الحديثة للحوض والركبة والكتف لاستعادة الحركة الطبيعية وتخفيف الألم المزمن.",
  },
  {
    id: "trauma",
    title: "استعجالات جراحة العظام وعلاج الكسور بأحدث التقنيات",
    titleFr: "Urgences orthopédiques et traumatologie",
    icon: "fracture" as const,
    details:
      "تكفل سريع وفعّال بكسور الأطراف والخلع المفصلي وإصابات الحوادث باستخدام أحدث تقنيات التثبيت والتجبير بالفايبرجلاس.",
  },
  {
    id: "spine-hand",
    title: "طب وجراحة العمود الفقري / جراحة اليد والأعصاب بالمجهر",
    titleFr: "Traitement des affections de la colonne vertébrale / Chirurgie de la main et microchirurgie",
    icon: "spine" as const,
    details:
      "تشخيص وعلاج الانزلاق الغضروفي وآلام العمود الفقري، إضافة إلى جراحة اليد والأوتار والأعصاب الطرفية بدقة مجهرية.",
  },
  {
    id: "rheumatology",
    title: "علاج الروماتيزم وأمراض المفاصل",
    titleFr: "Traitement des affections articulaires et rhumatismales",
    icon: "rheumatology" as const,
    details:
      "متابعة شاملة لأمراض المفاصل المزمنة والتهابات الروماتيزم وخشونة الركبة والورك لرفع جودة الحياة اليومية.",
  },
  {
    id: "prp",
    title: "العلاج بالبلازما الغنية بالصفائح الدموية (PRP)",
    titleFr: "Traitement par le plasma riche en plaquettes (PRP)",
    icon: "injection" as const,
    details:
      "حقن علاجية معقمة داخل العيادة لتحفيز ترميم الأوتار والغضاريف وتقليل الالتهاب في حالات الخشونة والإصابات المزمنة.",
  },
  {
    id: "sports",
    title: "علاج الإصابات الرياضية",
    titleFr: "Traitement des affections sportives",
    icon: "sports" as const,
    details:
      "رعاية متخصصة لإصابات الملاعب والأربطة والعضلات والأوتار للرياضيين مع برامج تأهيل ومتابعة دقيقة للعودة الآمنة للنشاط.",
  },
  {
    id: "diabetic-foot",
    title: "علاج القدم السكري",
    titleFr: "Soin du pied diabétique",
    icon: "diabetic-foot" as const,
    details:
      "متابعة طبية دقيقة وممنهجة لجروح والتهابات القدم السكري وتشوهات القدم للوقاية من المضاعفات والحفاظ على سلامة الحركة.",
  },
];

export const ARABIC_MONTH_NAMES: Record<string, string> = {
  "01": "جانفي",
  "02": "فيفري",
  "03": "مارس",
  "04": "أفريل",
  "05": "ماي",
  "06": "جوان",
  "07": "جويلية",
  "08": "أوت",
  "09": "سبتمبر",
  "10": "أكتوبر",
  "11": "نوفمبر",
  "12": "ديسمبر",
};

export function formatMoneyDZD(amount: number, currency = "دج"): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = Math.abs(safe)
    .toLocaleString("en-US")
    .replace(/,/g, "\u00A0");
  const signed = safe < 0 ? `\u2212${absFormatted}` : absFormatted;
  return `\u2066${signed}\u2069 ${currency}`;
}

export function formatMonthLabelDZ(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  const name = ARABIC_MONTH_NAMES[m] ?? m;
  return `${name} ${y}`;
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[^\d+]/g, "").replace(/^\+213/, "0").replace(/^00213/, "0");
}

export function maskPatientName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || "مريض";
  return `${parts[0]} ${parts[1].charAt(0)}.`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatEstimatedWaitAR(
  minutes: number,
  waitingCount: number
): string {
  if (waitingCount <= 0 || minutes <= 0) {
    return "بدون انتظار";
  }
  return `${Math.round(minutes)} دقيقة`;
}

export const PREFERRED_TIME_SLOTS: Array<{ value: string; label: string }> = [
  { value: "09:00", label: "09:00 صباحاً" },
  { value: "09:30", label: "09:30 صباحاً" },
  { value: "10:00", label: "10:00 صباحاً" },
  { value: "10:30", label: "10:30 صباحاً" },
  { value: "11:00", label: "11:00 صباحاً" },
  { value: "11:30", label: "11:30 صباحاً" },
  { value: "12:00", label: "12:00 ظهراً" },
  { value: "14:00", label: "14:00" },
  { value: "14:30", label: "14:30" },
  { value: "15:00", label: "15:00" },
  { value: "15:30", label: "15:30" },
  { value: "16:00", label: "16:00" },
  { value: "16:30", label: "16:30" },
  { value: "17:00", label: "17:00" },
  { value: "17:30", label: "17:30" },
];

export const PREFERRED_TIME_SLOT_VALUES = new Set(
  PREFERRED_TIME_SLOTS.map((s) => s.value)
);

export function formatPreferredTimeLabel(value: string): string {
  const match = PREFERRED_TIME_SLOTS.find((s) => s.value === value);
  return match ? match.label : value;
}

export function timeSlotToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return h * 60 + m;
}

export function getNowAlgiersDateAndMinutes(now: Date = new Date()): {
  dateISO: string;
  minutes: number;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const rawHour = Number(get("hour"));
  const hour = Number.isFinite(rawHour) ? rawHour % 24 : 0;
  const rawMin = Number(get("minute"));
  const minute = Number.isFinite(rawMin) ? rawMin : 0;

  return {
    dateISO: `${year}-${month}-${day}`,
    minutes: hour * 60 + minute,
  };
}

export function getAvailablePreferredTimeSlots(
  preferredDate: string,
  now: Date = new Date()
): {
  slots: Array<{ value: string; label: string }>;
  todayISO: string;
  isToday: boolean;
  isPastDay: boolean;
  dayEnded: boolean;
} {
  const { dateISO: todayISO, minutes: nowMinutes } =
    getNowAlgiersDateAndMinutes(now);

  if (!preferredDate || !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    return {
      slots: PREFERRED_TIME_SLOTS,
      todayISO,
      isToday: false,
      isPastDay: false,
      dayEnded: false,
    };
  }

  if (preferredDate < todayISO) {
    return {
      slots: [],
      todayISO,
      isToday: false,
      isPastDay: true,
      dayEnded: false,
    };
  }

  if (preferredDate === todayISO) {
    const remaining = PREFERRED_TIME_SLOTS.filter(
      (slot) => timeSlotToMinutes(slot.value) > nowMinutes
    );
    return {
      slots: remaining,
      todayISO,
      isToday: true,
      isPastDay: false,
      dayEnded: remaining.length === 0,
    };
  }

  return {
    slots: PREFERRED_TIME_SLOTS,
    todayISO,
    isToday: false,
    isPastDay: false,
    dayEnded: false,
  };
}

export function formatLastUpdatedTimeDZ(
  iso: string | null | undefined
): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Algiers",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  } catch {
    return "";
  }
}

export function getEffectiveClinicStatus(
  manualStatus: ClinicSettings["clinicStatus"],
  now: Date = new Date()
): ClinicSettings["clinicStatus"] {
  const { dateISO, minutes } = getNowAlgiersDateAndMinutes(now);
  const [y, m, d] = dateISO.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  // Friday (5), before 09:00, or at/after 18:00 Algeria time => automatically closed
  if (dayOfWeek === 5 || minutes < 9 * 60 || minutes >= 18 * 60) {
    return "closed";
  }
  return manualStatus;
}

export function getClinicStatusMeta(status: ClinicSettings["clinicStatus"]) {
  switch (status) {
    case "open":
      return {
        label: "مفتوحة الآن",
        shortLabel: "مفتوحة الآن",
        badgeClass: "bg-[#CCFBF1] text-[#0F766E] border-[#0D9488]/30",
        dotClass: "bg-[#0D9488] animate-pulse",
      };
    case "break":
      return {
        label: "الطبيب في راحة",
        shortLabel: "في راحة",
        badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
        dotClass: "bg-amber-500 animate-pulse",
      };
    case "closed":
    default:
      return {
        label: "مغلقة الآن",
        shortLabel: "مغلقة الآن",
        badgeClass: "bg-rose-100 text-rose-800 border-rose-300",
        dotClass: "bg-rose-600",
      };
  }
}
