import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  ClinicSettings,
  ClinicStatus,
  DailyClosingRecord,
  DailyClosingSummary,
  DebtItem,
  ExpenseRecord,
  ExpenseType,
  LiveQueueMetrics,
  MonthlyChartPoint,
  MonthlyFinanceReport,
  PatientDebtGroup,
  PatientSummary,
  PaymentRecord,
  PublicClinicPayload,
  QueueLookupItem,
  QueueStatus,
  ServiceItem,
  StaffRole,
  StaffSession,
  VisitRecord,
  VisitServiceLine,
} from "./types";
import {
  DEFAULT_CLINIC_SETTINGS,
  formatMonthLabelDZ,
  INITIAL_SERVICES,
  maskPatientName,
  normalizePhoneDigits,
} from "./seed-data";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "ortho-clinic-data")
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "ortho-clinic-dz.sqlite");
const TOKEN_SECRET =
  process.env.ORTHO_AUTH_SECRET || "dr-ammar-fallah-dz-hmac-secret-2026";

declare global {
  // eslint-disable-next-line no-var
  var __orthoDzSqliteDb: DatabaseSync | undefined;
}

function hashSecret(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 64).toString("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getTodayServerISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysISO(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function diffDaysISO(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 15));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}`;
}

export function signSessionToken(session: StaffSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null
): StaffSession | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as StaffSession;
    if (
      !parsed?.uid ||
      (parsed.role !== "doctor" && parsed.role !== "secretary")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export class DayClosedError extends Error {
  constructor(date: string) {
    super(`تم إغلاق صندوق يوم ${date} ولا يمكن تعديل معاملاته.`);
    this.name = "DayClosedError";
  }
}

export function getDb(): DatabaseSync {
  if (globalThis.__orthoDzSqliteDb) {
    return globalThis.__orthoDzSqliteDb;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      pin_salt TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('doctor', 'secretary')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      age INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK (category IN ('visit', 'acte')),
      price REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY,
      queue_number INTEGER NOT NULL,
      sort_order INTEGER NOT NULL,
      patient_id TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      visit_type_code TEXT NOT NULL,
      visit_type_name TEXT NOT NULL,
      status TEXT NOT NULL,
      is_urgent INTEGER NOT NULL DEFAULT 0,
      is_control INTEGER NOT NULL DEFAULT 0,
      complaint TEXT NOT NULL DEFAULT '',
      base_price REAL NOT NULL DEFAULT 0,
      actes_total REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      debt_amount REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(id)
    );

    CREATE TABLE IF NOT EXISTS visit_services (
      id TEXT PRIMARY KEY,
      visit_id TEXT NOT NULL,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      line_total REAL NOT NULL,
      FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE,
      FOREIGN KEY (service_id) REFERENCES services(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      visit_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      payment_type TEXT NOT NULL CHECK (payment_type IN ('visit_payment', 'debt_repayment')),
      note TEXT NOT NULL DEFAULT '',
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patients(id)
    );

    CREATE TABLE IF NOT EXISTS daily_closings (
      id TEXT PRIMARY KEY,
      closing_date TEXT UNIQUE NOT NULL,
      completed_visits_count INTEGER NOT NULL,
      total_billed_today REAL NOT NULL,
      new_debts_today REAL NOT NULL,
      old_debt_repayments_today REAL NOT NULL,
      expected_cash REAL NOT NULL,
      actual_cash REAL NOT NULL,
      variance REAL NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      closed_by TEXT NOT NULL,
      closed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      expense_type TEXT NOT NULL CHECK (expense_type IN ('fixed', 'variable')),
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      expense_date TEXT NOT NULL,
      month_key TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clinic_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comparison_months (
      month_key TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_visits_date ON visits(visit_date);
    CREATE INDEX IF NOT EXISTS idx_visits_patient ON visits(patient_id);
    CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
    CREATE INDEX IF NOT EXISTS idx_payments_visit ON payments(visit_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_month ON expenses(month_key);
  `);

  // Safe idempotent schema migrations for standalone manual debts & recorded_by audit trail
  const visitCols = db.prepare("PRAGMA table_info(visits)").all() as {
    name: string;
  }[];
  const visitColNames = new Set(visitCols.map((c) => c.name));
  if (!visitColNames.has("is_manual_debt")) {
    db.exec(
      "ALTER TABLE visits ADD COLUMN is_manual_debt INTEGER NOT NULL DEFAULT 0;"
    );
  }
  if (!visitColNames.has("recorded_by")) {
    db.exec("ALTER TABLE visits ADD COLUMN recorded_by TEXT NOT NULL DEFAULT '';");
  }
  if (!visitColNames.has("hidden_from_queue")) {
    db.exec(
      "ALTER TABLE visits ADD COLUMN hidden_from_queue INTEGER NOT NULL DEFAULT 0;"
    );
  }

  const serviceCols = db.prepare("PRAGMA table_info(services)").all() as {
    name: string;
  }[];
  const serviceColNames = new Set(serviceCols.map((c) => c.name));
  if (!serviceColNames.has("is_deleted")) {
    db.exec(
      "ALTER TABLE services ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0;"
    );
  }

  const userCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM users")
    .get() as { cnt: number };

  if (userCountRow.cnt === 0) {
    seedInitialDatabase(db);
  }

  // One-time migration: remove hardcoded demo prior months and initialize comparison_months with ONLY the current month
  const compInitRow = db
    .prepare("SELECT value_json FROM clinic_settings WHERE key = 'comparison_months_initialized'")
    .get() as { value_json: string } | undefined;

  if (!compInitRow) {
    const nowIso = new Date().toISOString();
    const currentMonth = getTodayServerISO().slice(0, 7);
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.prepare("DELETE FROM payments WHERE id LIKE 'pay-hist-%'").run();
      db.prepare("DELETE FROM visits WHERE id LIKE 'vis-hist-%'").run();
      db.prepare("DELETE FROM expenses WHERE id LIKE 'exp-hist-%'").run();
      db.prepare(
        "INSERT OR IGNORE INTO comparison_months (month_key, created_at) VALUES (?, ?)"
      ).run(currentMonth, nowIso);
      db.prepare(
        "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('comparison_months_initialized', 'true', ?)"
      ).run(nowIso);
      db.exec("COMMIT;");
    } catch {
      db.exec("ROLLBACK;");
    }
  }

  // One-time migration: apply official Sétif clinic contact details & subspecialty
  const setifInitRow = db
    .prepare(
      "SELECT value_json FROM clinic_settings WHERE key = 'settings_setif_official_2026'"
    )
    .get() as { value_json: string } | undefined;

  if (!setifInitRow) {
    const nowIso = new Date().toISOString();
    const curRow = db
      .prepare("SELECT value_json FROM clinic_settings WHERE key = 'general'")
      .get() as { value_json: string } | undefined;
    const merged: ClinicSettings = {
      ...DEFAULT_CLINIC_SETTINGS,
      ...(curRow ? (JSON.parse(curRow.value_json) as Partial<ClinicSettings>) : {}),
      doctorName: DEFAULT_CLINIC_SETTINGS.doctorName,
      clinicName: DEFAULT_CLINIC_SETTINGS.clinicName,
      subspecialty: DEFAULT_CLINIC_SETTINGS.subspecialty,
      licenseNumber: DEFAULT_CLINIC_SETTINGS.licenseNumber,
      phone: DEFAULT_CLINIC_SETTINGS.phone,
      landline: DEFAULT_CLINIC_SETTINGS.landline,
      whatsappNumber: DEFAULT_CLINIC_SETTINGS.whatsappNumber,
      address: DEFAULT_CLINIC_SETTINGS.address,
      googleMapsUrl: DEFAULT_CLINIC_SETTINGS.googleMapsUrl,
      googleMapsEmbedUrl: DEFAULT_CLINIC_SETTINGS.googleMapsEmbedUrl,
    };
    db.prepare(
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('general', ?, ?)"
    ).run(JSON.stringify(merged), nowIso);
    db.prepare(
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('settings_setif_official_2026', 'true', ?)"
    ).run(nowIso);
  }

  // One-time migration: official Google Maps link & working hours (08:00 - 21:00, Friday closed official holiday)
  const mapsHoursRow = db
    .prepare(
      "SELECT value_json FROM clinic_settings WHERE key = 'settings_maps_hours_2026'"
    )
    .get() as { value_json: string } | undefined;

  if (!mapsHoursRow) {
    const nowIso = new Date().toISOString();
    const curRow = db
      .prepare("SELECT value_json FROM clinic_settings WHERE key = 'general'")
      .get() as { value_json: string } | undefined;
    const merged: ClinicSettings = {
      ...DEFAULT_CLINIC_SETTINGS,
      ...(curRow ? (JSON.parse(curRow.value_json) as Partial<ClinicSettings>) : {}),
      workingHoursWeekdays: DEFAULT_CLINIC_SETTINGS.workingHoursWeekdays,
      workingHoursFriday: DEFAULT_CLINIC_SETTINGS.workingHoursFriday,
      googleMapsUrl: DEFAULT_CLINIC_SETTINGS.googleMapsUrl,
    };
    db.prepare(
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('general', ?, ?)"
    ).run(JSON.stringify(merged), nowIso);
    db.prepare(
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('settings_maps_hours_2026', 'true', ?)"
    ).run(nowIso);
  }

  globalThis.__orthoDzSqliteDb = db;
  return db;
}

function seedInitialDatabase(db: DatabaseSync): void {
  const today = getTodayServerISO();
  const currentMonth = today.slice(0, 7);
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE;");
  try {
    // 1. Seed Users (Doctor + Secretary with Password & PIN)
    const usersSeed: {
      id: string;
      username: string;
      password: string;
      pin: string;
      displayName: string;
      role: StaffRole;
    }[] = [
      {
        id: "user-doctor-1",
        username: "doctor",
        password: "Doctor@2026",
        pin: "1984",
        displayName: "د. عمار فلاح",
        role: "doctor",
      },
      {
        id: "user-sec-1",
        username: "secretaire",
        password: "Staff@2026",
        pin: "2026",
        displayName: "أمينة بن علي (السكرتيرة)",
        role: "secretary",
      },
    ];

    const insertUser = db.prepare(`
      INSERT INTO users (id, username, password_hash, salt, pin_hash, pin_salt, display_name, role, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const u of usersSeed) {
      const salt = crypto.randomBytes(16).toString("hex");
      const pinSalt = crypto.randomBytes(16).toString("hex");
      insertUser.run(
        u.id,
        u.username,
        hashSecret(u.password, salt),
        salt,
        hashSecret(u.pin, pinSalt),
        pinSalt,
        u.displayName,
        u.role,
        nowIso
      );
    }

    // 2. Seed Clinic Settings
    const insertSetting = db.prepare(`
      INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at)
      VALUES (?, ?, ?)
    `);
    insertSetting.run(
      "general",
      JSON.stringify(DEFAULT_CLINIC_SETTINGS),
      nowIso
    );

    // 3. Seed Services (Algerian pricing in DZD)
    const insertService = db.prepare(`
      INSERT INTO services (id, code, name_ar, name_fr, category, price, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of INITIAL_SERVICES) {
      insertService.run(
        s.id,
        s.code,
        s.nameAr,
        s.nameFr,
        s.category,
        s.price,
        s.isActive ? 1 : 0,
        s.sortOrder
      );
    }

    // 4. Seed Realistic Algerian Patients
    const patientsSeed = [
      {
        id: "pat-1",
        fullName: "كريم بن يوسف",
        phone: "0550 44 12 88",
        age: 42,
        notes: "كسر أسفل الكعبرة اليمنى — متابعة الجبس.",
      },
      {
        id: "pat-2",
        fullName: "فاطمة الزهراء بوزيد",
        phone: "0661 78 32 10",
        age: 61,
        notes: "خشونة مفصل الركبة الثنائية — جلسات PRP.",
      },
      {
        id: "pat-3",
        fullName: "محمد أمين قاسم",
        phone: "0770 91 45 23",
        age: 29,
        notes: "التواء الكاحل الأيسر أثناء مباراة كرة قدم.",
      },
      {
        id: "pat-4",
        fullName: "نادية لعروسي",
        phone: "0554 22 67 90",
        age: 54,
        notes: "آلام أسفل الظهر وعرق النسا (L4-L5).",
      },
      {
        id: "pat-5",
        fullName: "الحاج علي مرابط",
        phone: "0662 15 80 41",
        age: 68,
        notes: "خشونة الركبة اليمنى — دفع جزئي.",
      },
      {
        id: "pat-6",
        fullName: "سفيان حميدي",
        phone: "0771 36 09 55",
        age: 35,
        notes: "كسر الترقوة — جلسة مراقبة.",
      },
      {
        id: "pat-7",
        fullName: "ياسمين بلقاسم",
        phone: "0558 60 11 27",
        age: 47,
        notes: "آلام الكتف الأيمن وتكلّس الوتر.",
      },
    ];

    const insertPatient = db.prepare(`
      INSERT INTO patients (id, full_name, phone, age, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of patientsSeed) {
      insertPatient.run(
        p.id,
        p.fullName,
        p.phone,
        p.age,
        p.notes,
        nowIso,
        nowIso
      );
    }

    const insertVisit = db.prepare(`
      INSERT INTO visits (
        id, queue_number, sort_order, patient_id, visit_date,
        visit_type_code, visit_type_name, status, is_urgent, is_control,
        complaint, base_price, actes_total, total_amount, paid_amount, debt_amount,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertVisitService = db.prepare(`
      INSERT INTO visit_services (id, visit_id, service_id, service_name, unit_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPayment = db.prepare(`
      INSERT INTO payments (id, visit_id, patient_id, amount, payment_date, payment_type, note, recorded_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 5. Historical Prior Visits (including 3 ACTIVE DEBT cases & 1 patient inside 15-day Contrôle window!)
    const dayMinus8 = addDaysISO(today, -8);
    const dayMinus12 = addDaysISO(today, -12);
    const dayMinus20 = addDaysISO(today, -20);
    const dayMinus35 = addDaysISO(today, -35);

    // Patient 1: Visited 8 days ago (within 15-day Contrôle window!) — Paid in full
    insertVisit.run(
      "vis-old-1",
      1,
      10,
      "pat-1",
      dayMinus8,
      "consultation",
      "فحص عادي",
      "تم الفحص",
      0,
      0,
      "كسر الساعد الأيمن — تركيب جبس فايبرجلاس",
      2000,
      3500,
      5500,
      5500,
      0,
      nowIso,
      nowIso
    );
    insertVisitService.run(
      "vs-old-1a",
      "vis-old-1",
      "srv-cast-fiber",
      "جبس فايبرجلاس",
      3500,
      1,
      3500
    );
    insertPayment.run(
      "pay-old-1",
      "vis-old-1",
      "pat-1",
      5500,
      dayMinus8,
      "visit_payment",
      "دفع كامل عند الزيارة",
      "أمينة بن علي (السكرتيرة)",
      nowIso
    );

    // DEBT CASE #1: فاطمة الزهراء بوزيد (pat-2) — PRP 8000 + Consultation 2000 = 10000, Paid 6000 -> Debt 4000 دج
    insertVisit.run(
      "vis-debt-1",
      2,
      20,
      "pat-2",
      dayMinus12,
      "consultation",
      "فحص عادي",
      "تم الفحص",
      0,
      0,
      "حقن بلازما للركبة اليمنى (PRP)",
      2000,
      8000,
      10000,
      6000,
      4000,
      nowIso,
      nowIso
    );
    insertVisitService.run(
      "vs-debt-1a",
      "vis-debt-1",
      "srv-prp",
      "حقن PRP",
      8000,
      1,
      8000
    );
    insertPayment.run(
      "pay-debt-1",
      "vis-debt-1",
      "pat-2",
      6000,
      dayMinus12,
      "visit_payment",
      "دفعة أولى — الباقي 4000 دج",
      "أمينة بن علي (السكرتيرة)",
      nowIso
    );

    // DEBT CASE #2: الحاج علي مرابط (pat-5) — Consultation 2000 + Fiberglass 3500 + Xray 1000 = 6500, Paid 3500 -> Debt 3000 دج
    insertVisit.run(
      "vis-debt-2",
      3,
      30,
      "pat-5",
      dayMinus20,
      "consultation",
      "فحص عادي",
      "تم الفحص",
      0,
      0,
      "شعر في مفصل الكاحل + جبس فايبرجلاس",
      2000,
      4500,
      6500,
      3500,
      3000,
      nowIso,
      nowIso
    );
    insertVisitService.run(
      "vs-debt-2a",
      "vis-debt-2",
      "srv-cast-fiber",
      "جبس فايبرجلاس",
      3500,
      1,
      3500
    );
    insertVisitService.run(
      "vs-debt-2b",
      "vis-debt-2",
      "srv-xray-read",
      "قراءة أشعة",
      1000,
      1,
      1000
    );
    insertPayment.run(
      "pay-debt-2",
      "vis-debt-2",
      "pat-5",
      3500,
      dayMinus20,
      "visit_payment",
      "دفع جزئي — الباقي 3000 دج",
      "أمينة بن علي (السكرتيرة)",
      nowIso
    );

    // DEBT CASE #3: ياسمين بلقاسم (pat-7) — Consultation 2000 + Xray 1000 + Dressing 500 = 3500, Paid 1500 -> Debt 2000 دج
    insertVisit.run(
      "vis-debt-3",
      4,
      40,
      "pat-7",
      dayMinus35,
      "consultation",
      "فحص عادي",
      "تم الفحص",
      0,
      0,
      "التهاب أوتار الكتف الأيمن",
      2000,
      1500,
      3500,
      1500,
      2000,
      nowIso,
      nowIso
    );
    insertVisitService.run(
      "vs-debt-3a",
      "vis-debt-3",
      "srv-xray-read",
      "قراءة أشعة",
      1000,
      1,
      1000
    );
    insertVisitService.run(
      "vs-debt-3b",
      "vis-debt-3",
      "srv-dressing",
      "ضماد طبي",
      500,
      1,
      500
    );
    insertPayment.run(
      "pay-debt-3",
      "vis-debt-3",
      "pat-7",
      1500,
      dayMinus35,
      "visit_payment",
      "دفعة أولى — الباقي 2000 دج",
      "أمينة بن علي (السكرتيرة)",
      nowIso
    );

    // Extra completed visits in current month (earlier days) for realistic monthly chart
    const currentMonthEarlierDays = [
      { id: "vis-cm-1", pat: "pat-3", offset: -3, total: 2000, acts: [] as string[] },
      { id: "vis-cm-2", pat: "pat-4", offset: -2, total: 3000, acts: ["srv-xray-read"] },
      { id: "vis-cm-3", pat: "pat-6", offset: -1, total: 10000, acts: ["srv-prp"] },
    ];
    for (let i = 0; i < currentMonthEarlierDays.length; i++) {
      const c = currentMonthEarlierDays[i];
      const dt = addDaysISO(today, c.offset);
      const actesSum = c.total - 2000;
      insertVisit.run(
        c.id,
        i + 1,
        (i + 1) * 10,
        c.pat,
        dt,
        "consultation",
        "فحص عادي",
        "تم الفحص",
        0,
        0,
        "فحص طبي روتيني",
        2000,
        actesSum,
        c.total,
        c.total,
        0,
        nowIso,
        nowIso
      );
      for (const sid of c.acts) {
        const srv = INITIAL_SERVICES.find((s) => s.id === sid)!;
        insertVisitService.run(
          `vs-${c.id}-${sid}`,
          c.id,
          srv.id,
          srv.nameAr,
          srv.price,
          1,
          srv.price
        );
      }
      insertPayment.run(
        `pay-${c.id}`,
        c.id,
        c.pat,
        c.total,
        dt,
        "visit_payment",
        "دفع نقدي كامل",
        "أمينة بن علي (السكرتيرة)",
        nowIso
      );
    }

    // Initialize comparison_months with ONLY the current month (no hardcoded prior demo months!)
    db.prepare(
      "INSERT OR IGNORE INTO comparison_months (month_key, created_at) VALUES (?, ?)"
    ).run(currentMonth, nowIso);
    db.prepare(
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('comparison_months_initialized', 'true', ?)"
    ).run(nowIso);

    // 6. Seed TODAY'S Live Queue (mixed completed, in-exam, waiting, urgent & control!)
    // #1 Completed today (2000 + 1000 = 3000, paid 3000)
    insertVisit.run(
      "vis-today-1",
      1,
      10,
      "pat-3",
      today,
      "consultation",
      "فحص عادي",
      "تم الفحص",
      0,
      0,
      "فحص التواء الكاحل الأيسر + قراءة أشعة",
      2000,
      1000,
      3000,
      3000,
      0,
      nowIso,
      nowIso
    );
    insertVisitService.run(
      "vs-today-1a",
      "vis-today-1",
      "srv-xray-read",
      "قراءة أشعة",
      1000,
      1,
      1000
    );
    insertPayment.run(
      "pay-today-1",
      "vis-today-1",
      "pat-3",
      3000,
      today,
      "visit_payment",
      "دفع كامل كاش",
      "أمينة بن علي (السكرتيرة)",
      nowIso
    );

    // #2 Currently Inside Exam Room! (Consultation + Dressing = 2500, paid 2500)
    insertVisit.run(
      "vis-today-2",
      2,
      20,
      "pat-4",
      today,
      "consultation",
      "فحص عادي",
      "داخل الفحص",
      0,
      0,
      "متابعة آلام أسفل الظهر وتغيير ضماد",
      2000,
      500,
      2500,
      2500,
      0,
      nowIso,
      nowIso
    );
    insertVisitService.run(
      "vs-today-2a",
      "vis-today-2",
      "srv-dressing",
      "ضماد طبي",
      500,
      1,
      500
    );
    insertPayment.run(
      "pay-today-2",
      "vis-today-2",
      "pat-4",
      2500,
      today,
      "visit_payment",
      "مدفوع عند الاستقبال",
      "أمينة بن علي (السكرتيرة)",
      nowIso
    );

    // #3 Waiting — كريم بن يوسف (Contrôle within 15 days! 0 دج)
    insertVisit.run(
      "vis-today-3",
      3,
      30,
      "pat-1",
      today,
      "controle",
      "مراقبة",
      "في الانتظار",
      0,
      1,
      "مراقبة بعد 8 أيام من تركيب جبس الفايبرجلاس",
      0,
      0,
      0,
      0,
      0,
      nowIso,
      nowIso
    );

    // #4 Waiting — سفيان حميدي (Consultation 2000 + Cast Removal 1000 = 3000, unpaid yet)
    insertVisit.run(
      "vis-today-4",
      4,
      40,
      "pat-6",
      today,
      "consultation",
      "فحص عادي",
      "في الانتظار",
      0,
      0,
      "فحص ونزع جبس الترقوة",
      2000,
      1000,
      3000,
      0,
      3000,
      nowIso,
      nowIso
    );
    insertVisitService.run(
      "vs-today-4a",
      "vis-today-4",
      "srv-cast-remove",
      "نزع الجبس",
      1000,
      1,
      1000
    );

    // #5 Waiting — فاطمة الزهراء بوزيد (has prior debt 4000 دج -> triggers red alert!)
    insertVisit.run(
      "vis-today-5",
      5,
      50,
      "pat-2",
      today,
      "controle",
      "مراقبة",
      "في الانتظار",
      0,
      1,
      "مراقبة الركبة بعد حقن PRP",
      0,
      0,
      0,
      0,
      0,
      nowIso,
      nowIso
    );

    // 7. Seed Current Month Expenses (Fixed + Variable)
    const insertExpense = db.prepare(`
      INSERT INTO expenses (id, title, expense_type, category, amount, expense_date, month_key, note, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const expensesSeed: {
      id: string;
      title: string;
      type: ExpenseType;
      category: string;
      amount: number;
      day: string;
      note: string;
    }[] = [
      {
        id: "exp-cur-1",
        title: "كراء العيادة — وسط المدينة",
        type: "fixed",
        category: "الكراء",
        amount: 60000,
        day: `${currentMonth}-01`,
        note: "الإيجار الشهري للعيادة",
      },
      {
        id: "exp-cur-2",
        title: "راتب السكرتيرة الشهري",
        type: "fixed",
        category: "راتب السكرتيرة",
        amount: 35000,
        day: `${currentMonth}-01`,
        note: "راتب الاستقبال وتسيير الطابور",
      },
      {
        id: "exp-cur-3",
        title: "فواتير الكهرباء والماء والإنترنت",
        type: "fixed",
        category: "الكهرباء والماء والإنترنت",
        amount: 8500,
        day: `${currentMonth}-03`,
        note: "سونلغاز + اتصالات الجزائر",
      },
      {
        id: "exp-cur-4",
        title: "اشتراك الضمان الاجتماعي (CASNOS)",
        type: "fixed",
        category: "الضمان الاجتماعي (CASNOS)",
        amount: 12000,
        day: `${currentMonth}-05`,
        note: "القسط الشهري التقديري",
      },
      {
        id: "exp-cur-5",
        title: "شراء لفافات جبس فايبرجلاس وأنابيب PRP",
        type: "variable",
        category: "شراء جبس وحقن وضمادات",
        amount: 24500,
        day: today,
        note: "توريد ممون مستلزمات طبية",
      },
      {
        id: "exp-cur-6",
        title: "صيانة طابعة الوصفات وتنظيف العيادة",
        type: "variable",
        category: "صيانة",
        amount: 4500,
        day: addDaysISO(today, -1),
        note: "صيانة دورية",
      },
    ];

    for (const e of expensesSeed) {
      insertExpense.run(
        e.id,
        e.title,
        e.type,
        e.category,
        e.amount,
        e.day,
        currentMonth,
        e.note,
        "د. عمار فلاح",
        nowIso
      );
    }

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

// =========================================================================
// Auth & Settings Helpers
// =========================================================================
export function authenticateUserInDb(
  identifier: string,
  secret: string,
  mode: "password" | "pin" = "password"
): StaffSession | null {
  const db = getDb();
  const normalized = identifier.trim().toLowerCase();
  const cleanSecret = secret.trim();

  if (mode === "pin") {
    const rows = db
      .prepare(
        "SELECT id, username, pin_hash, pin_salt, display_name, role FROM users"
      )
      .all() as {
      id: string;
      username: string;
      pin_hash: string;
      pin_salt: string;
      display_name: string;
      role: StaffRole;
    }[];

    for (const row of rows) {
      if (normalized && row.username.toLowerCase() !== normalized) continue;
      if (safeEqualHex(hashSecret(cleanSecret, row.pin_salt), row.pin_hash)) {
        return {
          uid: row.id,
          username: row.username,
          displayName: row.display_name,
          role: row.role,
        };
      }
    }
    return null;
  }

  const row = db
    .prepare(
      "SELECT id, username, password_hash, salt, display_name, role FROM users WHERE lower(username) = ?"
    )
    .get(normalized) as
    | {
        id: string;
        username: string;
        password_hash: string;
        salt: string;
        display_name: string;
        role: StaffRole;
      }
    | undefined;

  if (!row) return null;
  if (!safeEqualHex(hashSecret(cleanSecret, row.salt), row.password_hash)) {
    return null;
  }

  return {
    uid: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
  };
}

export function getClinicSettings(): ClinicSettings {
  const db = getDb();
  const row = db
    .prepare("SELECT value_json FROM clinic_settings WHERE key = 'general'")
    .get() as { value_json: string } | undefined;

  if (!row) return { ...DEFAULT_CLINIC_SETTINGS };
  try {
    const parsed = JSON.parse(row.value_json) as Partial<ClinicSettings>;
    return {
      ...DEFAULT_CLINIC_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_CLINIC_SETTINGS };
  }
}

export function setClinicStatusInDb(status: ClinicStatus): ClinicSettings {
  const db = getDb();
  const current = getClinicSettings();
  const next: ClinicSettings = { ...current, clinicStatus: status };
  db.prepare(
    "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('general', ?, ?)"
  ).run(JSON.stringify(next), new Date().toISOString());
  return next;
}

export function updateClinicSettingsInDb(
  partial: Partial<ClinicSettings>
): ClinicSettings {
  const db = getDb();
  const current = getClinicSettings();
  const next: ClinicSettings = {
    ...current,
    ...partial,
    currency: (partial.currency ?? current.currency).trim() || "دج",
    controlWindowDays: Math.max(
      1,
      Number(partial.controlWindowDays ?? current.controlWindowDays) || 15
    ),
    avgMinutesPerVisit: Math.max(
      5,
      Number(partial.avgMinutesPerVisit ?? current.avgMinutesPerVisit) || 15
    ),
  };
  db.prepare(
    "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('general', ?, ?)"
  ).run(JSON.stringify(next), new Date().toISOString());
  return next;
}

export function isDayClosed(date: string): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT id FROM daily_closings WHERE closing_date = ?")
    .get(date) as { id: string } | undefined;
  return Boolean(row);
}

function assertDayOpen(date: string): void {
  if (isDayClosed(date)) {
    throw new DayClosedError(date);
  }
}

// =========================================================================
// Services
// =========================================================================
export function getServicesInDb(): ServiceItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, code, name_ar, name_fr, category, price, is_active, sort_order FROM services WHERE is_deleted = 0 ORDER BY sort_order ASC, name_ar ASC"
    )
    .all() as {
    id: string;
    code: string;
    name_ar: string;
    name_fr: string;
    category: "visit" | "acte";
    price: number;
    is_active: number;
    sort_order: number;
  }[];

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    nameAr: r.name_ar,
    nameFr: r.name_fr,
    category: r.category,
    price: Number(r.price),
    isActive: r.is_active === 1,
    sortOrder: r.sort_order,
  }));
}

export function upsertServiceInDb(input: {
  id?: string;
  code: string;
  nameAr: string;
  nameFr?: string;
  category: "visit" | "acte";
  price: number;
  isActive?: boolean;
}): ServiceItem[] {
  const db = getDb();
  const cleanPrice = Math.max(0, Number(input.price) || 0);
  if (input.id) {
    db.prepare(
      "UPDATE services SET name_ar = ?, name_fr = ?, category = ?, price = ?, is_active = ? WHERE id = ?"
    ).run(
      input.nameAr.trim(),
      (input.nameFr ?? "").trim(),
      input.category,
      cleanPrice,
      input.isActive === false ? 0 : 1,
      input.id
    );
  } else {
    const id = `srv-${Date.now()}`;
    const code = input.code
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
    db.prepare(
      "INSERT INTO services (id, code, name_ar, name_fr, category, price, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, 50)"
    ).run(id, code || id, input.nameAr.trim(), (input.nameFr ?? "").trim(), input.category, cleanPrice);
  }
  return getServicesInDb();
}

export function deleteServiceInDb(serviceId: string): {
  mode: "deleted" | "archived";
} {
  const db = getDb();
  const srv = db
    .prepare("SELECT id, code, category FROM services WHERE id = ?")
    .get(serviceId) as
    | { id: string; code: string; category: "visit" | "acte" }
    | undefined;

  if (!srv) {
    throw new Error("الإجراء أو الخدمة غير موجودة.");
  }
  if (srv.code === "consultation") {
    throw new Error(
      "لا يمكن حذف الفئة الأساسية «فحص عادي»؛ يمكنك تعديل سعرها فقط."
    );
  }

  const vsUsage = db
    .prepare("SELECT COUNT(*) as c FROM visit_services WHERE service_id = ?")
    .get(srv.id) as { c: number };
  const visitUsage =
    srv.category === "visit"
      ? (db
          .prepare("SELECT COUNT(*) as c FROM visits WHERE visit_type_code = ?")
          .get(srv.code) as { c: number })
      : { c: 0 };

  const totalUsage = Number(vsUsage.c || 0) + Number(visitUsage.c || 0);

  if (totalUsage > 0) {
    // Soft delete to protect historical visits & invoices
    db.prepare(
      "UPDATE services SET is_active = 0, is_deleted = 1 WHERE id = ?"
    ).run(srv.id);
    return { mode: "archived" };
  }

  db.prepare("DELETE FROM services WHERE id = ?").run(srv.id);
  return { mode: "deleted" };
}

// =========================================================================
// Patients & Smart Alerts (15-day Contrôle window + Total Debt)
// =========================================================================
export function getPatientsSummaryInDb(): PatientSummary[] {
  const db = getDb();
  const today = getTodayServerISO();
  const settings = getClinicSettings();

  const patientRows = db
    .prepare(
      "SELECT id, full_name, phone, age, notes, created_at, updated_at FROM patients ORDER BY full_name ASC"
    )
    .all() as {
    id: string;
    full_name: string;
    phone: string;
    age: number | null;
    notes: string;
    created_at: string;
    updated_at: string;
  }[];

  const statsRows = db
    .prepare(`
      SELECT
        patient_id,
        MAX(CASE WHEN status != 'ملغى' AND is_manual_debt = 0 AND visit_date < ? THEN visit_date END) as last_prior_date,
        MAX(CASE WHEN status != 'ملغى' AND is_manual_debt = 0 THEN visit_date END) as last_any_date,
        SUM(CASE WHEN status NOT IN ('ملغى', 'بانتظار الدفع', 'غائب') THEN debt_amount ELSE 0 END) as total_debt,
        COUNT(CASE WHEN status != 'ملغى' AND is_manual_debt = 0 THEN 1 END) as visits_count
      FROM visits
      GROUP BY patient_id
    `)
    .all(today) as {
    patient_id: string;
    last_prior_date: string | null;
    last_any_date: string | null;
    total_debt: number | null;
    visits_count: number;
  }[];

  const statsMap = new Map(statsRows.map((s) => [s.patient_id, s]));

  return patientRows.map((p) => {
    const st = statsMap.get(p.id);
    const refDate = st?.last_prior_date ?? st?.last_any_date ?? null;
    const daysSince = refDate ? diffDaysISO(refDate, today) : null;
    const isWithinControlWindow =
      st?.last_prior_date !== null &&
      st?.last_prior_date !== undefined &&
      diffDaysISO(st.last_prior_date, today) <= settings.controlWindowDays &&
      diffDaysISO(st.last_prior_date, today) >= 0;

    return {
      id: p.id,
      fullName: p.full_name,
      phone: p.phone,
      age: p.age,
      notes: p.notes,
      lastVisitDate: refDate,
      daysSinceLastVisit: daysSince,
      isWithinControlWindow,
      totalDebt: Math.max(0, Number(st?.total_debt ?? 0)),
      visitsCount: Number(st?.visits_count ?? 0),
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    };
  });
}

// =========================================================================
// Visits & Queue
// =========================================================================
function recalcVisitFinancials(db: DatabaseSync, visitId: string): void {
  const visitRow = db
    .prepare("SELECT base_price FROM visits WHERE id = ?")
    .get(visitId) as { base_price: number } | undefined;
  if (!visitRow) return;

  const actesRow = db
    .prepare(
      "SELECT COALESCE(SUM(line_total), 0) as total FROM visit_services WHERE visit_id = ?"
    )
    .get(visitId) as { total: number };
  const paidRow = db
    .prepare(
      "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?"
    )
    .get(visitId) as { total: number };

  const actesTotal = Number(actesRow.total || 0);
  const totalAmount = Number(visitRow.base_price || 0) + actesTotal;
  const paidAmount = Number(paidRow.total || 0);
  const debtAmount = Math.max(0, totalAmount - paidAmount);

  db.prepare(`
    UPDATE visits
    SET actes_total = ?, total_amount = ?, paid_amount = ?, debt_amount = ?, updated_at = ?
    WHERE id = ?
  `).run(
    actesTotal,
    totalAmount,
    paidAmount,
    debtAmount,
    new Date().toISOString(),
    visitId
  );
}

export function getVisitsForDate(date: string): VisitRecord[] {
  const db = getDb();
  const settings = getClinicSettings();

  const rows = db
    .prepare(`
      SELECT
        v.*,
        p.full_name as patient_name,
        p.phone as patient_phone,
        p.age as patient_age
      FROM visits v
      JOIN patients p ON p.id = v.patient_id
      WHERE v.visit_date = ? AND v.is_manual_debt = 0 AND v.hidden_from_queue = 0
      ORDER BY
        CASE v.status
          WHEN 'داخل الفحص' THEN 0
          WHEN 'بانتظار الدفع' THEN 1
          WHEN 'في الانتظار' THEN 2
          WHEN 'تم الفحص' THEN 3
          WHEN 'غائب' THEN 4
          ELSE 5
        END ASC,
        v.sort_order ASC,
        v.queue_number ASC
    `)
    .all(date) as {
    id: string;
    queue_number: number;
    sort_order: number;
    patient_id: string;
    visit_date: string;
    visit_type_code: string;
    visit_type_name: string;
    status: QueueStatus;
    is_urgent: number;
    is_control: number;
    complaint: string;
    base_price: number;
    actes_total: number;
    total_amount: number;
    paid_amount: number;
    debt_amount: number;
    created_at: string;
    updated_at: string;
    patient_name: string;
    patient_phone: string;
    patient_age: number | null;
  }[];

  const serviceRows = db
    .prepare(`
      SELECT vs.*
      FROM visit_services vs
      JOIN visits v ON v.id = vs.visit_id
      WHERE v.visit_date = ?
    `)
    .all(date) as {
    id: string;
    visit_id: string;
    service_id: string;
    service_name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];

  const servicesByVisit = new Map<string, VisitServiceLine[]>();
  for (const s of serviceRows) {
    const list = servicesByVisit.get(s.visit_id) ?? [];
    list.push({
      id: s.id,
      visitId: s.visit_id,
      serviceId: s.service_id,
      serviceName: s.service_name,
      unitPrice: Number(s.unit_price),
      quantity: Number(s.quantity),
      lineTotal: Number(s.line_total),
    });
    servicesByVisit.set(s.visit_id, list);
  }

  const priorStatsRows = db
    .prepare(`
      SELECT
        patient_id,
        MAX(CASE WHEN status != 'ملغى' AND visit_date < ? THEN visit_date END) as last_prior_date,
        SUM(CASE WHEN status != 'ملغى' AND visit_date < ? THEN debt_amount ELSE 0 END) as prior_debt
      FROM visits
      GROUP BY patient_id
    `)
    .all(date, date) as {
    patient_id: string;
    last_prior_date: string | null;
    prior_debt: number | null;
  }[];
  const priorMap = new Map(priorStatsRows.map((r) => [r.patient_id, r]));

  return rows.map((r) => {
    const ps = priorMap.get(r.patient_id);
    const lastPrior = ps?.last_prior_date ?? null;
    const withinControl =
      lastPrior !== null &&
      diffDaysISO(lastPrior, date) <= settings.controlWindowDays &&
      diffDaysISO(lastPrior, date) >= 0;

    return {
      id: r.id,
      queueNumber: r.queue_number,
      sortOrder: r.sort_order,
      patientId: r.patient_id,
      patientName: r.patient_name,
      patientPhone: r.patient_phone,
      patientAge: r.patient_age,
      visitDate: r.visit_date,
      visitTypeCode: r.visit_type_code,
      visitTypeName: r.visit_type_name,
      status: r.status,
      isUrgent: r.is_urgent === 1,
      isControl: r.is_control === 1,
      complaint: r.complaint,
      basePrice: Number(r.base_price),
      actesTotal: Number(r.actes_total),
      totalAmount: Number(r.total_amount),
      paidAmount: Number(r.paid_amount),
      debtAmount: Number(r.debt_amount),
      services: servicesByVisit.get(r.id) ?? [],
      patientPriorDebt: Math.max(0, Number(ps?.prior_debt ?? 0)),
      patientWithinControlWindow: withinControl,
      patientLastVisitDate: lastPrior,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

export function getLiveQueueMetrics(date = getTodayServerISO()): LiveQueueMetrics {
  const db = getDb();
  const settings = getClinicSettings();

  const rows = db
    .prepare(
      "SELECT id, queue_number, status FROM visits WHERE visit_date = ? AND status != 'ملغى' AND is_manual_debt = 0 ORDER BY sort_order ASC, queue_number ASC"
    )
    .all(date) as { id: string; queue_number: number; status: QueueStatus }[];

  const inExam = rows.find((r) => r.status === "داخل الفحص") ?? null;
  const waiting = rows.filter((r) => r.status === "في الانتظار");
  const completed = rows.filter((r) => r.status === "تم الفحص");

  return {
    clinicStatus: settings.clinicStatus,
    todayTotalRegistered: rows.length,
    currentExamQueueNumber: inExam ? inExam.queue_number : null,
    currentExamVisitId: inExam ? inExam.id : null,
    waitingCount: waiting.length,
    completedCount: completed.length,
    estimatedWaitMinutes: waiting.length * settings.avgMinutesPerVisit,
  };
}

export function getPublicPayload(): PublicClinicPayload {
  const today = getTodayServerISO();
  return {
    clinicSettings: getClinicSettings(),
    queueMetrics: getLiveQueueMetrics(today),
    serverDate: today,
  };
}

export function lookupQueueByPhoneOrNumber(query: string): QueueLookupItem[] {
  const today = getTodayServerISO();
  const visits = getVisitsForDate(today).filter((v) => v.status !== "ملغى");
  const settings = getClinicSettings();
  const cleanQ = normalizePhoneDigits(query);
  const asNum = /^\d{1,3}$/.test(query.trim()) ? Number(query.trim()) : null;

  const waitingOrdered = visits.filter((v) => v.status === "في الانتظار");
  const inExam = visits.find((v) => v.status === "داخل الفحص") ?? null;

  const matched = visits.filter((v) => {
    if (asNum !== null && v.queueNumber === asNum) return true;
    const pDigits = normalizePhoneDigits(v.patientPhone);
    return cleanQ.length >= 3 && pDigits.includes(cleanQ);
  });

  return matched.map((v) => {
    let patientsAhead = 0;
    if (v.status === "في الانتظار") {
      const idx = waitingOrdered.findIndex((w) => w.id === v.id);
      patientsAhead = Math.max(0, idx) + (inExam ? 1 : 0);
    }
    return {
      queueNumber: v.queueNumber,
      patientNameMasked: maskPatientName(v.patientName),
      status: v.status,
      visitTypeName: v.visitTypeName,
      isUrgent: v.isUrgent,
      isControl: v.isControl,
      patientsAhead,
      estimatedWaitMinutes: patientsAhead * settings.avgMinutesPerVisit,
    };
  });
}

export function addVisitInDb(
  input: {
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
  },
  actor: StaffSession
): VisitRecord {
  const db = getDb();
  const today = getTodayServerISO();
  assertDayOpen(today);

  const nowIso = new Date().toISOString();
  const isUrgent = Boolean(input.isUrgent) || input.visitTypeCode === "urgence";
  const isControl = Boolean(input.isControl) || input.visitTypeCode === "controle";
  const visitTypeCode = isUrgent ? "urgence" : isControl ? "controle" : "pending";
  const visitTypeName = isUrgent
    ? "حالة مستعجلة"
    : isControl
      ? "مراقبة"
      : "بانتظار تحديد الطبيب";

  db.exec("BEGIN IMMEDIATE;");
  try {
    let patientId = input.patientId?.trim() || "";
    if (patientId) {
      const exists = db
        .prepare("SELECT id FROM patients WHERE id = ?")
        .get(patientId) as { id: string } | undefined;
      if (!exists) patientId = "";
    }

    if (!patientId) {
      const normPhone = normalizePhoneDigits(input.patientPhone);
      if (normPhone.length >= 6) {
        const allPats = db
          .prepare("SELECT id, phone FROM patients")
          .all() as { id: string; phone: string }[];
        const found = allPats.find(
          (p) => normalizePhoneDigits(p.phone) === normPhone
        );
        if (found) patientId = found.id;
      }
    }

    if (!patientId) {
      patientId = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      db.prepare(
        "INSERT INTO patients (id, full_name, phone, age, notes, created_at, updated_at) VALUES (?, ?, ?, ?, '', ?, ?)"
      ).run(
        patientId,
        input.patientName.trim(),
        input.patientPhone.trim(),
        input.patientAge ?? null,
        nowIso,
        nowIso
      );
    } else if (input.patientName.trim()) {
      db.prepare(
        "UPDATE patients SET full_name = ?, phone = ?, age = COALESCE(?, age), updated_at = ? WHERE id = ?"
      ).run(
        input.patientName.trim(),
        input.patientPhone.trim(),
        input.patientAge ?? null,
        nowIso,
        patientId
      );
    }

    const qRow = db
      .prepare(
        "SELECT COALESCE(MAX(queue_number), 0) as max_q, COALESCE(MAX(sort_order), 0) as max_s FROM visits WHERE visit_date = ?"
      )
      .get(today) as { max_q: number; max_s: number };

    const queueNumber = Number(qRow.max_q) + 1;
    let sortOrder = Number(qRow.max_s) + 10;

    if (input.frontOfQueue) {
      const minWaitRow = db
        .prepare(
          "SELECT MIN(sort_order) as min_s FROM visits WHERE visit_date = ? AND status = 'في الانتظار'"
        )
        .get(today) as { min_s: number | null };
      sortOrder =
        minWaitRow.min_s !== null ? Number(minWaitRow.min_s) - 10 : sortOrder;
    }

    const visitId = `vis-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    // New real-world clinic workflow: patient enters queue at 0 دج until Doctor sets visit type, actes & final price inside exam room
    db.prepare(`
      INSERT INTO visits (
        id, queue_number, sort_order, patient_id, visit_date,
        visit_type_code, visit_type_name, status, is_urgent, is_control,
        complaint, base_price, actes_total, total_amount, paid_amount, debt_amount,
        is_manual_debt, recorded_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'في الانتظار', ?, ?, ?, 0, 0, 0, 0, 0, 0, ?, ?, ?)
    `).run(
      visitId,
      queueNumber,
      sortOrder,
      patientId,
      today,
      visitTypeCode,
      visitTypeName,
      isUrgent ? 1 : 0,
      isControl ? 1 : 0,
      (input.complaint ?? "").trim(),
      actor.displayName,
      nowIso,
      nowIso
    );

    db.exec("COMMIT;");
    return getVisitsForDate(today).find((v) => v.id === visitId)!;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function updateVisitStatusInDb(
  visitId: string,
  status: QueueStatus
): void {
  const db = getDb();
  const row = db
    .prepare("SELECT visit_date FROM visits WHERE id = ?")
    .get(visitId) as { visit_date: string } | undefined;
  if (!row) throw new Error("الزيارة غير موجودة.");
  assertDayOpen(row.visit_date);

  const nowIso = new Date().toISOString();
  db.exec("BEGIN IMMEDIATE;");
  try {
    if (status === "داخل الفحص") {
      // Automatically mark any previously in-exam visit as completed
      db.prepare(
        "UPDATE visits SET status = 'تم الفحص', updated_at = ? WHERE visit_date = ? AND status = 'داخل الفحص' AND id != ?"
      ).run(nowIso, row.visit_date, visitId);
    }
    db.prepare(
      "UPDATE visits SET status = ?, updated_at = ? WHERE id = ?"
    ).run(status, nowIso, visitId);
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function callNextPatientInDb(input?: {
  visitTypeCode?: string;
  acteIds?: string[];
  finalAmount?: number;
}): VisitRecord | null {
  const db = getDb();
  const today = getTodayServerISO();
  assertDayOpen(today);
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE;");
  try {
    // 1. Finish whoever is currently inside exam room with Doctor-defined visit type, actes & final price
    const currentRow = db
      .prepare(
        "SELECT id, paid_amount, debt_amount FROM visits WHERE visit_date = ? AND status = 'داخل الفحص' LIMIT 1"
      )
      .get(today) as
      | { id: string; paid_amount: number; debt_amount: number }
      | undefined;

    if (currentRow) {
      let nextStatus: QueueStatus = "تم الفحص";

      if (input && (input.visitTypeCode || input.acteIds || input.finalAmount !== undefined)) {
        const services = getServicesInDb();
        const visitService =
          services.find(
            (s) => s.code === input.visitTypeCode && s.category === "visit"
          ) ??
          services.find((s) => s.code === "consultation") ??
          services[0];

        const chosenActes = Array.isArray(input.acteIds)
          ? services.filter(
              (s) => s.category === "acte" && input.acteIds!.includes(s.id)
            )
          : [];

        const actesSum = chosenActes.reduce((sum, a) => sum + Number(a.price), 0);
        const computedDefault = Number(visitService?.price ?? 0) + actesSum;
        const rawFinal =
          input.finalAmount !== undefined &&
          Number.isFinite(Number(input.finalAmount))
            ? Math.max(0, Math.round(Number(input.finalAmount)))
            : computedDefault;

        const basePrice = Math.max(0, rawFinal - actesSum);
        const actesTotal = rawFinal === 0 ? 0 : Math.min(actesSum, rawFinal);
        const paidRow = db
          .prepare(
            "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?"
          )
          .get(currentRow.id) as { total: number };
        const paidAmount = Number(paidRow.total || 0);
        const debtAmount = Math.max(0, rawFinal - paidAmount);

        db.prepare("DELETE FROM visit_services WHERE visit_id = ?").run(
          currentRow.id
        );
        const insertVs = db.prepare(`
          INSERT INTO visit_services (id, visit_id, service_id, service_name, unit_price, quantity, line_total)
          VALUES (?, ?, ?, ?, ?, 1, ?)
        `);
        for (const acte of chosenActes) {
          insertVs.run(
            `vs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            currentRow.id,
            acte.id,
            acte.nameAr,
            acte.price,
            acte.price
          );
        }

        nextStatus = debtAmount > 0 ? "بانتظار الدفع" : "تم الفحص";

        db.prepare(`
          UPDATE visits
          SET
            visit_type_code = ?,
            visit_type_name = ?,
            is_urgent = ?,
            is_control = ?,
            base_price = ?,
            actes_total = ?,
            total_amount = ?,
            paid_amount = ?,
            debt_amount = ?,
            status = ?,
            updated_at = ?
          WHERE id = ?
        `).run(
          visitService?.code ?? "consultation",
          visitService?.nameAr ?? "فحص عادي",
          visitService?.code === "urgence" ? 1 : 0,
          visitService?.code === "controle" ? 1 : 0,
          basePrice,
          actesTotal,
          rawFinal,
          paidAmount,
          debtAmount,
          nextStatus,
          nowIso,
          currentRow.id
        );
      } else {
        nextStatus = currentRow.debt_amount > 0 ? "بانتظار الدفع" : "تم الفحص";
        db.prepare(
          "UPDATE visits SET status = ?, updated_at = ? WHERE id = ?"
        ).run(nextStatus, nowIso, currentRow.id);
      }
    }

    // 2. Pick top waiting patient by sort_order
    const nextRow = db
      .prepare(
        "SELECT id FROM visits WHERE visit_date = ? AND status = 'في الانتظار' ORDER BY sort_order ASC, queue_number ASC LIMIT 1"
      )
      .get(today) as { id: string } | undefined;

    if (nextRow) {
      db.prepare(
        "UPDATE visits SET status = 'داخل الفحص', updated_at = ? WHERE id = ?"
      ).run(nowIso, nextRow.id);
    }

    db.exec("COMMIT;");
    if (!nextRow) return null;
    return getVisitsForDate(today).find((v) => v.id === nextRow.id) ?? null;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function confirmCheckoutPaymentInDb(
  input: {
    visitId: string;
    paidNow: number;
    note?: string;
  },
  actor: StaffSession
): void {
  const db = getDb();
  const today = getTodayServerISO();
  assertDayOpen(today);

  const row = db
    .prepare(
      "SELECT id, patient_id, total_amount, paid_amount, debt_amount FROM visits WHERE id = ?"
    )
    .get(input.visitId) as
    | {
        id: string;
        patient_id: string;
        total_amount: number;
        paid_amount: number;
        debt_amount: number;
      }
    | undefined;
  if (!row) throw new Error("الزيارة غير موجودة.");

  const remaining = Math.max(0, Number(row.debt_amount || 0));
  const paidNow = Math.max(
    0,
    Math.min(remaining, Math.round(Number(input.paidNow) || 0))
  );
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE;");
  try {
    if (paidNow > 0) {
      db.prepare(`
        INSERT INTO payments (id, visit_id, patient_id, amount, payment_date, payment_type, note, recorded_by, created_at)
        VALUES (?, ?, ?, ?, ?, 'visit_payment', ?, ?, ?)
      `).run(
        `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        row.id,
        row.patient_id,
        paidNow,
        today,
        (input.note ?? "").trim() ||
          (paidNow < remaining
            ? "دفع جزئي عند الخروج (الباقي دين)"
            : "دفع كامل عند الخروج"),
        actor.displayName,
        nowIso
      );
    }

    const totalPaidRow = db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?"
      )
      .get(row.id) as { total: number };
    const newPaid = Number(totalPaidRow.total || 0);
    const newDebt = Math.max(0, Number(row.total_amount || 0) - newPaid);

    db.prepare(`
      UPDATE visits
      SET paid_amount = ?, debt_amount = ?, status = 'تم الفحص', updated_at = ?
      WHERE id = ?
    `).run(newPaid, newDebt, nowIso, row.id);

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function reorderVisitInDb(
  visitId: string,
  direction: "up" | "down" | "front"
): void {
  const db = getDb();
  const row = db
    .prepare("SELECT id, visit_date, sort_order, status FROM visits WHERE id = ?")
    .get(visitId) as
    | { id: string; visit_date: string; sort_order: number; status: QueueStatus }
    | undefined;
  if (!row) throw new Error("الزيارة غير موجودة.");
  assertDayOpen(row.visit_date);
  if (row.status !== "في الانتظار") return;

  const waiting = db
    .prepare(
      "SELECT id, sort_order FROM visits WHERE visit_date = ? AND status = 'في الانتظار' ORDER BY sort_order ASC, queue_number ASC"
    )
    .all(row.visit_date) as { id: string; sort_order: number }[];

  const idx = waiting.findIndex((w) => w.id === visitId);
  if (idx === -1) return;

  const reordered = [...waiting];
  if (direction === "front" && idx > 0) {
    const [item] = reordered.splice(idx, 1);
    reordered.unshift(item);
  } else if (direction === "up" && idx > 0) {
    [reordered[idx - 1], reordered[idx]] = [reordered[idx], reordered[idx - 1]];
  } else if (direction === "down" && idx < reordered.length - 1) {
    [reordered[idx], reordered[idx + 1]] = [reordered[idx + 1], reordered[idx]];
  }

  db.exec("BEGIN IMMEDIATE;");
  try {
    const upd = db.prepare("UPDATE visits SET sort_order = ? WHERE id = ?");
    reordered.forEach((item, i) => {
      upd.run((i + 1) * 10, item.id);
    });
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function updateVisitServicesInDb(
  visitId: string,
  visitTypeCode: string,
  acteIds: string[]
): void {
  const db = getDb();
  const visitRow = db
    .prepare("SELECT visit_date FROM visits WHERE id = ?")
    .get(visitId) as { visit_date: string } | undefined;
  if (!visitRow) throw new Error("الزيارة غير موجودة.");
  assertDayOpen(visitRow.visit_date);

  const services = getServicesInDb();
  const vService =
    services.find((s) => s.code === visitTypeCode && s.category === "visit") ??
    services.find((s) => s.code === "consultation")!;
  const chosenActes = services.filter(
    (s) => s.category === "acte" && acteIds.includes(s.id)
  );

  db.exec("BEGIN IMMEDIATE;");
  try {
    db.prepare(
      "UPDATE visits SET visit_type_code = ?, visit_type_name = ?, is_urgent = ?, is_control = ?, base_price = ? WHERE id = ?"
    ).run(
      vService.code,
      vService.nameAr,
      vService.code === "urgence" ? 1 : 0,
      vService.code === "controle" ? 1 : 0,
      vService.price,
      visitId
    );
    db.prepare("DELETE FROM visit_services WHERE visit_id = ?").run(visitId);
    const ins = db.prepare(
      "INSERT INTO visit_services (id, visit_id, service_id, service_name, unit_price, quantity, line_total) VALUES (?, ?, ?, ?, ?, 1, ?)"
    );
    for (const a of chosenActes) {
      ins.run(
        `vs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        visitId,
        a.id,
        a.nameAr,
        a.price,
        a.price
      );
    }
    recalcVisitFinancials(db, visitId);
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function deleteVisitInDb(visitId: string): void {
  const db = getDb();
  const row = db
    .prepare("SELECT visit_date, is_manual_debt FROM visits WHERE id = ?")
    .get(visitId) as { visit_date: string; is_manual_debt: number } | undefined;
  if (!row) return;
  if (row.is_manual_debt === 1) {
    throw new Error(
      "لا يمكن حذف الدين نهائياً؛ يتم إقفال الدين فقط عبر تسجيل تسديده."
    );
  }
  assertDayOpen(row.visit_date);
  db.prepare("DELETE FROM visits WHERE id = ?").run(visitId);
}

export function archiveVisitFromQueueInDb(visitId: string): void {
  const db = getDb();
  const row = db
    .prepare("SELECT id, status, is_manual_debt FROM visits WHERE id = ?")
    .get(visitId) as
    | { id: string; status: QueueStatus; is_manual_debt: number }
    | undefined;
  if (!row) throw new Error("الزيارة غير موجودة.");
  if (row.is_manual_debt === 1) {
    throw new Error("لا يمكن أرشفة سجل دين من الطابور.");
  }
  if (row.status === "داخل الفحص" || row.status === "بانتظار الدفع") {
    throw new Error(
      "لا يمكن إزالة مريض ما زال «داخل الفحص» أو «بانتظار الدفع». أنهِ الفحص والتحصيل أولاً."
    );
  }
  // Safe soft archive: NEVER deletes payments or financial records!
  db.prepare(
    "UPDATE visits SET hidden_from_queue = 1, updated_at = ? WHERE id = ?"
  ).run(new Date().toISOString(), visitId);
}

export function clearFinishedFromQueueInDb(
  date = getTodayServerISO()
): { archivedCount: number } {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const res = db
    .prepare(`
      UPDATE visits
      SET hidden_from_queue = 1, updated_at = ?
      WHERE visit_date = ?
        AND is_manual_debt = 0
        AND hidden_from_queue = 0
        AND status IN ('تم الفحص', 'غائب', 'ملغى')
    `)
    .run(nowIso, date);
  return { archivedCount: Number(res.changes || 0) };
}

// =========================================================================
// Payments & Debts (Crédit / Reste à payer)
// =========================================================================
export function recordPaymentInDb(
  input: {
    visitId: string;
    amount: number;
    note?: string;
    forceType?: "visit_payment" | "debt_repayment";
  },
  actor: StaffSession
): void {
  const db = getDb();
  const today = getTodayServerISO();
  assertDayOpen(today);

  const visitRow = db
    .prepare(
      "SELECT id, patient_id, visit_date, total_amount, paid_amount, debt_amount FROM visits WHERE id = ?"
    )
    .get(input.visitId) as
    | {
        id: string;
        patient_id: string;
        visit_date: string;
        total_amount: number;
        paid_amount: number;
        debt_amount: number;
      }
    | undefined;
  if (!visitRow) throw new Error("الزيارة غير موجودة.");

  const amt = Math.round(Number(input.amount) || 0);
  if (amt <= 0) throw new Error("يجب أن يكون المبلغ أكبر من 0 دج.");
  const clampedAmt = Math.min(amt, Math.max(0, Number(visitRow.debt_amount)));
  if (clampedAmt <= 0) throw new Error("لا يوجد دين متبقٍ لهذه الزيارة.");

  const paymentType: "visit_payment" | "debt_repayment" =
    input.forceType ??
    (visitRow.visit_date < today ? "debt_repayment" : "visit_payment");

  db.exec("BEGIN IMMEDIATE;");
  try {
    db.prepare(`
      INSERT INTO payments (id, visit_id, patient_id, amount, payment_date, payment_type, note, recorded_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      visitRow.id,
      visitRow.patient_id,
      clampedAmt,
      today,
      paymentType,
      (input.note ?? "").trim() ||
        (paymentType === "debt_repayment" ? "تسديد دين قديم" : "دفع زيارة"),
      actor.displayName,
      new Date().toISOString()
    );
    recalcVisitFinancials(db, visitRow.id);
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function addDebtInDb(
  input: {
    patientId?: string;
    patientName: string;
    patientPhone: string;
    amount: number;
    note?: string;
    dueDate?: string;
    paidImmediately?: boolean;
  },
  actor: StaffSession
): DebtItem {
  const db = getDb();
  const today = getTodayServerISO();
  const amount = Math.round(Number(input.amount) || 0);
  if (amount <= 0) throw new Error("يجب أن يكون مبلغ الدين أكبر من 0 دج.");

  const patientName = input.patientName.trim();
  const patientPhone = input.patientPhone.trim();
  if (!patientName || !patientPhone) {
    throw new Error("اسم المريض الكامل ورقم الهاتف مطلوبان.");
  }

  const paidImmediately = Boolean(input.paidImmediately);
  if (paidImmediately) {
    assertDayOpen(today);
  }

  const dueDate =
    input.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)
      ? input.dueDate
      : today;
  const reasonNote = (input.note ?? "").trim() || "دين مسجل يدوياً";
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE;");
  try {
    let patientId = input.patientId?.trim() || "";
    if (patientId) {
      const exists = db
        .prepare("SELECT id FROM patients WHERE id = ?")
        .get(patientId) as { id: string } | undefined;
      if (!exists) patientId = "";
    }

    if (!patientId) {
      const normPhone = normalizePhoneDigits(patientPhone);
      if (normPhone.length >= 6) {
        const allPats = db
          .prepare("SELECT id, phone FROM patients")
          .all() as { id: string; phone: string }[];
        const found = allPats.find(
          (p) => normalizePhoneDigits(p.phone) === normPhone
        );
        if (found) patientId = found.id;
      }
    }

    if (!patientId) {
      patientId = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      db.prepare(
        "INSERT INTO patients (id, full_name, phone, age, notes, created_at, updated_at) VALUES (?, ?, ?, NULL, '', ?, ?)"
      ).run(patientId, patientName, patientPhone, nowIso, nowIso);
    } else {
      db.prepare(
        "UPDATE patients SET full_name = ?, phone = ?, updated_at = ? WHERE id = ?"
      ).run(patientName, patientPhone, nowIso, patientId);
    }

    const visitId = `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const paidAmount = paidImmediately ? amount : 0;
    const debtAmount = paidImmediately ? 0 : amount;

    db.prepare(`
      INSERT INTO visits (
        id, queue_number, sort_order, patient_id, visit_date,
        visit_type_code, visit_type_name, status, is_urgent, is_control,
        complaint, base_price, actes_total, total_amount, paid_amount, debt_amount,
        is_manual_debt, recorded_by, created_at, updated_at
      ) VALUES (?, 0, 99999, ?, ?, 'manual_debt', 'دين مسجل', 'دين مسجل', 0, 0, ?, ?, 0, ?, ?, ?, 1, ?, ?, ?)
    `).run(
      visitId,
      patientId,
      dueDate,
      reasonNote,
      amount,
      amount,
      paidAmount,
      debtAmount,
      actor.displayName,
      nowIso,
      nowIso
    );

    if (paidImmediately) {
      db.prepare(`
        INSERT INTO payments (id, visit_id, patient_id, amount, payment_date, payment_type, note, recorded_by, created_at)
        VALUES (?, ?, ?, ?, ?, 'debt_repayment', ?, ?, ?)
      `).run(
        `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        visitId,
        patientId,
        amount,
        today,
        `تم الدفع مباشرة — ${reasonNote}`,
        actor.displayName,
        nowIso
      );
    }

    db.exec("COMMIT;");
    const all = paidImmediately ? getSettledDebtsInDb() : getPatientDebtsInDb().flatMap((g) => g.unpaidVisits);
    return all.find((x) => x.visitId === visitId)!;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function updateDebtMetaInDb(input: {
  visitId: string;
  patientPhone: string;
  note: string;
}): void {
  const db = getDb();
  const row = db
    .prepare("SELECT id, patient_id FROM visits WHERE id = ?")
    .get(input.visitId) as { id: string; patient_id: string } | undefined;
  if (!row) throw new Error("سجل الدين غير موجود.");
  const nowIso = new Date().toISOString();
  const cleanPhone = input.patientPhone.trim();
  const cleanNote = input.note.trim();

  db.exec("BEGIN IMMEDIATE;");
  try {
    db.prepare("UPDATE visits SET complaint = ?, updated_at = ? WHERE id = ?").run(
      cleanNote,
      nowIso,
      row.id
    );
    if (cleanPhone) {
      db.prepare(
        "UPDATE patients SET phone = ?, updated_at = ? WHERE id = ?"
      ).run(cleanPhone, nowIso, row.patient_id);
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

function loadDebtItemsByCondition(settled: boolean): DebtItem[] {
  const db = getDb();
  const sql = settled
    ? `
      SELECT
        v.id as visit_id,
        v.patient_id,
        p.full_name as patient_name,
        p.phone as patient_phone,
        v.visit_date,
        v.visit_type_name,
        v.complaint,
        v.is_manual_debt,
        v.recorded_by,
        v.total_amount,
        v.paid_amount,
        v.debt_amount
      FROM visits v
      JOIN patients p ON p.id = v.patient_id
      WHERE v.status != 'ملغى'
        AND v.total_amount > 0
        AND v.debt_amount = 0
        AND (
          v.is_manual_debt = 1
          OR EXISTS (
            SELECT 1 FROM payments pay
            WHERE pay.visit_id = v.id AND pay.payment_type = 'debt_repayment'
          )
        )
      ORDER BY v.updated_at DESC, v.visit_date DESC
    `
    : `
      SELECT
        v.id as visit_id,
        v.patient_id,
        p.full_name as patient_name,
        p.phone as patient_phone,
        v.visit_date,
        v.visit_type_name,
        v.complaint,
        v.is_manual_debt,
        v.recorded_by,
        v.total_amount,
        v.paid_amount,
        v.debt_amount
      FROM visits v
      JOIN patients p ON p.id = v.patient_id
      WHERE v.status NOT IN ('ملغى', 'بانتظار الدفع', 'غائب') AND v.debt_amount > 0
      ORDER BY v.visit_date DESC, v.created_at DESC
    `;

  const rows = db.prepare(sql).all() as {
    visit_id: string;
    patient_id: string;
    patient_name: string;
    patient_phone: string;
    visit_date: string;
    visit_type_name: string;
    complaint: string;
    is_manual_debt: number;
    recorded_by: string;
    total_amount: number;
    paid_amount: number;
    debt_amount: number;
  }[];

  const vsRows = db
    .prepare("SELECT visit_id, service_name FROM visit_services")
    .all() as { visit_id: string; service_name: string }[];
  const vsMap = new Map<string, string[]>();
  for (const r of vsRows) {
    const arr = vsMap.get(r.visit_id) ?? [];
    arr.push(r.service_name);
    vsMap.set(r.visit_id, arr);
  }

  const payRows = db
    .prepare(`
      SELECT pay.*, p.full_name as patient_name
      FROM payments pay
      JOIN patients p ON p.id = pay.patient_id
      ORDER BY pay.payment_date DESC, pay.created_at DESC
    `)
    .all() as {
    id: string;
    visit_id: string;
    patient_id: string;
    patient_name: string;
    amount: number;
    payment_date: string;
    payment_type: "visit_payment" | "debt_repayment";
    note: string;
    recorded_by: string;
    created_at: string;
  }[];

  const payMap = new Map<string, PaymentRecord[]>();
  for (const p of payRows) {
    const arr = payMap.get(p.visit_id) ?? [];
    arr.push({
      id: p.id,
      visitId: p.visit_id,
      patientId: p.patient_id,
      patientName: p.patient_name,
      amount: Number(p.amount),
      paymentDate: p.payment_date,
      paymentType: p.payment_type,
      note: p.note,
      recordedBy: p.recorded_by,
      createdAt: p.created_at,
    });
    payMap.set(p.visit_id, arr);
  }

  return rows.map((r) => {
    const extras = vsMap.get(r.visit_id) ?? [];
    const payments = payMap.get(r.visit_id) ?? [];
    const fallbackRecorder =
      r.recorded_by?.trim() ||
      payments[payments.length - 1]?.recordedBy ||
      "أمينة بن علي (السكرتيرة)";
    const isManual = Number(r.is_manual_debt) === 1;
    const summary = isManual
      ? r.complaint?.trim() || "دين مسجل يدوياً"
      : [r.visit_type_name, ...extras].join(" + ");

    return {
      visitId: r.visit_id,
      patientId: r.patient_id,
      patientName: r.patient_name,
      patientPhone: r.patient_phone,
      visitDate: r.visit_date,
      visitTypeName: r.visit_type_name,
      complaint: r.complaint || "",
      isManualDebt: isManual,
      isSettled: settled,
      recordedBy: fallbackRecorder,
      totalAmount: Number(r.total_amount),
      paidAmount: Number(r.paid_amount),
      debtAmount: Number(r.debt_amount),
      servicesSummary: summary,
      payments,
    };
  });
}

export function getPatientDebtsInDb(): PatientDebtGroup[] {
  const items = loadDebtItemsByCondition(false);
  const groupMap = new Map<string, PatientDebtGroup>();
  for (const item of items) {
    const existing = groupMap.get(item.patientId);
    if (existing) {
      existing.totalDebt += item.debtAmount;
      existing.unpaidVisits.push(item);
    } else {
      groupMap.set(item.patientId, {
        patientId: item.patientId,
        patientName: item.patientName,
        patientPhone: item.patientPhone,
        totalDebt: item.debtAmount,
        unpaidVisits: [item],
      });
    }
  }

  return Array.from(groupMap.values()).sort(
    (a, b) => b.totalDebt - a.totalDebt
  );
}

export function getSettledDebtsInDb(): DebtItem[] {
  return loadDebtItemsByCondition(true);
}

// =========================================================================
// Daily Cash Register Closing (Clôture de caisse)
// =========================================================================
export function getDailyClosingSummary(
  date = getTodayServerISO()
): DailyClosingSummary {
  const db = getDb();

  const closingRow = db
    .prepare("SELECT * FROM daily_closings WHERE closing_date = ?")
    .get(date) as
    | {
        id: string;
        closing_date: string;
        completed_visits_count: number;
        total_billed_today: number;
        new_debts_today: number;
        old_debt_repayments_today: number;
        expected_cash: number;
        actual_cash: number;
        variance: number;
        note: string;
        closed_by: string;
        closed_at: string;
      }
    | undefined;

  const closingRecord: DailyClosingRecord | null = closingRow
    ? {
        id: closingRow.id,
        closingDate: closingRow.closing_date,
        completedVisitsCount: closingRow.completed_visits_count,
        totalBilledToday: Number(closingRow.total_billed_today),
        newDebtsToday: Number(closingRow.new_debts_today),
        oldDebtRepaymentsToday: Number(closingRow.old_debt_repayments_today),
        expectedCash: Number(closingRow.expected_cash),
        actualCash: Number(closingRow.actual_cash),
        variance: Number(closingRow.variance),
        note: closingRow.note,
        closedBy: closingRow.closed_by,
        closedAt: closingRow.closed_at,
      }
    : null;

  const completedStats = db
    .prepare(`
      SELECT
        COUNT(*) as cnt,
        COALESCE(SUM(total_amount), 0) as total_billed,
        COALESCE(SUM(debt_amount), 0) as new_debts
      FROM visits
      WHERE visit_date = ? AND status = 'تم الفحص'
    `)
    .get(date) as { cnt: number; total_billed: number; new_debts: number };

  const waitingRow = db
    .prepare(
      "SELECT COUNT(*) as cnt FROM visits WHERE visit_date = ? AND status IN ('في الانتظار', 'داخل الفحص')"
    )
    .get(date) as { cnt: number };

  const oldDebtPaidRow = db
    .prepare(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM payments
      WHERE payment_date = ? AND payment_type = 'debt_repayment'
    `)
    .get(date) as { total: number };

  const paymentsRows = db
    .prepare(`
      SELECT pay.*, p.full_name as patient_name
      FROM payments pay
      JOIN patients p ON p.id = pay.patient_id
      WHERE pay.payment_date = ?
      ORDER BY pay.created_at DESC
    `)
    .all(date) as {
    id: string;
    visit_id: string;
    patient_id: string;
    patient_name: string;
    amount: number;
    payment_date: string;
    payment_type: "visit_payment" | "debt_repayment";
    note: string;
    recorded_by: string;
    created_at: string;
  }[];

  const totalBilledToday = Number(completedStats.total_billed || 0);
  const newDebtsToday = Number(completedStats.new_debts || 0);
  const oldDebtRepaymentsToday = Number(oldDebtPaidRow.total || 0);
  const expectedCash =
    totalBilledToday - newDebtsToday + oldDebtRepaymentsToday;

  return {
    date,
    isClosed: Boolean(closingRecord),
    closingRecord,
    completedVisitsCount: Number(completedStats.cnt || 0),
    waitingVisitsCount: Number(waitingRow.cnt || 0),
    totalBilledToday,
    newDebtsToday,
    oldDebtRepaymentsToday,
    expectedCash,
    todayPayments: paymentsRows.map((p) => ({
      id: p.id,
      visitId: p.visit_id,
      patientId: p.patient_id,
      patientName: p.patient_name,
      amount: Number(p.amount),
      paymentDate: p.payment_date,
      paymentType: p.payment_type,
      note: p.note,
      recordedBy: p.recorded_by,
      createdAt: p.created_at,
    })),
  };
}

export function closeDailyRegisterInDb(
  date: string,
  actualCash: number,
  note: string,
  actor: StaffSession
): DailyClosingRecord {
  const db = getDb();
  assertDayOpen(date);
  const summary = getDailyClosingSummary(date);
  const safeActual = Math.max(0, Math.round(Number(actualCash) || 0));
  const variance = safeActual - summary.expectedCash;
  const id = `cls-${date}`;
  const closedAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO daily_closings (
      id, closing_date, completed_visits_count, total_billed_today,
      new_debts_today, old_debt_repayments_today, expected_cash,
      actual_cash, variance, note, closed_by, closed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    date,
    summary.completedVisitsCount,
    summary.totalBilledToday,
    summary.newDebtsToday,
    summary.oldDebtRepaymentsToday,
    summary.expectedCash,
    safeActual,
    variance,
    note.trim(),
    actor.displayName,
    closedAt
  );

  return {
    id,
    closingDate: date,
    completedVisitsCount: summary.completedVisitsCount,
    totalBilledToday: summary.totalBilledToday,
    newDebtsToday: summary.newDebtsToday,
    oldDebtRepaymentsToday: summary.oldDebtRepaymentsToday,
    expectedCash: summary.expectedCash,
    actualCash: safeActual,
    variance,
    note: note.trim(),
    closedBy: actor.displayName,
    closedAt,
  };
}

export function getDailyClosingsHistory(): DailyClosingRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM daily_closings ORDER BY closing_date DESC LIMIT 30")
    .all() as {
    id: string;
    closing_date: string;
    completed_visits_count: number;
    total_billed_today: number;
    new_debts_today: number;
    old_debt_repayments_today: number;
    expected_cash: number;
    actual_cash: number;
    variance: number;
    note: string;
    closed_by: string;
    closed_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    closingDate: r.closing_date,
    completedVisitsCount: r.completed_visits_count,
    totalBilledToday: Number(r.total_billed_today),
    newDebtsToday: Number(r.new_debts_today),
    oldDebtRepaymentsToday: Number(r.old_debt_repayments_today),
    expectedCash: Number(r.expected_cash),
    actualCash: Number(r.actual_cash),
    variance: Number(r.variance),
    note: r.note,
    closedBy: r.closed_by,
    closedAt: r.closed_at,
  }));
}

// =========================================================================
// Expenses & Monthly Net Profit Report (DOCTOR ONLY)
// =========================================================================
export function addExpenseInDb(
  input: {
    title: string;
    expenseType: ExpenseType;
    category: string;
    amount: number;
    expenseDate: string;
    note?: string;
  },
  actor: StaffSession
): ExpenseRecord {
  const db = getDb();
  const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const date = input.expenseDate || getTodayServerISO();
  const monthKey = date.slice(0, 7);
  const amount = Math.max(0, Math.round(Number(input.amount) || 0));
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO expenses (id, title, expense_type, category, amount, expense_date, month_key, note, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.title.trim(),
    input.expenseType,
    input.category.trim(),
    amount,
    date,
    monthKey,
    (input.note ?? "").trim(),
    actor.displayName,
    createdAt
  );

  return {
    id,
    title: input.title.trim(),
    expenseType: input.expenseType,
    category: input.category.trim(),
    amount,
    expenseDate: date,
    monthKey,
    note: (input.note ?? "").trim(),
    createdBy: actor.displayName,
    createdAt,
  };
}

export function deleteExpenseInDb(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
}

export function addComparisonMonthInDb(monthKey: string): string {
  const db = getDb();
  const clean = monthKey.trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(clean)) {
    throw new Error("صيغة الشهر أو السنة غير صالحة.");
  }
  const existing = db
    .prepare("SELECT month_key FROM comparison_months WHERE month_key = ?")
    .get(clean) as { month_key: string } | undefined;
  if (existing) {
    throw new Error(`الشهر «${formatMonthLabelDZ(clean)}» مضاف بالفعل في المقارنة.`);
  }
  db.prepare(
    "INSERT INTO comparison_months (month_key, created_at) VALUES (?, ?)"
  ).run(clean, new Date().toISOString());
  return clean;
}

export function removeComparisonMonthInDb(monthKey: string): void {
  const db = getDb();
  db.prepare("DELETE FROM comparison_months WHERE month_key = ?").run(
    monthKey.trim()
  );
}

export type FinanceResetScope =
  | "income"
  | "debts"
  | "expenses"
  | "profit"
  | "chart_previous"
  | "chart_all";

function zeroPaymentsForMonth(db: DatabaseSync, monthKey: string): void {
  const visitRows = db
    .prepare(
      "SELECT DISTINCT visit_id FROM payments WHERE substr(payment_date, 1, 7) = ?"
    )
    .all(monthKey) as { visit_id: string }[];

  db.prepare("DELETE FROM payments WHERE substr(payment_date, 1, 7) = ?").run(
    monthKey
  );

  for (const row of visitRows) {
    const v = db
      .prepare("SELECT visit_date FROM visits WHERE id = ?")
      .get(row.visit_id) as { visit_date: string } | undefined;
    if (!v) continue;

    if (v.visit_date.slice(0, 7) === monthKey) {
      db.prepare("DELETE FROM visit_services WHERE visit_id = ?").run(
        row.visit_id
      );
      db.prepare(`
        UPDATE visits
        SET base_price = 0, actes_total = 0, total_amount = 0, paid_amount = 0, debt_amount = 0, updated_at = ?
        WHERE id = ?
      `).run(new Date().toISOString(), row.visit_id);
    } else {
      const paidRow = db
        .prepare(
          "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?"
        )
        .get(row.visit_id) as { total: number };
      const newPaid = Number(paidRow.total || 0);
      db.prepare(`
        UPDATE visits
        SET paid_amount = ?, total_amount = ?, debt_amount = 0, updated_at = ?
        WHERE id = ?
      `).run(newPaid, newPaid, new Date().toISOString(), row.visit_id);
    }
  }
}

export function resetFinanceDataInDb(input: {
  scope: FinanceResetScope;
  monthKey: string;
}): void {
  const db = getDb();
  const safeMonth = /^\d{4}-\d{2}$/.test(input.monthKey)
    ? input.monthKey
    : getTodayServerISO().slice(0, 7);
  const nowIso = new Date().toISOString();

  db.exec("BEGIN IMMEDIATE;");
  try {
    switch (input.scope) {
      case "income": {
        zeroPaymentsForMonth(db, safeMonth);
        break;
      }
      case "expenses": {
        db.prepare("DELETE FROM expenses WHERE month_key = ?").run(safeMonth);
        break;
      }
      case "profit": {
        zeroPaymentsForMonth(db, safeMonth);
        db.prepare("DELETE FROM expenses WHERE month_key = ?").run(safeMonth);
        break;
      }
      case "debts": {
        db.prepare(`
          UPDATE visits
          SET
            debt_amount = 0,
            total_amount = paid_amount,
            base_price = CASE WHEN paid_amount > actes_total THEN paid_amount - actes_total ELSE 0 END,
            actes_total = CASE WHEN paid_amount < actes_total THEN paid_amount ELSE actes_total END,
            status = CASE WHEN is_manual_debt = 1 THEN 'ملغى' ELSE status END,
            updated_at = ?
          WHERE status != 'ملغى' AND debt_amount > 0
        `).run(nowIso);
        break;
      }
      case "chart_previous": {
        const compRows = db
          .prepare("SELECT month_key FROM comparison_months WHERE month_key != ?")
          .all(safeMonth) as { month_key: string }[];
        for (const row of compRows) {
          zeroPaymentsForMonth(db, row.month_key);
          db.prepare("DELETE FROM expenses WHERE month_key = ?").run(
            row.month_key
          );
          db.prepare("DELETE FROM comparison_months WHERE month_key = ?").run(
            row.month_key
          );
        }
        break;
      }
      case "chart_all": {
        const compRows = db
          .prepare("SELECT month_key FROM comparison_months")
          .all() as { month_key: string }[];
        for (const row of compRows) {
          zeroPaymentsForMonth(db, row.month_key);
          db.prepare("DELETE FROM expenses WHERE month_key = ?").run(
            row.month_key
          );
        }
        db.prepare("DELETE FROM comparison_months").run();
        break;
      }
      default:
        throw new Error("نطاق التصفير غير صالح.");
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function getMonthlyFinanceReport(
  monthKey = getTodayServerISO().slice(0, 7)
): MonthlyFinanceReport {
  const db = getDb();

  const payRow = db
    .prepare(`
      SELECT
        COALESCE(SUM(amount), 0) as total_cash,
        COALESCE(SUM(CASE WHEN payment_type = 'visit_payment' THEN amount ELSE 0 END), 0) as visit_cash,
        COALESCE(SUM(CASE WHEN payment_type = 'debt_repayment' THEN amount ELSE 0 END), 0) as debt_cash
      FROM payments
      WHERE substr(payment_date, 1, 7) = ?
    `)
    .get(monthKey) as {
    total_cash: number;
    visit_cash: number;
    debt_cash: number;
  };

  const debtRow = db
    .prepare(
      "SELECT COALESCE(SUM(debt_amount), 0) as total FROM visits WHERE status != 'ملغى' AND debt_amount > 0"
    )
    .get() as { total: number };

  const expenseRows = db
    .prepare(
      "SELECT * FROM expenses WHERE month_key = ? ORDER BY expense_date DESC, created_at DESC"
    )
    .all(monthKey) as {
    id: string;
    title: string;
    expense_type: ExpenseType;
    category: string;
    amount: number;
    expense_date: string;
    month_key: string;
    note: string;
    created_by: string;
    created_at: string;
  }[];

  const fixedExpensesTotal = expenseRows
    .filter((e) => e.expense_type === "fixed")
    .reduce((s, e) => s + Number(e.amount), 0);
  const variableExpensesTotal = expenseRows
    .filter((e) => e.expense_type === "variable")
    .reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = fixedExpensesTotal + variableExpensesTotal;
  const totalCashCollected = Number(payRow.total_cash || 0);
  const netProfit = totalCashCollected - totalExpenses;

  // Build chart ONLY from months saved in comparison_months (real SQLite data, sorted chronologically!)
  const compMonths = db
    .prepare("SELECT month_key FROM comparison_months ORDER BY month_key ASC")
    .all() as { month_key: string }[];

  const monthlySeries: MonthlyChartPoint[] = compMonths.map((row) => {
    const mk = row.month_key;
    const pSum = db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as s FROM payments WHERE substr(payment_date, 1, 7) = ?"
      )
      .get(mk) as { s: number };
    const eSum = db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as s FROM expenses WHERE month_key = ?"
      )
      .get(mk) as { s: number };
    const vCnt = db
      .prepare(
        "SELECT COUNT(*) as c FROM visits WHERE substr(visit_date, 1, 7) = ? AND status != 'ملغى' AND is_manual_debt = 0"
      )
      .get(mk) as { c: number };
    const inc = Number(pSum.s || 0);
    const exp = Number(eSum.s || 0);
    return {
      monthKey: mk,
      monthLabel: formatMonthLabelDZ(mk),
      incomeCash: inc,
      expensesTotal: exp,
      netProfit: inc - exp,
      visitsCount: Number(vCnt.c || 0),
    };
  });

  return {
    monthKey,
    totalCashCollected,
    visitCashCollected: Number(payRow.visit_cash || 0),
    debtRepaymentsCollected: Number(payRow.debt_cash || 0),
    outstandingDebtsTotal: Number(debtRow.total || 0),
    totalExpenses,
    fixedExpensesTotal,
    variableExpensesTotal,
    netProfit,
    expenses: expenseRows.map((e) => ({
      id: e.id,
      title: e.title,
      expenseType: e.expense_type,
      category: e.category,
      amount: Number(e.amount),
      expenseDate: e.expense_date,
      monthKey: e.month_key,
      note: e.note,
      createdBy: e.created_by,
      createdAt: e.created_at,
    })),
    monthlySeries,
  };
}
