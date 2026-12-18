import {
  AnatomicalSite,
  Appointment,
  ClinicExpense,
  ClinicIncome,
  ClinicSettings,
  FinancialOverrides,
  InventoryItem,
  MonthlyHistoricalMetric,
  PatientEHR,
  Prescription,
  PrescriptionItem,
  QueueOverrides,
  VisitType,
} from "./types";

export const DEFAULT_CLINIC_SETTINGS: ClinicSettings = {
  doctorName: "د. عمار فلاح",
  clinicName: "عيادة د. عمار فلاح لطب العظام والكسور",
  subspecialty: "استشاري جراحة العظام والمفاصل والكسور وإصابات الملاعب",
  licenseNumber: "ترخيص وزارة الصحة رقم 48291-ع",
  emergencyPhone: "0123-456-789",
  whatsappNumber: "966551234567",
  address: "طريق الملك فهد، البرج الطبي التخصصي، الطابق الرابع — عيادة 402",
  workingHoursWeekdays: "السبت – الخميس: 09:00 صباحاً – 09:00 مساءً",
  workingHoursFriday: "الجمعة: مغلق (خط طوارئ الكسور متاح 24 ساعة)",
  currency: "ر.س",
  visitPrices: {
    newVisit: 250,
    followUp: 150,
    xrayRead: 120,
    consultation: 180,
    emergency: 300,
  },
};

export const DEFAULT_QUEUE_OVERRIDES: QueueOverrides = {
  todayTotalOffset: 0,
  completedOffset: 0,
  currentExamOverride: null,
  estimatedWaitOverride: null,
};

export const DEFAULT_FINANCIAL_OVERRIDES: FinancialOverrides = {
  todayIncomeBase: 4100,
  monthlyIncomeBase: 92500,
  expensesAdjustment: 0,
  netProfitAdjustment: 0,
};

export function getVisitPriceFromSettings(
  visitType: VisitType,
  settings: ClinicSettings
): number {
  switch (visitType) {
    case "كشف جديد":
      return settings.visitPrices.newVisit;
    case "مراقبة بعد الجبس/العملية":
      return settings.visitPrices.followUp;
    case "قراءة أشعة":
      return settings.visitPrices.xrayRead;
    case "استشارة":
      return settings.visitPrices.consultation;
    case "حالة كسر طارئة":
      return settings.visitPrices.emergency;
    default:
      return settings.visitPrices.newVisit;
  }
}

export const SSR_STATIC_DATE = "2026-01-01";

export function getInitialIncomes(todayOverride?: string): ClinicIncome[] {
  const today = todayOverride ?? getTodayISO();
  return [
    {
      id: "inc-1",
      title: "جبس فايبرجلاس للساعد الأيمن",
      category: "تجبير",
      amount: 450,
      date: today,
    },
    {
      id: "inc-2",
      title: "حقن بلازما للركبة (PRP)",
      category: "حقن",
      amount: 650,
      date: today,
    },
  ];
}

export const CLINIC_INFO = {
  doctorName: "د. عمار فلاح",
  clinicName: "عيادة د. عمار فلاح لطب العظام والكسور",
  subspecialty: "استشاري جراحة العظام والمفاصل والكسور وإصابات الملاعب",
  licenseNumber: "ترخيص وزارة الصحة رقم 48291-ع",
  emergencyPhone: "0123-456-789",
  whatsappNumber: "966551234567",
  address: "طريق الملك فهد، البرج الطبي التخصصي، الطابق الرابع — عيادة 402",
  workingHoursWeekdays: "السبت – الخميس: 09:00 صباحاً – 09:00 مساءً",
  workingHoursFriday: "الجمعة: مغلق (خط طوارئ الكسور متاح 24 ساعة)",
  currency: "ر.س",
};

