import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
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
  DEFAULT_CLINIC_SETTINGS,
  DEFAULT_FINANCIAL_OVERRIDES,
  DEFAULT_QUEUE_OVERRIDES,
  getInitialAppointments,
  getInitialExpenses,
  getInitialIncomes,
  getInitialInventory,
  getInitialPatients,
  getInitialPrescriptions,
  getVisitPriceFromSettings,
  HISTORICAL_MONTHS,
  SVG_XRAY_AFTER,
  SVG_XRAY_BEFORE,
} from "./seed-data";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "ortho-clinic-data")
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "orthopedic-clinic.sqlite");
const TOKEN_SECRET =
  process.env.ORTHO_AUTH_SECRET || "ortho-clinic-mansour-hmac-secret-2026";

declare global {
  // eslint-disable-next-line no-var
  var __orthoSqliteDb: DatabaseSync | undefined;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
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

export function verifySessionToken(token?: string | null): StaffSession | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    return JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as StaffSession;
  } catch {
    return null;
  }
}

function getTodayServerISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDb(): DatabaseSync {
  if (globalThis.__orthoSqliteDb) {
    return globalThis.__orthoSqliteDb;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS staff_users (
      uid TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      serial_number TEXT NOT NULL,
      queue_number INTEGER NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      status TEXT NOT NULL,
      paid INTEGER NOT NULL,
      fee REAL NOT NULL,
      patient_phone TEXT NOT NULL,
      created_at TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS prescriptions (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      patient_phone TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS incomes (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS historical_months (
      month_key TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clinic_config (
      key TEXT PRIMARY KEY,
      json_value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY,
      quantity INTEGER NOT NULL,
      min_threshold INTEGER NOT NULL,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clinic_meta (
      key TEXT PRIMARY KEY,
      int_value INTEGER NOT NULL
    );
  `);

  const seededRow = db
    .prepare("SELECT int_value FROM clinic_meta WHERE key = 'seeded'")
    .get() as { int_value: number } | undefined;

  if (!seededRow) {
    const today = getTodayServerISO();
    const ym = today.slice(0, 7);

    db.exec("BEGIN IMMEDIATE;");
    try {
      // Seed Staff Accounts (Doctor + Secretary)
      const staffAccounts: {
        uid: string;
        email: string;
        password: string;
        displayName: string;
        role: StaffRole;
      }[] = [
        {
          uid: "staff-doctor-1",
          email: "doctor@ortho-clinic.sa",
          password: "Doctor@2026",
          displayName: "د. طارق المنصور",
          role: "doctor",
        },
        {
          uid: "staff-sec-1",
          email: "reception@ortho-clinic.sa",
          password: "Staff@2026",
          displayName: "أ. خالد السالم (الاستقبال)",
          role: "secretary",
        },
      ];

      const insertStaff = db.prepare(`
        INSERT OR REPLACE INTO staff_users (uid, email, password_hash, salt, display_name, role, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const acc of staffAccounts) {
        const salt = crypto.randomBytes(16).toString("hex");
        const hash = hashPassword(acc.password, salt);
        insertStaff.run(
          acc.uid,
          acc.email,
          hash,
          salt,
          acc.displayName,
          acc.role,
          new Date().toISOString()
        );
      }

      const insertPat = db.prepare(`
        INSERT OR REPLACE INTO patients (id, phone, updated_at, payload_json)
        VALUES (?, ?, ?, ?)
      `);
      for (const pat of getInitialPatients()) {
        insertPat.run(pat.id, pat.phone, pat.updatedAt, JSON.stringify(pat));
      }

      const insertApt = db.prepare(`
        INSERT OR REPLACE INTO appointments
        (id, serial_number, queue_number, date, time, status, paid, fee, patient_phone, created_at, payload_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const rawApt of getInitialAppointments()) {
        const apt: Appointment = { ...rawApt, date: today };
        insertApt.run(
          apt.id,
          apt.serialNumber,
          apt.queueNumber,
          apt.date,
          apt.time,
          apt.status,
          apt.paid ? 1 : 0,
          apt.fee,
          apt.patientPhone,
          apt.createdAt,
          JSON.stringify(apt)
        );
      }

      const insertRx = db.prepare(`
        INSERT OR REPLACE INTO prescriptions (id, patient_id, patient_phone, issued_at, payload_json)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const rx of getInitialPrescriptions()) {
        insertRx.run(
          rx.id,
          rx.patientId,
          rx.patientPhone,
          rx.issuedAt,
          JSON.stringify(rx)
        );
      }

      const insertExp = db.prepare(`
        INSERT OR REPLACE INTO expenses (id, category, amount, date, payload_json)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const rawExp of getInitialExpenses()) {
        const exp: ClinicExpense = {
          ...rawExp,
          date: `${ym}-${rawExp.date.slice(-2)}`,
        };
        insertExp.run(
          exp.id,
          exp.category,
          exp.amount,
          exp.date,
          JSON.stringify(exp)
        );
      }

      const insertInv = db.prepare(`
        INSERT OR REPLACE INTO inventory (id, quantity, min_threshold, payload_json)
        VALUES (?, ?, ?, ?)
      `);
      for (const inv of getInitialInventory()) {
        insertInv.run(
          inv.id,
          inv.quantity,
          inv.minThreshold,
          JSON.stringify(inv)
        );
      }

      const insertMeta = db.prepare(
        "INSERT OR REPLACE INTO clinic_meta (key, int_value) VALUES (?, ?)"
      );
      insertMeta.run("nextQueueCounter", 17);
      insertMeta.run("nextSerialCounter", 817);
      insertMeta.run("seeded", 1);

      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  }

  // Safe migration for new config, incomes, and historical_months tables on existing DBs
  const hasSettings = db
    .prepare("SELECT key FROM clinic_config WHERE key = 'clinicSettings'")
    .get() as { key: string } | undefined;
  if (!hasSettings) {
    const insertCfg = db.prepare(
      "INSERT OR IGNORE INTO clinic_config (key, json_value) VALUES (?, ?)"
    );
    insertCfg.run("clinicSettings", JSON.stringify(DEFAULT_CLINIC_SETTINGS));
    insertCfg.run("queueOverrides", JSON.stringify(DEFAULT_QUEUE_OVERRIDES));
    insertCfg.run(
      "financialOverrides",
      JSON.stringify(DEFAULT_FINANCIAL_OVERRIDES)
    );
  }

  const hasIncomesSeed = db
    .prepare("SELECT int_value FROM clinic_meta WHERE key = 'incomesSeeded'")
    .get() as { int_value: number } | undefined;
  if (!hasIncomesSeed) {
    const insertInc = db.prepare(
      "INSERT OR IGNORE INTO incomes (id, category, amount, date, payload_json) VALUES (?, ?, ?, ?, ?)"
    );
    for (const inc of getInitialIncomes()) {
      insertInc.run(
        inc.id,
        inc.category,
        inc.amount,
        inc.date,
        JSON.stringify(inc)
      );
    }
    db.prepare(
      "INSERT OR REPLACE INTO clinic_meta (key, int_value) VALUES ('incomesSeeded', 1)"
    ).run();
  }

  const hasHistSeed = db
    .prepare("SELECT int_value FROM clinic_meta WHERE key = 'histSeeded'")
    .get() as { int_value: number } | undefined;
  if (!hasHistSeed) {
    const insertHist = db.prepare(
      "INSERT OR IGNORE INTO historical_months (month_key, sort_order, payload_json) VALUES (?, ?, ?)"
    );
    HISTORICAL_MONTHS.forEach((m, idx) => {
      insertHist.run(m.monthKey, idx, JSON.stringify(m));
    });
    db.prepare(
      "INSERT OR REPLACE INTO clinic_meta (key, int_value) VALUES ('histSeeded', 1)"
    ).run();
  }

  globalThis.__orthoSqliteDb = db;
  return db;
}

export interface ClinicSnapshotPayload {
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

function readConfigJson<T>(db: DatabaseSync, key: string, fallback: T): T {
  const row = db
    .prepare("SELECT json_value FROM clinic_config WHERE key = ?")
    .get(key) as { json_value: string } | undefined;
  if (!row) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(row.json_value) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export function getClinicSnapshot(): ClinicSnapshotPayload {
  const db = getDb();

  const appointments = (
    db
      .prepare(
        "SELECT payload_json FROM appointments ORDER BY queue_number ASC"
      )
      .all() as { payload_json: string }[]
  ).map((r) => JSON.parse(r.payload_json) as Appointment);

  const patients = (
    db
      .prepare("SELECT payload_json FROM patients ORDER BY updated_at DESC")
      .all() as { payload_json: string }[]
  ).map((r) => JSON.parse(r.payload_json) as PatientEHR);

  const prescriptions = (
    db
      .prepare("SELECT payload_json FROM prescriptions ORDER BY issued_at DESC")
      .all() as { payload_json: string }[]
  ).map((r) => JSON.parse(r.payload_json) as Prescription);

  const expenses = (
    db
      .prepare("SELECT payload_json FROM expenses ORDER BY date DESC, id DESC")
      .all() as { payload_json: string }[]
  ).map((r) => JSON.parse(r.payload_json) as ClinicExpense);

  const incomes = (
    db
      .prepare("SELECT payload_json FROM incomes ORDER BY date DESC, id DESC")
      .all() as { payload_json: string }[]
  ).map((r) => JSON.parse(r.payload_json) as ClinicIncome);

  const historicalMonths = (
    db
      .prepare(
        "SELECT payload_json FROM historical_months ORDER BY sort_order ASC"
      )
      .all() as { payload_json: string }[]
  ).map((r) => JSON.parse(r.payload_json) as MonthlyHistoricalMetric);

  const inventory = (
    db
      .prepare("SELECT payload_json FROM inventory ORDER BY id ASC")
      .all() as { payload_json: string }[]
  ).map((r) => JSON.parse(r.payload_json) as InventoryItem);

  const clinicSettings = readConfigJson(
    db,
    "clinicSettings",
    DEFAULT_CLINIC_SETTINGS
  );
  const queueOverrides = readConfigJson(
    db,
    "queueOverrides",
    DEFAULT_QUEUE_OVERRIDES
  );
  const financialOverrides = readConfigJson(
    db,
    "financialOverrides",
    DEFAULT_FINANCIAL_OVERRIDES
  );

  const qRow = db
    .prepare("SELECT int_value FROM clinic_meta WHERE key = 'nextQueueCounter'")
    .get() as { int_value: number } | undefined;
  const sRow = db
    .prepare(
      "SELECT int_value FROM clinic_meta WHERE key = 'nextSerialCounter'"
    )
    .get() as { int_value: number } | undefined;

  return {
    appointments,
    patients,
    prescriptions,
    expenses,
    incomes,
    historicalMonths,
    inventory,
    clinicSettings,
    queueOverrides,
    financialOverrides,
    nextQueueCounter: qRow?.int_value ?? 17,
    nextSerialCounter: sRow?.int_value ?? 817,
  };
}

export function authenticateStaffInDb(
  email: string,
  password: string
): StaffSession | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT uid, email, password_hash, salt, display_name, role FROM staff_users WHERE email = ?"
    )
    .get(email.trim().toLowerCase()) as
    | {
        uid: string;
        email: string;
        password_hash: string;
        salt: string;
        display_name: string;
        role: StaffRole;
      }
    | undefined;

  if (!row) return null;
  const computed = hashPassword(password, row.salt);
  if (computed !== row.password_hash) return null;

  return {
    uid: row.uid,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
  };
}

export function getStaffByRoleInDb(role: StaffRole): StaffSession | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT uid, email, display_name, role FROM staff_users WHERE role = ? LIMIT 1"
    )
    .get(role) as
    | { uid: string; email: string; display_name: string; role: StaffRole }
    | undefined;
  if (!row) return null;
  return {
    uid: row.uid,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
  };
}

export function bookAppointmentInDb(input: {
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
}): Appointment {
  const db = getDb();
  const today = getTodayServerISO();
  const cleanPhone = input.patientPhone.trim();
  const settings = readConfigJson(
    db,
    "clinicSettings",
    DEFAULT_CLINIC_SETTINGS
  );
  const fee = getVisitPriceFromSettings(
    input.isEmergency ? "حالة كسر طارئة" : input.visitType,
    settings
  );

  db.exec("BEGIN IMMEDIATE;");
  try {
    if (!input.isEmergency) {
      const conflict = db
        .prepare(
          "SELECT id FROM appointments WHERE date = ? AND time = ? AND status != 'ملغى' LIMIT 1"
        )
        .get(input.date, input.time) as { id: string } | undefined;
      if (conflict) {
        throw new Error("هذه الساعة تم حجزها للتو، يرجى اختيار ساعة أخرى.");
      }
    }

    const allPats = (
      db.prepare("SELECT payload_json FROM patients").all() as {
        payload_json: string;
      }[]
    ).map((r) => JSON.parse(r.payload_json) as PatientEHR);

    let patient = allPats.find(
      (p) => p.phone.replace(/\s+/g, "") === cleanPhone.replace(/\s+/g, "")
    );

    if (!patient) {
      patient = {
        id: `pat-${Date.now()}`,
        fullName: input.patientName.trim(),
        phone: cleanPhone,
        age: 35,
        bloodType: "O+",
        chronicDiseases: ["لا يوجد"],
        drugAllergies: ["لا يوجد"],
        injurySite: input.injurySite,
        clinicalNotes:
          input.complaint.trim() ||
          "مريض مسجل عبر نظام الحجز الذكي لعيادة العظام.",
        rehabInstructions: [
          "الراحة النسبية للطرف المصاب لحين الفحص السريري من قبل استشاري العظام.",
          "إحضار صور الأشعة السابقة إن وجدت للمقارنة.",
        ],
        xrayBeforeUrl: input.attachments[0]?.mimeType.startsWith("image/")
          ? input.attachments[0].url
          : SVG_XRAY_BEFORE,
        xrayBeforeDate: input.date,
        xrayAfterUrl: SVG_XRAY_AFTER,
        xrayAfterDate: today,
        updatedAt: new Date().toISOString(),
      };
      db.prepare(
        "INSERT INTO patients (id, phone, updated_at, payload_json) VALUES (?, ?, ?, ?)"
      ).run(
        patient.id,
        patient.phone,
        patient.updatedAt,
        JSON.stringify(patient)
      );
    } else if (
      input.attachments.length > 0 &&
      input.attachments[0].mimeType.startsWith("image/")
    ) {
      const updatedPat: PatientEHR = {
        ...patient,
        xrayBeforeUrl: input.attachments[0].url,
        xrayBeforeDate: input.date,
        updatedAt: new Date().toISOString(),
      };
      db.prepare(
        "UPDATE patients SET updated_at = ?, payload_json = ? WHERE id = ?"
      ).run(updatedPat.updatedAt, JSON.stringify(updatedPat), updatedPat.id);
    }

    const qRow = db
      .prepare(
        "SELECT int_value FROM clinic_meta WHERE key = 'nextQueueCounter'"
      )
      .get() as { int_value: number } | undefined;
    const sRow = db
      .prepare(
        "SELECT int_value FROM clinic_meta WHERE key = 'nextSerialCounter'"
      )
      .get() as { int_value: number } | undefined;

    const queueNum = qRow?.int_value ?? 17;
    const serialCounter = sRow?.int_value ?? 817;
    const serialNumber = `ORTHO-2026-0${serialCounter}`;

    db.prepare(
      "INSERT OR REPLACE INTO clinic_meta (key, int_value) VALUES ('nextQueueCounter', ?)"
    ).run(queueNum + 1);
    db.prepare(
      "INSERT OR REPLACE INTO clinic_meta (key, int_value) VALUES ('nextSerialCounter', ?)"
    ).run(serialCounter + 1);

    const created: Appointment = {
      id: `apt-${Date.now()}`,
      serialNumber,
      queueNumber: queueNum,
      patientId: patient.id,
      patientName: input.patientName.trim(),
      patientPhone: cleanPhone,
      visitType: input.visitType,
      date: input.date,
      time: input.time,
      status: "في الانتظار",
      fee,
      paid: Boolean(input.paid),
      isEmergency: Boolean(input.isEmergency),
      complaint: input.complaint.trim() || input.visitType,
      injurySite: input.injurySite,
      reminder24h: true,
      reminder2h: true,
      attachments: input.attachments,
      createdAt: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO appointments
      (id, serial_number, queue_number, date, time, status, paid, fee, patient_phone, created_at, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      created.id,
      created.serialNumber,
      created.queueNumber,
      created.date,
      created.time,
      created.status,
      created.paid ? 1 : 0,
      created.fee,
      created.patientPhone,
      created.createdAt,
      JSON.stringify(created)
    );

    db.exec("COMMIT;");
    return created;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function updateAppointmentStatusInDb(
  appointmentId: string,
  status: QueueStatus
) {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const row = db
      .prepare("SELECT payload_json FROM appointments WHERE id = ?")
      .get(appointmentId) as { payload_json: string } | undefined;
    if (!row) {
      db.exec("ROLLBACK;");
      return;
    }
    const target = JSON.parse(row.payload_json) as Appointment;

    if (status === "داخل الفحص") {
      const others = db
        .prepare(
          "SELECT id, payload_json FROM appointments WHERE date = ? AND status = 'داخل الفحص' AND id != ?"
        )
        .all(target.date, appointmentId) as {
        id: string;
        payload_json: string;
      }[];
      const updStmt = db.prepare(
        "UPDATE appointments SET status = ?, payload_json = ? WHERE id = ?"
      );
      for (const o of others) {
        const parsed = JSON.parse(o.payload_json) as Appointment;
        parsed.status = "تم الفحص";
        updStmt.run("تم الفحص", JSON.stringify(parsed), o.id);
      }
    }

    target.status = status;
    db.prepare(
      "UPDATE appointments SET status = ?, payload_json = ? WHERE id = ?"
    ).run(status, JSON.stringify(target), appointmentId);

    // Clear manual current-exam override when a live patient enters exam room
    if (status === "داخل الفحص") {
      const qOv = readConfigJson(
        db,
        "queueOverrides",
        DEFAULT_QUEUE_OVERRIDES
      );
      if (qOv.currentExamOverride !== null) {
        qOv.currentExamOverride = null;
        db.prepare(
          "INSERT OR REPLACE INTO clinic_config (key, json_value) VALUES ('queueOverrides', ?)"
        ).run(JSON.stringify(qOv));
      }
    }

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function toggleAppointmentPaidInDb(appointmentId: string) {
  const db = getDb();
  const row = db
    .prepare("SELECT payload_json FROM appointments WHERE id = ?")
    .get(appointmentId) as { payload_json: string } | undefined;
  if (!row) return;
  const apt = JSON.parse(row.payload_json) as Appointment;
  apt.paid = !apt.paid;
  db.prepare(
    "UPDATE appointments SET paid = ?, payload_json = ? WHERE id = ?"
  ).run(apt.paid ? 1 : 0, JSON.stringify(apt), appointmentId);
}

export function rescheduleAppointmentInDb(
  appointmentId: string,
  newDate: string,
  newTime: string
) {
  const db = getDb();
  const row = db
    .prepare("SELECT payload_json FROM appointments WHERE id = ?")
    .get(appointmentId) as { payload_json: string } | undefined;
  if (!row) return;
  const apt = JSON.parse(row.payload_json) as Appointment;
  apt.date = newDate;
  apt.time = newTime;
  apt.status = "في الانتظار";
  db.prepare(
    "UPDATE appointments SET date = ?, time = ?, status = ?, payload_json = ? WHERE id = ?"
  ).run(newDate, newTime, apt.status, JSON.stringify(apt), appointmentId);
}

export function cancelAppointmentInDb(appointmentId: string) {
  updateAppointmentStatusInDb(appointmentId, "ملغى");
}

export function updateAppointmentRemindersInDb(
  appointmentId: string,
  reminder24h: boolean,
  reminder2h: boolean
) {
  const db = getDb();
  const row = db
    .prepare("SELECT payload_json FROM appointments WHERE id = ?")
    .get(appointmentId) as { payload_json: string } | undefined;
  if (!row) return;
  const apt = JSON.parse(row.payload_json) as Appointment;
  apt.reminder24h = reminder24h;
  apt.reminder2h = reminder2h;
  db.prepare("UPDATE appointments SET payload_json = ? WHERE id = ?").run(
    JSON.stringify(apt),
    appointmentId
  );
}

export function updatePatientEHRInDb(patient: PatientEHR) {
  const db = getDb();
  const updated: PatientEHR = {
    ...patient,
    updatedAt: new Date().toISOString(),
  };
  db.prepare(
    "INSERT OR REPLACE INTO patients (id, phone, updated_at, payload_json) VALUES (?, ?, ?, ?)"
  ).run(updated.id, updated.phone, updated.updatedAt, JSON.stringify(updated));
}

export function addExpenseInDb(input: {
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
}) {
  const db = getDb();
  const expense: ClinicExpense = {
    id: `exp-${Date.now()}`,
    title: input.title.trim(),
    category: input.category,
    amount: Number(input.amount),
    date: input.date,
  };
  db.prepare(
    "INSERT INTO expenses (id, category, amount, date, payload_json) VALUES (?, ?, ?, ?, ?)"
  ).run(
    expense.id,
    expense.category,
    expense.amount,
    expense.date,
    JSON.stringify(expense)
  );
}

export function updateExpenseInDb(expense: ClinicExpense) {
  const db = getDb();
  const clean: ClinicExpense = {
    ...expense,
    title: expense.title.trim(),
    amount: Number(expense.amount),
  };
  db.prepare(
    "UPDATE expenses SET category = ?, amount = ?, date = ?, payload_json = ? WHERE id = ?"
  ).run(
    clean.category,
    clean.amount,
    clean.date,
    JSON.stringify(clean),
    clean.id
  );
}

export function deleteExpenseInDb(expenseId: string) {
  const db = getDb();
  db.prepare("DELETE FROM expenses WHERE id = ?").run(expenseId);
}

export function addIncomeInDb(input: {
  title: string;
  category: IncomeCategory;
  amount: number;
  date: string;
}) {
  const db = getDb();
  const income: ClinicIncome = {
    id: `inc-${Date.now()}`,
    title: input.title.trim(),
    category: input.category,
    amount: Number(input.amount),
    date: input.date,
  };
  db.prepare(
    "INSERT INTO incomes (id, category, amount, date, payload_json) VALUES (?, ?, ?, ?, ?)"
  ).run(
    income.id,
    income.category,
    income.amount,
    income.date,
    JSON.stringify(income)
  );
}

export function updateIncomeInDb(income: ClinicIncome) {
  const db = getDb();
  const clean: ClinicIncome = {
    ...income,
    title: income.title.trim(),
    amount: Number(income.amount),
  };
  db.prepare(
    "UPDATE incomes SET category = ?, amount = ?, date = ?, payload_json = ? WHERE id = ?"
  ).run(clean.category, clean.amount, clean.date, JSON.stringify(clean), clean.id);
}

export function deleteIncomeInDb(incomeId: string) {
  const db = getDb();
  db.prepare("DELETE FROM incomes WHERE id = ?").run(incomeId);
}

export function updateHistoricalMonthInDb(metric: MonthlyHistoricalMetric) {
  const db = getDb();
  const clean: MonthlyHistoricalMetric = {
    ...metric,
    revenue: Number(metric.revenue),
    expenses: Number(metric.expenses),
    netProfit: Number(metric.netProfit),
    patientsCount: Number(metric.patientsCount),
  };
  const existing = db
    .prepare(
      "SELECT sort_order FROM historical_months WHERE month_key = ?"
    )
    .get(clean.monthKey) as { sort_order: number } | undefined;
  const sortOrder = existing?.sort_order ?? 99;
  db.prepare(
    "INSERT OR REPLACE INTO historical_months (month_key, sort_order, payload_json) VALUES (?, ?, ?)"
  ).run(clean.monthKey, sortOrder, JSON.stringify(clean));
}

export function setFinancialOverridesInDb(overrides: FinancialOverrides) {
  const db = getDb();
  db.prepare(
    "INSERT OR REPLACE INTO clinic_config (key, json_value) VALUES ('financialOverrides', ?)"
  ).run(JSON.stringify(overrides));
}

export function setQueueOverridesInDb(overrides: QueueOverrides) {
  const db = getDb();
  db.prepare(
    "INSERT OR REPLACE INTO clinic_config (key, json_value) VALUES ('queueOverrides', ?)"
  ).run(JSON.stringify(overrides));
}

export function updateClinicSettingsInDb(settings: ClinicSettings) {
  const db = getDb();
  db.prepare(
    "INSERT OR REPLACE INTO clinic_config (key, json_value) VALUES ('clinicSettings', ?)"
  ).run(JSON.stringify(settings));
}

export function createPrescriptionInDb(input: {
  patientId: string;
  patientName: string;
  patientPhone: string;
  diagnosis: string;
  notes: string;
  items: Omit<PrescriptionItem, "id">[];
}): Prescription {
  const db = getDb();
  const settings = readConfigJson(
    db,
    "clinicSettings",
    DEFAULT_CLINIC_SETTINGS
  );
  const rx: Prescription = {
    id: `rx-${Date.now()}`,
    patientId: input.patientId,
    patientName: input.patientName,
    patientPhone: input.patientPhone,
    diagnosis: input.diagnosis,
    notes: input.notes,
    issuedAt: getTodayServerISO(),
    doctorName: settings.doctorName,
    items: input.items.map((it, idx) => ({
      ...it,
      id: `rxi-${Date.now()}-${idx}`,
    })),
  };
  db.prepare(
    "INSERT INTO prescriptions (id, patient_id, patient_phone, issued_at, payload_json) VALUES (?, ?, ?, ?, ?)"
  ).run(rx.id, rx.patientId, rx.patientPhone, rx.issuedAt, JSON.stringify(rx));
  return rx;
}

export function adjustInventoryInDb(itemId: string, delta: number) {
  const db = getDb();
  const row = db
    .prepare("SELECT payload_json FROM inventory WHERE id = ?")
    .get(itemId) as { payload_json: string } | undefined;
  if (!row) return;
  const item = JSON.parse(row.payload_json) as InventoryItem;
  item.quantity = Math.max(0, item.quantity + delta);
  if (delta > 0) {
    item.lastRestocked = getTodayServerISO();
  }
  db.prepare(
    "UPDATE inventory SET quantity = ?, payload_json = ? WHERE id = ?"
  ).run(item.quantity, JSON.stringify(item), itemId);
}

export function addInventoryItemInDb(input: {
  name: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  maxCapacity: number;
}) {
  const db = getDb();
  const item: InventoryItem = {
    id: `inv-${Date.now()}`,
    name: input.name.trim(),
    unit: input.unit.trim() || "قطعة",
    quantity: input.quantity,
    minThreshold: input.minThreshold,
    maxCapacity: Math.max(input.maxCapacity, input.quantity, 10),
    lastRestocked: getTodayServerISO(),
  };
  db.prepare(
    "INSERT INTO inventory (id, quantity, min_threshold, payload_json) VALUES (?, ?, ?, ?)"
  ).run(item.id, item.quantity, item.minThreshold, JSON.stringify(item));
}