export const VISIT_TYPES: {
  type: VisitType;
  fee: number;
  durationMin: number;
  description: string;
}[] = [
  {
    type: "كشف جديد",
    fee: 250,
    durationMin: 20,
    description: "فحص سريري شامل مع تقييم الحركية وخطة علاجية كاملة",
  },
  {
    type: "مراقبة بعد الجبس/العملية",
    fee: 150,
    durationMin: 15,
    description: "متابعة التئام الكسر، فك أو تبديل الجبس، وفحص الجرح الجراحي",
  },
  {
    type: "قراءة أشعة",
    fee: 120,
    durationMin: 12,
    description: "تقييم صور الأشعة السينية (X-Ray) أو الرنين المغناطيسي (MRI)",
  },
  {
    type: "استشارة",
    fee: 180,
    durationMin: 15,
    description: "رأي طبي ثانٍ قبل التدخل الجراحي أو تقييم برنامج التأهيل",
  },
];

export const ALL_DAILY_TIME_SLOTS = [
  "09:30 ص",
  "10:00 ص",
  "10:30 ص",
  "11:00 ص",
  "11:30 ص",
  "12:30 م",
  "04:30 م",
  "05:00 م",
  "05:30 م",
  "06:15 م",
  "07:00 م",
  "08:00 م",
];

export const SPECIALTIES = [
  {
    id: "fractures",
    title: "علاج الكسور والخلع",
    icon: "bone",
    visitType: "كشف جديد" as VisitType,
    injurySite: "الساعد والرسغ" as AnatomicalSite,
    summary: "تثبيت الكسور البسيطة والمعقدة وإرجاع الخلع المفصلي بالجبس الطبي أو التثبيت الداخلي.",
    details:
      "تشخيص فوري للكسور المغلقة والمضاعفة، تجبير بجبائر الفايبرجلاس الخفيفة المقاومة للماء، ومتابعة مراحل التئام العظم بالأشعة الدورية.",
  },
  {
    id: "spine",
    title: "آلام العمود الفقري والانزلاق الغضروفي",
    icon: "spine",
    visitType: "كشف جديد" as VisitType,
    injurySite: "العمود الفقري القطني" as AnatomicalSite,
    summary: "تشخيص وعلاج الانزلاق الغضروفي العنقي والقطني وعرق النسا وآلام الظهر المزمنة.",
    details:
      "بروتوكولات علاج تحفظي متقدمة تشمل الحقن الجذري الموجه وتقويم الفقرات وبرامج الإطالة لتفادي الجراحة قدر الإمكان.",
  },
  {
    id: "osteoarthritis",
    title: "خشونة المفاصل",
    icon: "joint",
    visitType: "استشارة" as VisitType,
    injurySite: "مفصل الركبة والأربطة" as AnatomicalSite,
    summary: "علاج تآكل غضاريف الركبة والورك وتأهيل ما بعد تبديل المفاصل الصناعية.",
    details:
      "تقييم درجات خشونة الركبة والورك، تخفيف الاحتكاك المفصلي، وتصميم خطط تقوية العضلات المحيطة بالمفصل لاستعادة المشي بدون ألم.",
  },
  {
    id: "sports",
    title: "الإصابات الرياضية",
    icon: "sports",
    visitType: "قراءة أشعة" as VisitType,
    injurySite: "مفصل الركبة والأربطة" as AnatomicalSite,
    summary: "إصابات الرباط الصليبي، تمزق الغضروف الهلالي، وإصابات أوتار الكتف والكاحل.",
    details:
      "مناظير المفاصل الدقيقة وإعادة تأهيل الرياضيين للعودة الآمنة للملاعب وفق اختبارات التوازن والقوة العضلية.",
  },
  {
    id: "injections",
    title: "الحقن الموضعي",
    icon: "syringe",
    visitType: "استشارة" as VisitType,
    injurySite: "الكتف والترقوة" as AnatomicalSite,
    summary: "حقن البلازما الغنية بالصفائح (PRP) وحمض الهيالورونيك الجيلاتيني للمفاصل.",
    details:
      "إجراء معقم داخل العيادة لتحفيز التئام الأوتار وتزييت مفصل الركبة والكتف وتقليل الالتهاب الموضعي بأمان عالٍ.",
  },
];

// Clean SVG Data URLs for diagnostic X-Ray Before & After radiographs (works 100% offline & online without broken links)
export const SVG_XRAY_BEFORE = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" fill="#061322"/>
  <g opacity="0.14" stroke="#68a8e8" stroke-width="1">
    <line x1="0" y1="40" x2="400" y2="40"/><line x1="0" y1="100" x2="400" y2="100"/>
    <line x1="0" y1="160" x2="400" y2="160"/><line x1="0" y1="220" x2="400" y2="220"/>
    <line x1="80" y1="0" x2="80" y2="280"/><line x1="200" y1="0" x2="200" y2="280"/><line x1="320" y1="0" x2="320" y2="280"/>
  </g>
  <text x="20" y="28" fill="#8cb8e8" font-family="monospace" font-size="12">R-FOREARM AP • PRE-OP</text>
  <!-- Radius bone with mid-shaft fracture displacement -->
  <path d="M168 35 C172 80 175 110 178 134 L156 142 C152 112 149 80 144 35 Z" fill="#dbeafe" opacity="0.86"/>
  <path d="M188 148 L166 154 C170 188 173 220 177 252 L201 250 C197 218 193 185 188 148 Z" fill="#dbeafe" opacity="0.86"/>
  <!-- Ulna bone intact -->
  <path d="M236 36 C234 108 233 180 230 250 L248 250 C251 180 252 108 254 36 Z" fill="#bfdbfe" opacity="0.78"/>
  <!-- Fracture callout circle -->
  <circle cx="173" cy="144" r="24" fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="5,4"/>
  <line x1="115" y1="144" x2="147" y2="144" stroke="#ef4444" stroke-width="2"/>
  <text x="24" y="148" fill="#fca5a5" font-family="sans-serif" font-size="12" font-weight="bold">خط الكسر</text>
</svg>
`)}`;

export const SVG_XRAY_AFTER = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
  <rect width="400" height="280" fill="#061322"/>
  <g opacity="0.14" stroke="#68a8e8" stroke-width="1">
    <line x1="0" y1="40" x2="400" y2="40"/><line x1="0" y1="100" x2="400" y2="100"/>
    <line x1="0" y1="160" x2="400" y2="160"/><line x1="0" y1="220" x2="400" y2="220"/>
    <line x1="80" y1="0" x2="80" y2="280"/><line x1="200" y1="0" x2="200" y2="280"/><line x1="320" y1="0" x2="320" y2="280"/>
  </g>
  <text x="20" y="28" fill="#6ee7b7" font-family="monospace" font-size="12">R-FOREARM AP • 6W POST-FIXATION</text>
  <!-- Aligned healed Radius bone -->
  <path d="M170 35 C173 108 175 180 178 250 L200 250 C197 180 195 108 192 35 Z" fill="#dbeafe" opacity="0.9"/>
  <!-- Ulna bone -->
  <path d="M236 36 C234 108 233 180 230 250 L248 250 C251 180 252 108 254 36 Z" fill="#bfdbfe" opacity="0.8"/>
  <!-- Titanium fixation plate & screws -->
  <rect x="167" y="106" width="8" height="76" rx="3" fill="#34d399"/>
  <line x1="167" y1="118" x2="196" y2="118" stroke="#6ee7b7" stroke-width="2.5"/>
  <line x1="167" y1="132" x2="196" y2="132" stroke="#6ee7b7" stroke-width="2.5"/>
  <line x1="167" y1="156" x2="197" y2="156" stroke="#6ee7b7" stroke-width="2.5"/>
  <line x1="167" y1="170" x2="197" y2="170" stroke="#6ee7b7" stroke-width="2.5"/>
  <circle cx="185" cy="144" r="26" fill="none" stroke="#10b981" stroke-width="2"/>
  <text x="22" y="148" fill="#6ee7b7" font-family="sans-serif" font-size="12" font-weight="bold">التئام تام</text>
</svg>
`)}`;

export const COMMON_ORTHO_MEDICATIONS: Omit<PrescriptionItem, "id">[] = [
  {
    medicationName: "أركوكسيا 90 ملغ (Arcoxia 90mg)",
    category: "مضادات التهاب",
    dosage: "قرص واحد يومياً بعد وجبة الغداء",
    duration: "10 أيام",
  },
  {
    medicationName: "سيليبريكس 200 ملغ (Celebrex 200mg)",
    category: "مضادات التهاب",
    dosage: "كبسولة مرتين يومياً بعد الأكل",
    duration: "14 يوماً",
  },
  {
    medicationName: "بنادول إكسترا 500 ملغ (Panadol Joint)",
    category: "مسكنات",
    dosage: "قرصان كل 8 ساعات عند اللزوم",
    duration: "7 أيام",
  },
  {
    medicationName: "ميولجين كبسول (Myolgin)",
    category: "مرخيات عضلات",
    dosage: "كبسولة واحدة مساءً قبل النوم",
    duration: "10 أيام",
  },
  {
    medicationName: "سيردالود 4 ملغ (Sirdalud)",
    category: "مرخيات عضلات",
    dosage: "قرص واحد مرتين يومياً",
    duration: "7 أيام",
  },
  {
    medicationName: "فيتامين د3 5000 وحدة + كالسيوم (Osteocare D3)",
    category: "مكملات المفاصل وفيتامينات",
    dosage: "قرص واحد يومياً بعد الإفطار",
    duration: "3 أشهر",
  },
  {
    medicationName: "جلوكوزامين وكوندرويتين (MoveFree Advanced)",
    category: "مكملات المفاصل وفيتامينات",
    dosage: "قرص واحد مرتين يومياً مع الوجبات",
    duration: "شهرين",
  },
];

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getInitialPatients(): PatientEHR[] {
  return [
    {
      id: "pat-1",
      fullName: "أحمد خالد السالم",
      phone: "0551234567",
      age: 34,
      bloodType: "O+",
      chronicDiseases: ["السكري (النوع الثاني)"],
      drugAllergies: ["حساسية البنسلين"],
      injurySite: "الساعد والرسغ",
      clinicalNotes:
        "كسر منتصف عظم الكعبرة الأيمن؛ التئام عظمي ممتاز بعد التثبيت الداخلي بشريحة تيتانيوم. لا يوجد ألم موضعي عند الجس. يُنصح ببدء جلسات تحريك الرسغ التدريجية.",
      rehabInstructions: [
        "تحريك أصابع اليد اليمنى وقبض كرة إسفنجية لينة 15 مرة كل ساعتين لتنشيط الدورة الدموية.",
        "تجنب حمل أوزان تتجاوز 2 كغ باليد اليمنى لمدة 3 أسابيع.",
        "كمادات دافئة خفيفة قبل تمارين إطالة مفصل الرسغ لمدة 10 دقائق.",
      ],
      xrayBeforeUrl: SVG_XRAY_BEFORE,
      xrayBeforeDate: "2026-10-28",
      xrayAfterUrl: SVG_XRAY_AFTER,
      xrayAfterDate: "2026-12-10",
      updatedAt: "2026-12-13T08:00:00.000Z",
    },
    {
      id: "pat-2",
      fullName: "سارة عبد الرحمن المنصور",
      phone: "0509876543",
      age: 42,
      bloodType: "A+",
      chronicDiseases: ["ارتفاع ضغط الدم"],
      drugAllergies: ["لا يوجد"],
      injurySite: "العمود الفقري القطني",
      clinicalNotes:
        "انزلاق غضروفي قطني خفيف بين الفقرتين L4-L5 مع تشنج عضلي قطني. الاستجابة للعلاج التحفظي جيدة جداً وتراجع الألم الجذري بنسبة 70%.",
      rehabInstructions: [
        "المشي على أرض مستوية لمدة 20 دقيقة يومياً بحذاء طبي مريح.",
        "تمارين إطالة عضلات أسفل الظهر والبطن العميقة (Core Stability) صباحاً ومساءً.",
        "تجنب الانحناء الأمامي المفاجئ أو الجلوس المتواصل لأكثر من 45 دقيقة.",
      ],
      xrayBeforeUrl: SVG_XRAY_BEFORE,
      xrayBeforeDate: "2026-11-15",
      xrayAfterUrl: SVG_XRAY_AFTER,
      xrayAfterDate: "2026-12-12",
      updatedAt: "2026-12-13T08:00:00.000Z",
    },
    {
      id: "pat-3",
      fullName: "عمر الفاروق العتيبي",
      phone: "0543322110",
      age: 26,
      bloodType: "B+",
      chronicDiseases: ["لا يوجد"],
      drugAllergies: ["مضادات الالتهاب غير الستيرويدية (إيبوبروفين)"],
      injurySite: "مفصل الركبة والأربطة",
      clinicalNotes:
        "إصابة رياضية أثناء كرة القدم مع اشتباه تمدد بالرباط الصليبي الأمامي للركبة اليمنى وتورم مفصلي خفيف. تم طلب رنين مغناطيسي وتثبيت الركبة بدعامة متحركة.",
      rehabInstructions: [
        "تطبيق كمادات ثلج ملفوفة بقطعة قماش على الركبة لمدة 15 دقيقة 4 مرات يومياً.",
        "تمرين شد العضلة الرباعية الأمامية للفخذ والساق مفرودة تماماً.",
        "ارتداء الدعامة المفصلية الموصوفة عند المشي.",
      ],
      xrayBeforeUrl: SVG_XRAY_BEFORE,
      xrayBeforeDate: "2026-12-05",
      xrayAfterUrl: SVG_XRAY_AFTER,
      xrayAfterDate: "2026-12-13",
      updatedAt: "2026-12-13T08:00:00.000Z",
    },
    {
      id: "pat-4",
      fullName: "ليلى محمد الحربي",
      phone: "0567788990",
      age: 58,
      bloodType: "AB+",
      chronicDiseases: ["هشاشة عظام مبكرة"],
      drugAllergies: ["لا يوجد"],
      injurySite: "الكاحل والقدم",
      clinicalNotes:
        "تم فك الجبس بعد التئام كسر الكعب الخارجي الأيسر. مدى الحركة مقبول مع يبوسة بسيطة متوقعة بعد التجبير.",
      rehabInstructions: [
        "حمام ماء دافئ للكاحل متبوعاً برسم حروف الأبجدية بالقدم في الهواء.",
        "استخدام رباط ضاغط مرن خلال النهار لتقليل الوذمة المسائية.",
      ],
      xrayBeforeUrl: SVG_XRAY_BEFORE,
      xrayBeforeDate: "2026-11-01",
      xrayAfterUrl: SVG_XRAY_AFTER,
      xrayAfterDate: "2026-12-13",
      updatedAt: "2026-12-13T08:00:00.000Z",
    },
  ];
}

export function getInitialAppointments(todayOverride?: string): Appointment[] {
  const today = todayOverride ?? getTodayISO();
  return [
    {
      id: "apt-13",
      serialNumber: "ORTHO-2026-0813",
      queueNumber: 13,
      patientId: "pat-4",
      patientName: "ليلى محمد الحربي",
      patientPhone: "0567788990",
      visitType: "مراقبة بعد الجبس/العملية",
      date: today,
      time: "09:30 ص",
      status: "تم الفحص",
      fee: 150,
      paid: true,
      complaint: "متابعة فك الجبس عن الكاحل الأيسر",
      injurySite: "الكاحل والقدم",
      reminder24h: true,
      reminder2h: true,
      attachments: [],
      createdAt: "2026-12-13T07:30:00.000Z",
    },
    {
      id: "apt-14",
      serialNumber: "ORTHO-2026-0814",
      queueNumber: 14,
      patientId: "pat-1",
      patientName: "أحمد خالد السالم",
      patientPhone: "0551234567",
      visitType: "مراقبة بعد الجبس/العملية",
      date: today,
      time: "10:00 ص",
      status: "داخل الفحص",
      fee: 150,
      paid: true,
      complaint: "متابعة التئام كسر الساعد الأيمن بعد الشريحة",
      injurySite: "الساعد والرسغ",
      reminder24h: true,
      reminder2h: true,
      attachments: [
        {
          id: "rad-1",
          name: "forearm-xray-followup.png",
          mimeType: "image/svg+xml",
          url: SVG_XRAY_AFTER,
          stage: "بعد العلاج",
          uploadedAt: today,
        },
      ],
      createdAt: "2026-12-13T08:00:00.000Z",
    },
    {
      id: "apt-15",
      serialNumber: "ORTHO-2026-0815",
      queueNumber: 15,
      patientId: "pat-2",
      patientName: "سارة عبد الرحمن المنصور",
      patientPhone: "0509876543",
      visitType: "كشف جديد",
      date: today,
      time: "10:30 ص",
      status: "في الانتظار",
      fee: 250,
      paid: true,
      complaint: "آلام أسفل الظهر والانزلاق الغضروفي القطني",
      injurySite: "العمود الفقري القطني",
      reminder24h: true,
      reminder2h: true,
      attachments: [],
      createdAt: "2026-12-13T08:30:00.000Z",
    },
    {
      id: "apt-16",
      serialNumber: "ORTHO-2026-0816",
      queueNumber: 16,
      patientId: "pat-3",
      patientName: "عمر الفاروق العتيبي",
      patientPhone: "0543322110",
      visitType: "قراءة أشعة",
      date: today,
      time: "11:00 ص",
      status: "في الانتظار",
      fee: 120,
      paid: false,
      complaint: "إصابة رياضية في الركبة اليمنى — قراءة MRI",
      injurySite: "مفصل الركبة والأربطة",
      reminder24h: true,
      reminder2h: false,
      attachments: [
        {
          id: "rad-2",
          name: "knee-mri-scan.png",
          mimeType: "image/svg+xml",
          url: SVG_XRAY_BEFORE,
          stage: "قبل العلاج",
          uploadedAt: today,
        },
      ],
      createdAt: "2026-12-13T09:00:00.000Z",
    },
  ];
}

export function getInitialPrescriptions(): Prescription[] {
  return [
    {
      id: "rx-101",
      patientId: "pat-1",
      patientName: "أحمد خالد السالم",
      patientPhone: "0551234567",
      diagnosis: "متابعة ما بعد تثبيت كسر عظم الكعبرة بالساعد الأيمن",
      doctorName: CLINIC_INFO.doctorName,
      issuedAt: "2026-12-10",
      notes: "يرجى الالتزام بالمكملات الغذائية وتمارين تحريك الرسغ التدريجية.",
      items: [
        {
          id: "rxi-1",
          medicationName: "أركوكسيا 90 ملغ (Arcoxia 90mg)",
          category: "مضادات التهاب",
          dosage: "قرص واحد يومياً بعد الغداء",
          duration: "10 أيام",
        },
        {
          id: "rxi-2",
          medicationName: "فيتامين د3 5000 وحدة + كالسيوم (Osteocare D3)",
          category: "مكملات المفاصل وفيتامينات",
          dosage: "قرص واحد يومياً بعد الإفطار",
          duration: "3 أشهر",
        },
      ],
    },
    {
      id: "rx-102",
      patientId: "pat-2",
      patientName: "سارة عبد الرحمن المنصور",
      patientPhone: "0509876543",
      diagnosis: "تشنج عضلي قطني وانزلاق غضروفي L4-L5",
      doctorName: CLINIC_INFO.doctorName,
      issuedAt: "2026-12-08",
      notes: "تجنب حمل الأوزان واستخدام كمادات دافئة مساءً.",
      items: [
        {
          id: "rxi-3",
          medicationName: "ميولجين كبسول (Myolgin)",
          category: "مرخيات عضلات",
          dosage: "كبسولة واحدة مساءً قبل النوم",
          duration: "10 أيام",
        },
      ],
    },
  ];
}

export function getInitialExpenses(todayOverride?: string): ClinicExpense[] {
  const ym = (todayOverride ?? getTodayISO()).slice(0, 7);
  return [
    {
      id: "exp-1",
      title: "رواتب طاقم التمريض والاستقبال",
      category: "رواتب",
      amount: 14500,
      date: `${ym}-01`,
    },
    {
      id: "exp-2",
      title: "إيجار العيادة الشهري — البرج الطبي",
      category: "إيجار",
      amount: 6000,
      date: `${ym}-03`,
    },
    {
      id: "exp-3",
      title: "توريد جبائر فايبرجلاس ولفافات جبس طبي",
      category: "مستلزمات الجبس والضمادات",
      amount: 1850,
      date: `${ym}-07`,
    },
    {
      id: "exp-4",
      title: "معايرة وصيانة جهاز الأشعة الرقمي (DR X-Ray)",
      category: "صيانة الأجهزة",
      amount: 1800,
      date: `${ym}-10`,
    },
  ];
}

// Base monthly revenue prior to today's live appointments so KPIs reflect realistic clinic performance + live updates
export const BASE_PRIOR_DAYS_MONTHLY_REVENUE = 88400;
export const BASE_PRIOR_DAYS_MONTHLY_PATIENTS = 338;

export const HISTORICAL_MONTHS: MonthlyHistoricalMetric[] = [
  {
    monthKey: "2026-07",
    monthLabel: "يوليو",
    revenue: 71000,
    expenses: 22500,
    netProfit: 48500,
    patientsCount: 245,
  },
  {
    monthKey: "2026-08",
    monthLabel: "أغسطس",
    revenue: 75400,
    expenses: 23300,
    netProfit: 52100,
    patientsCount: 268,
  },
  {
    monthKey: "2026-09",
    monthLabel: "سبتمبر",
    revenue: 82900,
    expenses: 24000,
    netProfit: 58900,
    patientsCount: 298,
  },
  {
    monthKey: "2026-10",
    monthLabel: "أكتوبر",
    revenue: 79200,
    expenses: 23800,
    netProfit: 55400,
    patientsCount: 284,
  },
  {
    monthKey: "2026-11",
    monthLabel: "نوفمبر",
    revenue: 86100,
    expenses: 24300,
    netProfit: 61800,
    patientsCount: 319,
  },
];

export function getInitialInventory(): InventoryItem[] {
  return [
    {
      id: "inv-1",
      name: "لفافات الجبس الطبي (فايبرجلاس 4 إنش)",
      unit: "لفة",
      quantity: 8,
      minThreshold: 15,
      maxCapacity: 60,
      lastRestocked: "2026-11-28",
    },
    {
      id: "inv-2",
      name: "الجبائر الطبية الجاهزة (معصم وكاحل)",
      unit: "قطعة",
      quantity: 11,
      minThreshold: 12,
      maxCapacity: 40,
      lastRestocked: "2026-12-01",
    },
    {
      id: "inv-3",
      name: "حقن مفصلية (حمض الهيالورونيك + أنابيب PRP)",
      unit: "حقنة",
      quantity: 28,
      minThreshold: 10,
      maxCapacity: 35,
      lastRestocked: "2026-12-06",
    },
    {
      id: "inv-4",
      name: "الشاش الطبي المعقم والضمادات الضاغطة",
      unit: "عبوة",
      quantity: 84,
      minThreshold: 25,
      maxCapacity: 100,
      lastRestocked: "2026-12-09",
    },
  ];
}
