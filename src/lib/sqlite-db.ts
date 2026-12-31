import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient, type Client, type InValue, type Transaction } from "@libsql/client";
import {
  AppointmentRequestRecord,
  AppointmentRequestStatus,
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
  PublicAppointmentStatusItem,
  PublicClinicPayload,
  QueueDaysSummary,
  QueueLookupItem,
  QueueStatus,
  ServiceItem,
  StaffAccountMeta,
  StaffRole,
  StaffSession,
  VisitRecord,
  VisitServiceLine,
} from "./types";
import {
  DEFAULT_CLINIC_SETTINGS,
  PREFERRED_TIME_SLOT_VALUES,
  formatMonthLabelDZ,
  getNowAlgiersDateAndMinutes,
  timeSlotToMinutes,
  INITIAL_SERVICES,
  maskPatientName,
  normalizePhoneDigits,
} from "./seed-data";

const TOKEN_SECRET =
  process.env.ORTHO_AUTH_SECRET || "dr-ammar-fallah-dz-hmac-secret-2026";

type SqlExecutor = {
  execute: (
    stmt: string | { sql: string; args?: InValue[] }
  ) => Promise<{ rows: Record<string, unknown>[]; rowsAffected: number }>;
};

declare global {
  // eslint-disable-next-line no-var
  var __orthoLibsqlClient: Client | undefined;
  // eslint-disable-next-line no-var
  var __orthoLibsqlReady: Promise<void> | undefined;
}

function getDatabaseConfig(): { url: string; authToken?: string } {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl) {
    return {
      url: tursoUrl,
      authToken: tursoToken || undefined,
    };
  }

  // Seamless local fallback during development/testing
  const localDir = path.join(process.cwd(), "data");
  fs.mkdirSync(localDir, { recursive: true });
  return {
    url: "file:./data/clinic.db",
  };
}

function getClient(): Client {
  if (!globalThis.__orthoLibsqlClient) {
    const cfg = getDatabaseConfig();
    globalThis.__orthoLibsqlClient = createClient(cfg);
  }
  return globalThis.__orthoLibsqlClient;
}

async function qAll<T = Record<string, unknown>>(
  exec: SqlExecutor,
  sql: string,
  args: InValue[] = []
): Promise<T[]> {
  const res = await exec.execute({ sql, args });
  return res.rows as unknown as T[];
}

async function qGet<T = Record<string, unknown>>(
  exec: SqlExecutor,
  sql: string,
  args: InValue[] = []
): Promise<T | undefined> {
  const rows = await qAll<T>(exec, sql, args);
  return rows[0];
}

async function qRun(
  exec: SqlExecutor,
  sql: string,
  args: InValue[] = []
): Promise<{ rowsAffected: number }> {
  const res = await exec.execute({ sql, args });
  return { rowsAffected: Number(res.rowsAffected ?? 0) };
}

async function withWriteTx<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  const client = await ensureDb();
  const tx = await client.transaction("write");
  try {
    const result = await fn(tx);
    await tx.commit();
    return result;
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback error if already closed
    }
    throw err;
  } finally {
    tx.close();
  }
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

function diffDaysISO(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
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

// =========================================================================
// Schema Initialization & Idempotent Migrations (Turso + Local SQLite)
// =========================================================================
async function initializeSchemaAndSeed(client: Client): Promise<void> {
  await client.execute("PRAGMA foreign_keys = ON;");

  const ddlStatements = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      pin_salt TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('doctor', 'secretary')),
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      age INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK (category IN ('visit', 'acte')),
      price REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS visits (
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
      is_manual_debt INTEGER NOT NULL DEFAULT 0,
      recorded_by TEXT NOT NULL DEFAULT '',
      hidden_from_queue INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(id)
    )`,
    `CREATE TABLE IF NOT EXISTS visit_services (
      id TEXT PRIMARY KEY,
      visit_id TEXT NOT NULL,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      line_total REAL NOT NULL,
      FOREIGN KEY (visit_id) REFERENCES visits(id) ON DELETE CASCADE,
      FOREIGN KEY (service_id) REFERENCES services(id)
    )`,
    `CREATE TABLE IF NOT EXISTS payments (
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
    )`,
    `CREATE TABLE IF NOT EXISTS daily_closings (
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
    )`,
    `CREATE TABLE IF NOT EXISTS expenses (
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
    )`,
    `CREATE TABLE IF NOT EXISTS clinic_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      enable_profit_tracking INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS comparison_months (
      month_key TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS appointment_requests (
      id TEXT PRIMARY KEY,
      patient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      preferred_time TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'converted_to_queue')),
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_visits_date ON visits(visit_date)`,
    `CREATE INDEX IF NOT EXISTS idx_visits_patient ON visits(patient_id)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_visit ON payments(visit_id)`,
    `CREATE INDEX IF NOT EXISTS idx_expenses_month ON expenses(month_key)`,
    `CREATE INDEX IF NOT EXISTS idx_appt_req_status ON appointment_requests(status)`,
    `CREATE INDEX IF NOT EXISTS idx_appt_req_date ON appointment_requests(preferred_date)`,
  ];

  for (const stmt of ddlStatements) {
    await client.execute(stmt);
  }

  // Safe idempotent column migrations for older existing DB files
  const visitCols = await qAll<{ name: string }>(
    client,
    "PRAGMA table_info(visits)"
  );
  const visitColNames = new Set(visitCols.map((c) => c.name));
  if (!visitColNames.has("is_manual_debt")) {
    await client.execute(
      "ALTER TABLE visits ADD COLUMN is_manual_debt INTEGER NOT NULL DEFAULT 0"
    );
  }
  if (!visitColNames.has("recorded_by")) {
    await client.execute(
      "ALTER TABLE visits ADD COLUMN recorded_by TEXT NOT NULL DEFAULT ''"
    );
  }
  if (!visitColNames.has("hidden_from_queue")) {
    await client.execute(
      "ALTER TABLE visits ADD COLUMN hidden_from_queue INTEGER NOT NULL DEFAULT 0"
    );
  }

  const serviceCols = await qAll<{ name: string }>(
    client,
    "PRAGMA table_info(services)"
  );
  const serviceColNames = new Set(serviceCols.map((c) => c.name));
  if (!serviceColNames.has("is_deleted")) {
    await client.execute(
      "ALTER TABLE services ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0"
    );
  }

  const settingsCols = await qAll<{ name: string }>(
    client,
    "PRAGMA table_info(clinic_settings)"
  );
  const settingsColNames = new Set(settingsCols.map((c) => c.name));
  if (!settingsColNames.has("enable_profit_tracking")) {
    await client.execute(
      "ALTER TABLE clinic_settings ADD COLUMN enable_profit_tracking INTEGER NOT NULL DEFAULT 1"
    );
  }

  const apptCols = await qAll<{ name: string }>(
    client,
    "PRAGMA table_info(appointment_requests)"
  );
  const apptColNames = new Set(apptCols.map((c) => c.name));
  if (!apptColNames.has("preferred_time")) {
    await client.execute(
      "ALTER TABLE appointment_requests ADD COLUMN preferred_time TEXT NOT NULL DEFAULT ''"
    );
  }

  // Seed default Doctor & Secretary accounts, settings, services & current comparison month if empty
  const userCntRow = await qGet<{ cnt: number }>(
    client,
    "SELECT COUNT(*) as cnt FROM users"
  );
  if (Number(userCntRow?.cnt ?? 0) === 0) {
    await seedFreshDatabase(client);
  } else {
    // Ensure comparison_months has at least the current month when migrating an existing DB
    const compInitRow = await qGet<{ value_json: string }>(
      client,
      "SELECT value_json FROM clinic_settings WHERE key = 'comparison_months_initialized'"
    );
    if (!compInitRow) {
      const nowIso = new Date().toISOString();
      const currentMonth = getTodayServerISO().slice(0, 7);
      await qRun(
        client,
        "DELETE FROM payments WHERE id LIKE 'pay-hist-%'"
      );
      await qRun(
        client,
        "DELETE FROM visits WHERE id LIKE 'vis-hist-%'"
      );
      await qRun(
        client,
        "DELETE FROM expenses WHERE id LIKE 'exp-hist-%'"
      );
      await qRun(
        client,
        "INSERT OR IGNORE INTO comparison_months (month_key, created_at) VALUES (?, ?)",
        [currentMonth, nowIso]
      );
      await qRun(
        client,
        "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('comparison_months_initialized', 'true', ?)",
        [nowIso]
      );
    }

    // Ensure official Sétif contact settings migration ran once
    const setifInitRow = await qGet<{ value_json: string }>(
      client,
      "SELECT value_json FROM clinic_settings WHERE key = 'settings_maps_hours_2026'"
    );
    if (!setifInitRow) {
      const nowIso = new Date().toISOString();
      const curRow = await qGet<{ value_json: string }>(
        client,
        "SELECT value_json FROM clinic_settings WHERE key = 'general'"
      );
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
        workingHoursWeekdays: DEFAULT_CLINIC_SETTINGS.workingHoursWeekdays,
        workingHoursFriday: DEFAULT_CLINIC_SETTINGS.workingHoursFriday,
        googleMapsUrl: DEFAULT_CLINIC_SETTINGS.googleMapsUrl,
        googleMapsEmbedUrl: DEFAULT_CLINIC_SETTINGS.googleMapsEmbedUrl,
      };
      await qRun(
        client,
        "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('general', ?, ?)",
        [JSON.stringify(merged), nowIso]
      );
      await qRun(
        client,
        "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('settings_maps_hours_2026', 'true', ?)",
        [nowIso]
      );
    }

    // Ensure official clinic landline (039 42 65 75) is populated for existing DBs
    const landlineInitRow = await qGet<{ value_json: string }>(
      client,
      "SELECT value_json FROM clinic_settings WHERE key = 'settings_landline_2026'"
    );
    if (!landlineInitRow) {
      const nowIso = new Date().toISOString();
      const curRow = await qGet<{ value_json: string }>(
        client,
        "SELECT value_json FROM clinic_settings WHERE key = 'general'"
      );
      if (curRow) {
        const cur = JSON.parse(curRow.value_json) as Partial<ClinicSettings>;
        const shouldSet =
          !cur.landline ||
          normalizePhoneDigits(cur.landline) ===
            normalizePhoneDigits(cur.phone || DEFAULT_CLINIC_SETTINGS.phone);
        if (shouldSet) {
          const updated: ClinicSettings = {
            ...DEFAULT_CLINIC_SETTINGS,
            ...cur,
            landline: DEFAULT_CLINIC_SETTINGS.landline,
          };
          await qRun(
            client,
            "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('general', ?, ?, ?)",
            [
              JSON.stringify(updated),
              updated.enableProfitTracking !== false ? 1 : 0,
              nowIso,
            ]
          );
        }
      }
      await qRun(
        client,
        "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('settings_landline_2026', 'true', 1, ?)",
        [nowIso]
      );
    }

    // Ensure official working hours (09:00 - 18:00) are updated cleanly for existing DBs
    const hoursInitRow = await qGet<{ value_json: string }>(
      client,
      "SELECT value_json FROM clinic_settings WHERE key = 'settings_hours_09_18_2026'"
    );
    if (!hoursInitRow) {
      const nowIso = new Date().toISOString();
      const curRow = await qGet<{ value_json: string }>(
        client,
        "SELECT value_json FROM clinic_settings WHERE key = 'general'"
      );
      if (curRow) {
        const cur = JSON.parse(curRow.value_json) as Partial<ClinicSettings>;
        const updated: ClinicSettings = {
          ...DEFAULT_CLINIC_SETTINGS,
          ...cur,
          workingHoursWeekdays: DEFAULT_CLINIC_SETTINGS.workingHoursWeekdays,
          workingHoursFriday: DEFAULT_CLINIC_SETTINGS.workingHoursFriday,
        };
        await qRun(
          client,
          "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('general', ?, ?, ?)",
          [
            JSON.stringify(updated),
            updated.enableProfitTracking !== false ? 1 : 0,
            nowIso,
          ]
        );
      }
      await qRun(
        client,
        "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('settings_hours_09_18_2026', 'true', 1, ?)",
        [nowIso]
      );
    }

    // Zoom map embed closely onto Cité Lemrarsa near Hotel Zidane, Sétif
    const mapPinInitRow = await qGet<{ value_json: string }>(
      client,
      "SELECT value_json FROM clinic_settings WHERE key = 'settings_map_pin_2026'"
    );
    if (!mapPinInitRow) {
      const nowIso = new Date().toISOString();
      const curRow = await qGet<{ value_json: string }>(
        client,
        "SELECT value_json FROM clinic_settings WHERE key = 'general'"
      );
      if (curRow) {
        const cur = JSON.parse(curRow.value_json) as Partial<ClinicSettings>;
        const updated: ClinicSettings = {
          ...DEFAULT_CLINIC_SETTINGS,
          ...cur,
          googleMapsEmbedUrl: DEFAULT_CLINIC_SETTINGS.googleMapsEmbedUrl,
        };
        await qRun(
          client,
          "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('general', ?, ?, ?)",
          [
            JSON.stringify(updated),
            updated.enableProfitTracking !== false ? 1 : 0,
            nowIso,
          ]
        );
      }
      await qRun(
        client,
        "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('settings_map_pin_2026', 'true', 1, ?)",
        [nowIso]
      );
    }
  }
}

async function seedFreshDatabase(client: Client): Promise<void> {
  const today = getTodayServerISO();
  const currentMonth = today.slice(0, 7);
  const nowIso = new Date().toISOString();

  const tx = await client.transaction("write");
  try {
    // 1. Default Doctor & Secretary accounts (Password + PIN hashed via scrypt)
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
        username: process.env.DOCTOR_INITIAL_USERNAME?.trim() || "doctor",
        password: process.env.DOCTOR_INITIAL_PASSWORD?.trim() || "Doctor@2026",
        pin: process.env.DOCTOR_INITIAL_PIN?.trim() || "1984",
        displayName: "د. عمار فلاح",
        role: "doctor",
      },
      {
        id: "user-sec-1",
        username:
          process.env.SECRETARY_INITIAL_USERNAME?.trim() || "secretaire",
        password: process.env.SECRETARY_INITIAL_PASSWORD?.trim() || "Staff@2026",
        pin: process.env.SECRETARY_INITIAL_PIN?.trim() || "2026",
        displayName: "أمينة بن علي (السكرتيرة)",
        role: "secretary",
      },
    ];

    for (const u of usersSeed) {
      const salt = crypto.randomBytes(16).toString("hex");
      const pinSalt = crypto.randomBytes(16).toString("hex");
      await qRun(
        tx,
        `INSERT OR IGNORE INTO users (id, username, password_hash, salt, pin_hash, pin_salt, display_name, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          u.id,
          u.username,
          hashSecret(u.password, salt),
          salt,
          hashSecret(u.pin, pinSalt),
          pinSalt,
          u.displayName,
          u.role,
          nowIso,
        ]
      );
    }

    // 2. Official Sétif Clinic Settings
    await qRun(
      tx,
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('general', ?, ?)",
      [JSON.stringify(DEFAULT_CLINIC_SETTINGS), nowIso]
    );
    await qRun(
      tx,
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('comparison_months_initialized', 'true', ?)",
      [nowIso]
    );
    await qRun(
      tx,
      "INSERT OR REPLACE INTO clinic_settings (key, value_json, updated_at) VALUES ('settings_maps_hours_2026', 'true', ?)",
      [nowIso]
    );

    // 3. Initial Algerian Services (DZD)
    for (const s of INITIAL_SERVICES) {
      await qRun(
        tx,
        `INSERT OR IGNORE INTO services (id, code, name_ar, name_fr, category, price, is_active, is_deleted, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          s.id,
          s.code,
          s.nameAr,
          s.nameFr,
          s.category,
          s.price,
          s.isActive ? 1 : 0,
          s.sortOrder,
        ]
      );
    }

    // 4. Start comparison_months cleanly with ONLY the current month (no fake prior months!)
    await qRun(
      tx,
      "INSERT OR IGNORE INTO comparison_months (month_key, created_at) VALUES (?, ?)",
      [currentMonth, nowIso]
    );

    await tx.commit();
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore
    }
    throw err;
  } finally {
    tx.close();
  }
}

export async function ensureDb(): Promise<Client> {
  const client = getClient();
  if (!globalThis.__orthoLibsqlReady) {
    globalThis.__orthoLibsqlReady = initializeSchemaAndSeed(client).catch(
      (err) => {
        globalThis.__orthoLibsqlReady = undefined;
        throw err;
      }
    );
  }
  await globalThis.__orthoLibsqlReady;
  return client;
}

// =========================================================================
// Auth
// =========================================================================
export async function authenticateUserInDb(
  username: string,
  secret: string,
  mode: "password" | "pin"
): Promise<StaffSession | null> {
  const db = await ensureDb();
  const cleanUser = username.trim().toLowerCase();
  const userRow = await qGet<{
    id: string;
    username: string;
    password_hash: string;
    salt: string;
    pin_hash: string;
    pin_salt: string;
    display_name: string;
    role: StaffRole;
  }>(db, "SELECT * FROM users WHERE LOWER(username) = ?", [cleanUser]);

  if (!userRow) return null;

  if (mode === "pin") {
    const computed = hashSecret(secret.trim(), userRow.pin_salt);
    if (!safeEqualHex(computed, userRow.pin_hash)) return null;
  } else {
    const computed = hashSecret(secret, userRow.salt);
    if (!safeEqualHex(computed, userRow.password_hash)) return null;
  }

  return {
    uid: userRow.id,
    username: userRow.username,
    displayName: userRow.display_name,
    role: userRow.role,
  };
}

export async function listStaffAccountsInDb(): Promise<StaffAccountMeta[]> {
  const db = await ensureDb();
  const rows = await qAll<{
    id: string;
    username: string;
    display_name: string;
    role: StaffRole;
  }>(
    db,
    "SELECT id, username, display_name, role FROM users ORDER BY CASE role WHEN 'doctor' THEN 0 ELSE 1 END ASC"
  );
  return rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    displayName: String(r.display_name),
    role: r.role,
  }));
}

export async function updateStaffCredentialsInDb(input: {
  role: StaffRole;
  newUsername?: string;
  newPassword?: string;
  newPin?: string;
}): Promise<StaffAccountMeta> {
  const db = await ensureDb();
  const userRow = await qGet<{
    id: string;
    username: string;
    display_name: string;
    role: StaffRole;
  }>(
    db,
    "SELECT id, username, display_name, role FROM users WHERE role = ? LIMIT 1",
    [input.role]
  );
  if (!userRow) {
    throw new Error("الحساب غير موجود في قاعدة البيانات.");
  }

  const nextUsername = input.newUsername?.trim() || userRow.username;
  if (nextUsername.length < 3 || /\s/.test(nextUsername)) {
    throw new Error("اسم المستخدم يجب أن لا يقل عن 3 أحرف ودون مسافات.");
  }

  const newPassword = input.newPassword ?? "";
  const newPin = (input.newPin ?? "").trim();

  if (newPassword && newPassword.length < 6) {
    throw new Error("كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف.");
  }
  if (newPin && !/^\d{4,8}$/.test(newPin)) {
    throw new Error("رمز PIN يجب أن يتكون من 4 إلى 8 أرقام فقط.");
  }

  if (nextUsername.toLowerCase() !== userRow.username.toLowerCase()) {
    const clash = await qGet<{ id: string }>(
      db,
      "SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?",
      [nextUsername, userRow.id]
    );
    if (clash) {
      throw new Error("اسم المستخدم هذا مستخدم لحساب آخر بالفعل.");
    }
    await qRun(db, "UPDATE users SET username = ? WHERE id = ?", [
      nextUsername,
      userRow.id,
    ]);
  }

  if (newPassword) {
    const salt = crypto.randomBytes(16).toString("hex");
    await qRun(
      db,
      "UPDATE users SET password_hash = ?, salt = ? WHERE id = ?",
      [hashSecret(newPassword, salt), salt, userRow.id]
    );
  }

  if (newPin) {
    const pinSalt = crypto.randomBytes(16).toString("hex");
    await qRun(
      db,
      "UPDATE users SET pin_hash = ?, pin_salt = ? WHERE id = ?",
      [hashSecret(newPin, pinSalt), pinSalt, userRow.id]
    );
  }

  return {
    id: String(userRow.id),
    username: nextUsername,
    displayName: String(userRow.display_name),
    role: userRow.role,
  };
}

// =========================================================================
// Clinic Settings & Status
// =========================================================================
export async function getClinicSettings(): Promise<ClinicSettings> {
  const db = await ensureDb();
  const row = await qGet<{
    value_json: string;
    enable_profit_tracking: number | null;
  }>(
    db,
    "SELECT value_json, enable_profit_tracking FROM clinic_settings WHERE key = 'general'"
  );
  if (!row) return { ...DEFAULT_CLINIC_SETTINGS };
  try {
    const parsed = JSON.parse(row.value_json) as Partial<ClinicSettings>;
    const enableProfitTracking =
      parsed.enableProfitTracking !== undefined
        ? Boolean(parsed.enableProfitTracking)
        : row.enable_profit_tracking !== null &&
            row.enable_profit_tracking !== undefined
          ? Number(row.enable_profit_tracking) !== 0
          : true;
    return {
      ...DEFAULT_CLINIC_SETTINGS,
      ...parsed,
      enableProfitTracking,
    };
  } catch {
    return { ...DEFAULT_CLINIC_SETTINGS };
  }
}

export async function setClinicStatusInDb(
  status: ClinicStatus
): Promise<ClinicSettings> {
  const db = await ensureDb();
  const current = await getClinicSettings();
  const updated: ClinicSettings = { ...current, clinicStatus: status };
  await qRun(
    db,
    "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('general', ?, ?, ?)",
    [
      JSON.stringify(updated),
      updated.enableProfitTracking ? 1 : 0,
      new Date().toISOString(),
    ]
  );
  return updated;
}

export async function updateClinicSettingsInDb(
  patch: Partial<ClinicSettings>
): Promise<ClinicSettings> {
  const db = await ensureDb();
  const current = await getClinicSettings();
  const enableProfitTracking =
    patch.enableProfitTracking !== undefined
      ? Boolean(patch.enableProfitTracking)
      : current.enableProfitTracking;
  const updated: ClinicSettings = {
    ...current,
    ...patch,
    enableProfitTracking,
    controlWindowDays: Math.max(
      1,
      Math.min(60, Number(patch.controlWindowDays ?? current.controlWindowDays))
    ),
    avgMinutesPerVisit: Math.max(
      5,
      Math.min(
        60,
        Number(patch.avgMinutesPerVisit ?? current.avgMinutesPerVisit)
      )
    ),
  };
  await qRun(
    db,
    "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('general', ?, ?, ?)",
    [
      JSON.stringify(updated),
      updated.enableProfitTracking ? 1 : 0,
      new Date().toISOString(),
    ]
  );
  return updated;
}

export async function isDayClosed(
  date: string,
  exec?: SqlExecutor
): Promise<boolean> {
  const db = exec ?? (await ensureDb());
  const row = await qGet<{ id: string }>(
    db,
    "SELECT id FROM daily_closings WHERE closing_date = ?",
    [date]
  );
  return Boolean(row);
}

async function assertDayOpen(date: string, exec?: SqlExecutor): Promise<void> {
  if (await isDayClosed(date, exec)) {
    throw new DayClosedError(date);
  }
}

// =========================================================================
// Services
// =========================================================================
export async function getServicesInDb(): Promise<ServiceItem[]> {
  const db = await ensureDb();
  const rows = await qAll<{
    id: string;
    code: string;
    name_ar: string;
    name_fr: string;
    category: "visit" | "acte";
    price: number;
    is_active: number;
    sort_order: number;
  }>(
    db,
    "SELECT id, code, name_ar, name_fr, category, price, is_active, sort_order FROM services WHERE is_deleted = 0 ORDER BY sort_order ASC, name_ar ASC"
  );

  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    nameAr: String(r.name_ar),
    nameFr: String(r.name_fr ?? ""),
    category: r.category,
    price: Number(r.price),
    isActive: Number(r.is_active) === 1,
    sortOrder: Number(r.sort_order),
  }));
}

export async function upsertServiceInDb(input: {
  id?: string;
  code: string;
  nameAr: string;
  nameFr?: string;
  category: "visit" | "acte";
  price: number;
  isActive?: boolean;
}): Promise<ServiceItem[]> {
  const db = await ensureDb();
  const cleanPrice = Math.max(0, Number(input.price) || 0);
  if (input.id) {
    await qRun(
      db,
      "UPDATE services SET name_ar = ?, name_fr = ?, category = ?, price = ?, is_active = ? WHERE id = ?",
      [
        input.nameAr.trim(),
        (input.nameFr ?? "").trim(),
        input.category,
        cleanPrice,
        input.isActive === false ? 0 : 1,
        input.id,
      ]
    );
  } else {
    const id = `srv-${Date.now()}`;
    const code = input.code
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
    await qRun(
      db,
      "INSERT INTO services (id, code, name_ar, name_fr, category, price, is_active, is_deleted, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 50)",
      [
        id,
        code || id,
        input.nameAr.trim(),
        (input.nameFr ?? "").trim(),
        input.category,
        cleanPrice,
      ]
    );
  }
  return getServicesInDb();
}

export async function deleteServiceInDb(serviceId: string): Promise<{
  mode: "deleted" | "archived";
}> {
  const db = await ensureDb();
  const srv = await qGet<{ id: string; code: string; category: "visit" | "acte" }>(
    db,
    "SELECT id, code, category FROM services WHERE id = ?",
    [serviceId]
  );

  if (!srv) {
    throw new Error("الإجراء أو الخدمة غير موجودة.");
  }
  if (srv.code === "consultation") {
    throw new Error(
      "لا يمكن حذف الفئة الأساسية «فحص عادي»؛ يمكنك تعديل سعرها فقط."
    );
  }

  const vsUsage = await qGet<{ c: number }>(
    db,
    "SELECT COUNT(*) as c FROM visit_services WHERE service_id = ?",
    [srv.id]
  );
  const visitUsage =
    srv.category === "visit"
      ? await qGet<{ c: number }>(
          db,
          "SELECT COUNT(*) as c FROM visits WHERE visit_type_code = ?",
          [srv.code]
        )
      : { c: 0 };

  const totalUsage = Number(vsUsage?.c || 0) + Number(visitUsage?.c || 0);

  if (totalUsage > 0) {
    await qRun(
      db,
      "UPDATE services SET is_active = 0, is_deleted = 1 WHERE id = ?",
      [srv.id]
    );
    return { mode: "archived" };
  }

  await qRun(db, "DELETE FROM services WHERE id = ?", [srv.id]);
  return { mode: "deleted" };
}

// =========================================================================
// Patients (with 15-day Contrôle Alert & Total Debt Alert)
// =========================================================================
export async function getPatientsSummaryInDb(): Promise<PatientSummary[]> {
  const db = await ensureDb();
  const today = getTodayServerISO();
  const settings = await getClinicSettings();

  const patientRows = await qAll<{
    id: string;
    full_name: string;
    phone: string;
    age: number | null;
    notes: string;
    created_at: string;
    updated_at: string;
  }>(
    db,
    "SELECT id, full_name, phone, age, notes, created_at, updated_at FROM patients ORDER BY full_name ASC"
  );

  const statsRows = await qAll<{
    patient_id: string;
    last_prior_date: string | null;
    last_any_date: string | null;
    total_debt: number | null;
    visits_count: number;
  }>(
    db,
    `SELECT
      patient_id,
      MAX(CASE WHEN status != 'ملغى' AND is_manual_debt = 0 AND visit_date < ? THEN visit_date END) as last_prior_date,
      MAX(CASE WHEN status != 'ملغى' AND is_manual_debt = 0 THEN visit_date END) as last_any_date,
      SUM(CASE WHEN status NOT IN ('ملغى', 'بانتظار الدفع', 'غائب') THEN debt_amount ELSE 0 END) as total_debt,
      COUNT(CASE WHEN status != 'ملغى' AND is_manual_debt = 0 THEN 1 END) as visits_count
     FROM visits
     GROUP BY patient_id`,
    [today]
  );

  const statsMap = new Map(statsRows.map((s) => [String(s.patient_id), s]));

  return patientRows.map((p) => {
    const st = statsMap.get(String(p.id));
    const refDate = st?.last_prior_date ?? st?.last_any_date ?? null;
    const daysSince = refDate ? diffDaysISO(refDate, today) : null;
    const isWithinControlWindow =
      st?.last_prior_date !== null &&
      st?.last_prior_date !== undefined &&
      diffDaysISO(st.last_prior_date, today) <= settings.controlWindowDays &&
      diffDaysISO(st.last_prior_date, today) >= 0;

    return {
      id: String(p.id),
      fullName: String(p.full_name),
      phone: String(p.phone),
      age: p.age === null || p.age === undefined ? null : Number(p.age),
      notes: String(p.notes ?? ""),
      lastVisitDate: refDate,
      daysSinceLastVisit: daysSince,
      isWithinControlWindow,
      totalDebt: Math.max(0, Number(st?.total_debt ?? 0)),
      visitsCount: Number(st?.visits_count ?? 0),
      createdAt: String(p.created_at),
      updatedAt: String(p.updated_at),
    };
  });
}

// =========================================================================
// Visits & Queue
// =========================================================================
async function recalcVisitFinancials(
  exec: SqlExecutor,
  visitId: string
): Promise<void> {
  const visitRow = await qGet<{ base_price: number }>(
    exec,
    "SELECT base_price FROM visits WHERE id = ?",
    [visitId]
  );
  if (!visitRow) return;

  const actesRow = await qGet<{ total: number }>(
    exec,
    "SELECT COALESCE(SUM(line_total), 0) as total FROM visit_services WHERE visit_id = ?",
    [visitId]
  );
  const paidRow = await qGet<{ total: number }>(
    exec,
    "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?",
    [visitId]
  );

  const actesTotal = Number(actesRow?.total || 0);
  const totalAmount = Number(visitRow.base_price || 0) + actesTotal;
  const paidAmount = Number(paidRow?.total || 0);
  const debtAmount = Math.max(0, totalAmount - paidAmount);

  await qRun(
    exec,
    `UPDATE visits
     SET actes_total = ?, total_amount = ?, paid_amount = ?, debt_amount = ?, updated_at = ?
     WHERE id = ?`,
    [
      actesTotal,
      totalAmount,
      paidAmount,
      debtAmount,
      new Date().toISOString(),
      visitId,
    ]
  );
}

export async function getVisitsForDate(date: string): Promise<VisitRecord[]> {
  const db = await ensureDb();
  const settings = await getClinicSettings();

  const rows = await qAll<{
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
  }>(
    db,
    `SELECT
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
       v.queue_number ASC`,
    [date]
  );

  const serviceRows = await qAll<{
    id: string;
    visit_id: string;
    service_id: string;
    service_name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }>(
    db,
    `SELECT vs.*
     FROM visit_services vs
     JOIN visits v ON v.id = vs.visit_id
     WHERE v.visit_date = ?`,
    [date]
  );

  const servicesByVisit = new Map<string, VisitServiceLine[]>();
  for (const sr of serviceRows) {
    const vid = String(sr.visit_id);
    const list = servicesByVisit.get(vid) ?? [];
    list.push({
      id: String(sr.id),
      visitId: vid,
      serviceId: String(sr.service_id),
      serviceName: String(sr.service_name),
      unitPrice: Number(sr.unit_price),
      quantity: Number(sr.quantity),
      lineTotal: Number(sr.line_total),
    });
    servicesByVisit.set(vid, list);
  }

  const priorStats = await qAll<{
    patient_id: string;
    prior_debt: number;
    last_prior_date: string | null;
  }>(
    db,
    `SELECT
      patient_id,
      COALESCE(SUM(CASE WHEN status NOT IN ('ملغى', 'بانتظار الدفع', 'غائب') AND visit_date < ? THEN debt_amount ELSE 0 END), 0) as prior_debt,
      MAX(CASE WHEN status != 'ملغى' AND is_manual_debt = 0 AND visit_date < ? THEN visit_date END) as last_prior_date
     FROM visits
     GROUP BY patient_id`,
    [date, date]
  );
  const priorMap = new Map(priorStats.map((ps) => [String(ps.patient_id), ps]));

  return rows.map((r) => {
    const pid = String(r.patient_id);
    const prior = priorMap.get(pid);
    const lastDate = prior?.last_prior_date ?? null;
    const withinControl =
      lastDate !== null &&
      diffDaysISO(lastDate, date) >= 0 &&
      diffDaysISO(lastDate, date) <= settings.controlWindowDays;

    return {
      id: String(r.id),
      queueNumber: Number(r.queue_number),
      sortOrder: Number(r.sort_order),
      patientId: pid,
      patientName: String(r.patient_name),
      patientPhone: String(r.patient_phone),
      patientAge:
        r.patient_age === null || r.patient_age === undefined
          ? null
          : Number(r.patient_age),
      visitDate: String(r.visit_date),
      visitTypeCode: String(r.visit_type_code),
      visitTypeName: String(r.visit_type_name),
      status: r.status,
      isUrgent: Number(r.is_urgent) === 1,
      isControl: Number(r.is_control) === 1,
      complaint: String(r.complaint ?? ""),
      basePrice: Number(r.base_price),
      actesTotal: Number(r.actes_total),
      totalAmount: Number(r.total_amount),
      paidAmount: Number(r.paid_amount),
      debtAmount: Number(r.debt_amount),
      services: servicesByVisit.get(String(r.id)) ?? [],
      patientPriorDebt: Number(prior?.prior_debt ?? 0),
      patientWithinControlWindow: withinControl,
      patientLastVisitDate: lastDate,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });
}

export interface LiveQueueOverride {
  date: string;
  waitingCount: number;
  estimatedWaitMinutes: number | null;
  updatedAt: string;
}

export async function getLiveQueueOverrideInDb(): Promise<LiveQueueOverride | null> {
  const db = await ensureDb();
  const row = await qGet<{ value_json: string; updated_at: string }>(
    db,
    "SELECT value_json, updated_at FROM clinic_settings WHERE key = 'live_queue_override'"
  );
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.value_json) as Partial<LiveQueueOverride>;
    if (!parsed.date || typeof parsed.waitingCount !== "number") return null;
    return {
      date: String(parsed.date),
      waitingCount: Math.max(0, Math.round(parsed.waitingCount)),
      estimatedWaitMinutes:
        parsed.estimatedWaitMinutes === null ||
        parsed.estimatedWaitMinutes === undefined
          ? null
          : Math.max(0, Math.round(Number(parsed.estimatedWaitMinutes))),
      updatedAt: String(parsed.updatedAt || row.updated_at),
    };
  } catch {
    return null;
  }
}

export async function setLiveQueueOverrideInDb(input: {
  waitingCount: number;
  estimatedWaitMinutes?: number | null;
}): Promise<LiveQueueOverride> {
  const db = await ensureDb();
  const today = getTodayServerISO();
  const nowIso = new Date().toISOString();
  const waitingCount = Math.max(0, Math.min(500, Math.round(Number(input.waitingCount) || 0)));
  const estimatedWaitMinutes =
    input.estimatedWaitMinutes === null || input.estimatedWaitMinutes === undefined
      ? null
      : Math.max(0, Math.min(1440, Math.round(Number(input.estimatedWaitMinutes) || 0)));

  const override: LiveQueueOverride = {
    date: today,
    waitingCount,
    estimatedWaitMinutes,
    updatedAt: nowIso,
  };

  await qRun(
    db,
    "INSERT OR REPLACE INTO clinic_settings (key, value_json, enable_profit_tracking, updated_at) VALUES ('live_queue_override', ?, 1, ?)",
    [JSON.stringify(override), nowIso]
  );

  return override;
}

export async function getLiveQueueMetrics(
  date = getTodayServerISO()
): Promise<LiveQueueMetrics> {
  const db = await ensureDb();
  const [settings, override, settingsMeta, rows] = await Promise.all([
    getClinicSettings(),
    getLiveQueueOverrideInDb(),
    qGet<{ updated_at: string }>(
      db,
      "SELECT updated_at FROM clinic_settings WHERE key = 'general'"
    ),
    qAll<{
      id: string;
      queue_number: number;
      status: QueueStatus;
      updated_at: string;
    }>(
      db,
      "SELECT id, queue_number, status, updated_at FROM visits WHERE visit_date = ? AND status != 'ملغى' AND is_manual_debt = 0 ORDER BY sort_order ASC, queue_number ASC",
      [date]
    ),
  ]);

  const inExam = rows.find((r) => r.status === "داخل الفحص") ?? null;
  const waiting = rows.filter((r) => r.status === "في الانتظار");
  const completed = rows.filter((r) => r.status === "تم الفحص");

  const hasTodayOverride = Boolean(override && override.date === date);
  const waitingCount = hasTodayOverride
    ? override!.waitingCount
    : waiting.length;
  const estimatedWaitMinutes = hasTodayOverride
    ? override!.estimatedWaitMinutes !== null
      ? override!.estimatedWaitMinutes
      : waitingCount * settings.avgMinutesPerVisit
    : waitingCount * settings.avgMinutesPerVisit;

  const latestVisitUpdated = rows.reduce<string | null>((latest, r) => {
    const ts = r.updated_at ? String(r.updated_at) : null;
    if (!ts) return latest;
    if (!latest || ts > latest) return ts;
    return latest;
  }, null);

  let lastUpdatedAt: string | null = hasTodayOverride ? override!.updatedAt : null;
  if (!lastUpdatedAt) {
    lastUpdatedAt = latestVisitUpdated;
  }
  if (
    settingsMeta?.updated_at &&
    (!lastUpdatedAt || settingsMeta.updated_at > lastUpdatedAt)
  ) {
    lastUpdatedAt = String(settingsMeta.updated_at);
  }
  if (!lastUpdatedAt) {
    lastUpdatedAt = new Date().toISOString();
  }

  return {
    clinicStatus: settings.clinicStatus,
    todayTotalRegistered: rows.length,
    currentExamQueueNumber: inExam ? Number(inExam.queue_number) : null,
    currentExamVisitId: inExam ? String(inExam.id) : null,
    waitingCount,
    completedCount: completed.length,
    estimatedWaitMinutes,
    lastUpdatedAt,
    isManualOverride: hasTodayOverride,
    manualEstimatedWaitMinutes: hasTodayOverride
      ? override!.estimatedWaitMinutes
      : null,
  };
}

export async function getPublicPayload(): Promise<PublicClinicPayload> {
  const today = getTodayServerISO();
  const [clinicSettings, queueMetrics] = await Promise.all([
    getClinicSettings(),
    getLiveQueueMetrics(today),
  ]);
  return {
    clinicSettings,
    // Do not expose exam room number/status or completed count to public visitors
    queueMetrics: {
      ...queueMetrics,
      currentExamQueueNumber: null,
      currentExamVisitId: null,
      completedCount: 0,
    },
    serverDate: today,
  };
}

export async function lookupQueueByPhoneOrNumber(
  query: string
): Promise<QueueLookupItem[]> {
  const today = getTodayServerISO();
  const [allVisits, settings] = await Promise.all([
    getVisitsForDate(today),
    getClinicSettings(),
  ]);
  const visits = allVisits.filter((v) => v.status !== "ملغى");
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

export async function addVisitInDb(
  input: {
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
  },
  actor: StaffSession
): Promise<VisitRecord> {
  const today = getTodayServerISO();
  const targetDate =
    input.visitDate && /^\d{4}-\d{2}-\d{2}$/.test(input.visitDate.trim())
      ? input.visitDate.trim()
      : today;
  const nowIso = new Date().toISOString();
  const isUrgent = Boolean(input.isUrgent) || input.visitTypeCode === "urgence";
  const isControl =
    Boolean(input.isControl) || input.visitTypeCode === "controle";
  const visitTypeCode = isUrgent
    ? "urgence"
    : isControl
      ? "controle"
      : "pending";
  const visitTypeName = isUrgent
    ? "حالة مستعجلة"
    : isControl
      ? "مراقبة"
      : "بانتظار تحديد الطبيب";

  const visitId = await withWriteTx(async (tx) => {
    await assertDayOpen(targetDate, tx);

    let patientId = input.patientId?.trim() || "";
    if (patientId) {
      const exists = await qGet<{ id: string }>(
        tx,
        "SELECT id FROM patients WHERE id = ?",
        [patientId]
      );
      if (!exists) patientId = "";
    }

    if (!patientId) {
      const normPhone = normalizePhoneDigits(input.patientPhone);
      if (normPhone.length >= 6) {
        const allPats = await qAll<{ id: string; phone: string }>(
          tx,
          "SELECT id, phone FROM patients"
        );
        const found = allPats.find(
          (p) => normalizePhoneDigits(String(p.phone)) === normPhone
        );
        if (found) patientId = String(found.id);
      }
    }

    if (!patientId) {
      patientId = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await qRun(
        tx,
        "INSERT INTO patients (id, full_name, phone, age, notes, created_at, updated_at) VALUES (?, ?, ?, ?, '', ?, ?)",
        [
          patientId,
          input.patientName.trim(),
          input.patientPhone.trim(),
          input.patientAge ?? null,
          nowIso,
          nowIso,
        ]
      );
    } else if (input.patientName.trim()) {
      await qRun(
        tx,
        "UPDATE patients SET full_name = ?, phone = ?, age = COALESCE(?, age), updated_at = ? WHERE id = ?",
        [
          input.patientName.trim(),
          input.patientPhone.trim(),
          input.patientAge ?? null,
          nowIso,
          patientId,
        ]
      );
    }

    const qRow = await qGet<{ max_q: number; max_s: number }>(
      tx,
      "SELECT COALESCE(MAX(queue_number), 0) as max_q, COALESCE(MAX(sort_order), 0) as max_s FROM visits WHERE visit_date = ?",
      [targetDate]
    );
    const queueNumber = Number(qRow?.max_q ?? 0) + 1;
    let sortOrder = Number(qRow?.max_s ?? 0) + 10;

    if (input.frontOfQueue) {
      const minWaitRow = await qGet<{ min_s: number | null }>(
        tx,
        "SELECT MIN(sort_order) as min_s FROM visits WHERE visit_date = ? AND status = 'في الانتظار'",
        [targetDate]
      );
      sortOrder =
        minWaitRow?.min_s !== null && minWaitRow?.min_s !== undefined
          ? Number(minWaitRow.min_s) - 10
          : sortOrder;
    }

    const newVisitId = `vis-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    await qRun(
      tx,
      `INSERT INTO visits (
        id, queue_number, sort_order, patient_id, visit_date,
        visit_type_code, visit_type_name, status, is_urgent, is_control,
        complaint, base_price, actes_total, total_amount, paid_amount, debt_amount,
        is_manual_debt, recorded_by, hidden_from_queue, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'في الانتظار', ?, ?, ?, 0, 0, 0, 0, 0, 0, ?, 0, ?, ?)`,
      [
        newVisitId,
        queueNumber,
        sortOrder,
        patientId,
        targetDate,
        visitTypeCode,
        visitTypeName,
        isUrgent ? 1 : 0,
        isControl ? 1 : 0,
        (input.complaint ?? "").trim(),
        actor.displayName,
        nowIso,
        nowIso,
      ]
    );

    return newVisitId;
  });

  const visits = await getVisitsForDate(targetDate);
  return visits.find((v) => v.id === visitId)!;
}

export async function getQueueDaysSummaryInDb(
  today = getTodayServerISO()
): Promise<QueueDaysSummary> {
  const db = await ensureDb();
  const [todayRow, upcomingRows] = await Promise.all([
    qGet<{ cnt: number }>(
      db,
      `SELECT COUNT(*) as cnt
       FROM visits
       WHERE visit_date = ?
         AND is_manual_debt = 0
         AND hidden_from_queue = 0`,
      [today]
    ),
    qAll<{ visit_date: string; cnt: number; waiting_cnt: number }>(
      db,
      `SELECT
         visit_date,
         COUNT(*) as cnt,
         SUM(CASE WHEN status = 'في الانتظار' THEN 1 ELSE 0 END) as waiting_cnt
       FROM visits
       WHERE visit_date > ?
         AND is_manual_debt = 0
         AND hidden_from_queue = 0
         AND status != 'ملغى'
       GROUP BY visit_date
       ORDER BY visit_date ASC`,
      [today]
    ),
  ]);

  return {
    todayCount: Number(todayRow?.cnt ?? 0),
    upcomingDays: upcomingRows.map((r) => ({
      date: String(r.visit_date),
      count: Number(r.cnt ?? 0),
      waitingCount: Number(r.waiting_cnt ?? 0),
    })),
  };
}

export async function updateVisitStatusInDb(
  visitId: string,
  status: QueueStatus
): Promise<void> {
  const nowIso = new Date().toISOString();
  await withWriteTx(async (tx) => {
    const row = await qGet<{ visit_date: string }>(
      tx,
      "SELECT visit_date FROM visits WHERE id = ?",
      [visitId]
    );
    if (!row) throw new Error("الزيارة غير موجودة.");
    await assertDayOpen(String(row.visit_date), tx);

    if (status === "داخل الفحص") {
      await qRun(
        tx,
        "UPDATE visits SET status = 'تم الفحص', updated_at = ? WHERE visit_date = ? AND status = 'داخل الفحص' AND id != ?",
        [nowIso, String(row.visit_date), visitId]
      );
    }
    await qRun(tx, "UPDATE visits SET status = ?, updated_at = ? WHERE id = ?", [
      status,
      nowIso,
      visitId,
    ]);
  });
}

export async function callNextPatientInDb(input?: {
  visitTypeCode?: string;
  acteIds?: string[];
  finalAmount?: number;
}): Promise<VisitRecord | null> {
  const today = getTodayServerISO();
  const nowIso = new Date().toISOString();
  const services = await getServicesInDb();

  const nextId = await withWriteTx(async (tx) => {
    await assertDayOpen(today, tx);

    const currentRow = await qGet<{
      id: string;
      paid_amount: number;
      debt_amount: number;
    }>(
      tx,
      "SELECT id, paid_amount, debt_amount FROM visits WHERE visit_date = ? AND status = 'داخل الفحص' LIMIT 1",
      [today]
    );

    if (currentRow) {
      let nextStatus: QueueStatus = "تم الفحص";
      const curId = String(currentRow.id);

      if (
        input &&
        (input.visitTypeCode ||
          input.acteIds ||
          input.finalAmount !== undefined)
      ) {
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

        const paidRow = await qGet<{ total: number }>(
          tx,
          "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?",
          [curId]
        );
        const paidAmount = Number(paidRow?.total || 0);
        const debtAmount = Math.max(0, rawFinal - paidAmount);

        await qRun(tx, "DELETE FROM visit_services WHERE visit_id = ?", [curId]);
        for (const acte of chosenActes) {
          await qRun(
            tx,
            `INSERT INTO visit_services (id, visit_id, service_id, service_name, unit_price, quantity, line_total)
             VALUES (?, ?, ?, ?, ?, 1, ?)`,
            [
              `vs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              curId,
              acte.id,
              acte.nameAr,
              acte.price,
              acte.price,
            ]
          );
        }

        nextStatus = debtAmount > 0 ? "بانتظار الدفع" : "تم الفحص";

        await qRun(
          tx,
          `UPDATE visits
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
           WHERE id = ?`,
          [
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
            curId,
          ]
        );
      } else {
        nextStatus =
          Number(currentRow.debt_amount || 0) > 0 ? "بانتظار الدفع" : "تم الفحص";
        await qRun(
          tx,
          "UPDATE visits SET status = ?, updated_at = ? WHERE id = ?",
          [nextStatus, nowIso, curId]
        );
      }
    }

    const nextRow = await qGet<{ id: string }>(
      tx,
      "SELECT id FROM visits WHERE visit_date = ? AND status = 'في الانتظار' ORDER BY sort_order ASC, queue_number ASC LIMIT 1",
      [today]
    );

    if (nextRow) {
      await qRun(
        tx,
        "UPDATE visits SET status = 'داخل الفحص', updated_at = ? WHERE id = ?",
        [nowIso, String(nextRow.id)]
      );
      return String(nextRow.id);
    }

    return null;
  });

  if (!nextId) return null;
  const visits = await getVisitsForDate(today);
  return visits.find((v) => v.id === nextId) ?? null;
}

export async function confirmCheckoutPaymentInDb(
  input: {
    visitId: string;
    paidNow: number;
    note?: string;
  },
  actor: StaffSession
): Promise<void> {
  const today = getTodayServerISO();
  const nowIso = new Date().toISOString();

  await withWriteTx(async (tx) => {
    await assertDayOpen(today, tx);

    const row = await qGet<{
      id: string;
      patient_id: string;
      total_amount: number;
      paid_amount: number;
      debt_amount: number;
    }>(
      tx,
      "SELECT id, patient_id, total_amount, paid_amount, debt_amount FROM visits WHERE id = ?",
      [input.visitId]
    );
    if (!row) throw new Error("الزيارة غير موجودة.");

    const remaining = Math.max(0, Number(row.debt_amount || 0));
    const paidNow = Math.max(
      0,
      Math.min(remaining, Math.round(Number(input.paidNow) || 0))
    );

    if (paidNow > 0) {
      await qRun(
        tx,
        `INSERT INTO payments (id, visit_id, patient_id, amount, payment_date, payment_type, note, recorded_by, created_at)
         VALUES (?, ?, ?, ?, ?, 'visit_payment', ?, ?, ?)`,
        [
          `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          String(row.id),
          String(row.patient_id),
          paidNow,
          today,
          (input.note ?? "").trim() ||
            (paidNow < remaining
              ? "دفع جزئي عند الخروج (الباقي دين)"
              : "دفع كامل عند الخروج"),
          actor.displayName,
          nowIso,
        ]
      );
    }

    const totalPaidRow = await qGet<{ total: number }>(
      tx,
      "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?",
      [String(row.id)]
    );
    const newPaid = Number(totalPaidRow?.total || 0);
    const newDebt = Math.max(0, Number(row.total_amount || 0) - newPaid);

    await qRun(
      tx,
      `UPDATE visits
       SET paid_amount = ?, debt_amount = ?, status = 'تم الفحص', updated_at = ?
       WHERE id = ?`,
      [newPaid, newDebt, nowIso, String(row.id)]
    );
  });
}

export async function reorderVisitInDb(
  visitId: string,
  direction: "up" | "down" | "front"
): Promise<void> {
  await withWriteTx(async (tx) => {
    const row = await qGet<{
      id: string;
      visit_date: string;
      sort_order: number;
      status: QueueStatus;
    }>(
      tx,
      "SELECT id, visit_date, sort_order, status FROM visits WHERE id = ?",
      [visitId]
    );
    if (!row) return;
    await assertDayOpen(String(row.visit_date), tx);

    const waiting = await qAll<{ id: string; sort_order: number }>(
      tx,
      "SELECT id, sort_order FROM visits WHERE visit_date = ? AND status = 'في الانتظار' ORDER BY sort_order ASC, queue_number ASC",
      [String(row.visit_date)]
    );
    const idx = waiting.findIndex((w) => String(w.id) === visitId);
    if (idx === -1) return;

    const nowIso = new Date().toISOString();
    if (direction === "front") {
      const minOrder = Number(waiting[0].sort_order);
      await qRun(
        tx,
        "UPDATE visits SET sort_order = ?, updated_at = ? WHERE id = ?",
        [minOrder - 10, nowIso, visitId]
      );
      return;
    }

    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= waiting.length) return;
    const target = waiting[swapIdx];

    await qRun(
      tx,
      "UPDATE visits SET sort_order = ?, updated_at = ? WHERE id = ?",
      [Number(target.sort_order), nowIso, visitId]
    );
    await qRun(
      tx,
      "UPDATE visits SET sort_order = ?, updated_at = ? WHERE id = ?",
      [Number(row.sort_order), nowIso, String(target.id)]
    );
  });
}

export async function updateVisitServicesInDb(
  visitId: string,
  visitTypeCode: string,
  acteIds: string[]
): Promise<void> {
  const services = await getServicesInDb();
  const visitService =
    services.find((s) => s.code === visitTypeCode && s.category === "visit") ??
    services[0];
  const chosenActes = services.filter(
    (s) => s.category === "acte" && acteIds.includes(s.id)
  );

  await withWriteTx(async (tx) => {
    const vRow = await qGet<{ visit_date: string }>(
      tx,
      "SELECT visit_date FROM visits WHERE id = ?",
      [visitId]
    );
    if (!vRow) throw new Error("الزيارة غير موجودة.");
    await assertDayOpen(String(vRow.visit_date), tx);

    await qRun(
      tx,
      `UPDATE visits
       SET visit_type_code = ?, visit_type_name = ?, base_price = ?, is_urgent = ?, is_control = ?
       WHERE id = ?`,
      [
        visitService.code,
        visitService.nameAr,
        visitService.price,
        visitService.code === "urgence" ? 1 : 0,
        visitService.code === "controle" ? 1 : 0,
        visitId,
      ]
    );
    await qRun(tx, "DELETE FROM visit_services WHERE visit_id = ?", [visitId]);
    for (const acte of chosenActes) {
      await qRun(
        tx,
        `INSERT INTO visit_services (id, visit_id, service_id, service_name, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [
          `vs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          visitId,
          acte.id,
          acte.nameAr,
          acte.price,
          acte.price,
        ]
      );
    }
    await recalcVisitFinancials(tx, visitId);
  });
}

export async function deleteVisitInDb(visitId: string): Promise<void> {
  const db = await ensureDb();
  const row = await qGet<{ visit_date: string; is_manual_debt: number }>(
    db,
    "SELECT visit_date, is_manual_debt FROM visits WHERE id = ?",
    [visitId]
  );
  if (!row) return;
  if (Number(row.is_manual_debt) === 1) {
    throw new Error(
      "لا يمكن حذف الدين نهائياً؛ يتم إقفال الدين فقط عبر تسجيل تسديده."
    );
  }
  await assertDayOpen(String(row.visit_date), db);
  await qRun(db, "DELETE FROM visits WHERE id = ?", [visitId]);
}

export async function archiveVisitFromQueueInDb(visitId: string): Promise<void> {
  const db = await ensureDb();
  const row = await qGet<{
    id: string;
    status: QueueStatus;
    is_manual_debt: number;
  }>(
    db,
    "SELECT id, status, is_manual_debt FROM visits WHERE id = ?",
    [visitId]
  );
  if (!row) throw new Error("الزيارة غير موجودة.");
  if (Number(row.is_manual_debt) === 1) {
    throw new Error("لا يمكن أرشفة سجل دين من الطابور.");
  }
  if (row.status === "داخل الفحص" || row.status === "بانتظار الدفع") {
    throw new Error(
      "لا يمكن إزالة مريض ما زال «داخل الفحص» أو «بانتظار الدفع». أنهِ الفحص والتحصيل أولاً."
    );
  }
  await qRun(
    db,
    "UPDATE visits SET hidden_from_queue = 1, updated_at = ? WHERE id = ?",
    [new Date().toISOString(), visitId]
  );
}

export async function clearFinishedFromQueueInDb(
  date = getTodayServerISO()
): Promise<{ archivedCount: number }> {
  const db = await ensureDb();
  const res = await qRun(
    db,
    `UPDATE visits
     SET hidden_from_queue = 1, updated_at = ?
     WHERE visit_date = ?
       AND is_manual_debt = 0
       AND hidden_from_queue = 0
       AND status IN ('تم الفحص', 'غائب', 'ملغى')`,
    [new Date().toISOString(), date]
  );
  return { archivedCount: res.rowsAffected };
}

// =========================================================================
// Payments & Debts (Crédit / Reste à payer)
// =========================================================================
export async function recordPaymentInDb(
  input: {
    visitId: string;
    amount: number;
    note?: string;
    forceType?: "visit_payment" | "debt_repayment";
  },
  actor: StaffSession
): Promise<void> {
  const today = getTodayServerISO();
  const amt = Math.round(Number(input.amount) || 0);
  if (amt <= 0) throw new Error("يجب أن يكون المبلغ أكبر من 0 دج.");

  await withWriteTx(async (tx) => {
    await assertDayOpen(today, tx);

    const visitRow = await qGet<{
      id: string;
      patient_id: string;
      visit_date: string;
      total_amount: number;
      paid_amount: number;
      debt_amount: number;
    }>(
      tx,
      "SELECT id, patient_id, visit_date, total_amount, paid_amount, debt_amount FROM visits WHERE id = ?",
      [input.visitId]
    );
    if (!visitRow) throw new Error("الزيارة غير موجودة.");

    const clampedAmt = Math.min(amt, Math.max(0, Number(visitRow.debt_amount)));
    if (clampedAmt <= 0) throw new Error("لا يوجد دين متبقٍ لهذه الزيارة.");

    const paymentType: "visit_payment" | "debt_repayment" =
      input.forceType ??
      (String(visitRow.visit_date) < today ? "debt_repayment" : "visit_payment");

    await qRun(
      tx,
      `INSERT INTO payments (id, visit_id, patient_id, amount, payment_date, payment_type, note, recorded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        String(visitRow.id),
        String(visitRow.patient_id),
        clampedAmt,
        today,
        paymentType,
        (input.note ?? "").trim() ||
          (paymentType === "debt_repayment" ? "تسديد دين قديم" : "دفع زيارة"),
        actor.displayName,
        new Date().toISOString(),
      ]
    );
    await recalcVisitFinancials(tx, String(visitRow.id));
  });
}

export async function addDebtInDb(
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
): Promise<DebtItem> {
  const today = getTodayServerISO();
  const amount = Math.round(Number(input.amount) || 0);
  if (amount <= 0) throw new Error("يجب أن يكون مبلغ الدين أكبر من 0 دج.");

  const patientName = input.patientName.trim();
  const patientPhone = input.patientPhone.trim();
  if (!patientName || !patientPhone) {
    throw new Error("اسم المريض الكامل ورقم الهاتف مطلوبان.");
  }

  const paidImmediately = Boolean(input.paidImmediately);
  const dueDate =
    input.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)
      ? input.dueDate
      : today;
  const reasonNote = (input.note ?? "").trim() || "دين مسجل يدوياً";
  const nowIso = new Date().toISOString();

  const visitId = await withWriteTx(async (tx) => {
    if (paidImmediately) {
      await assertDayOpen(today, tx);
    }

    let patientId = input.patientId?.trim() || "";
    if (patientId) {
      const exists = await qGet<{ id: string }>(
        tx,
        "SELECT id FROM patients WHERE id = ?",
        [patientId]
      );
      if (!exists) patientId = "";
    }

    if (!patientId) {
      const normPhone = normalizePhoneDigits(patientPhone);
      if (normPhone.length >= 6) {
        const allPats = await qAll<{ id: string; phone: string }>(
          tx,
          "SELECT id, phone FROM patients"
        );
        const found = allPats.find(
          (p) => normalizePhoneDigits(String(p.phone)) === normPhone
        );
        if (found) patientId = String(found.id);
      }
    }

    if (!patientId) {
      patientId = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await qRun(
        tx,
        "INSERT INTO patients (id, full_name, phone, age, notes, created_at, updated_at) VALUES (?, ?, ?, NULL, '', ?, ?)",
        [patientId, patientName, patientPhone, nowIso, nowIso]
      );
    } else {
      await qRun(
        tx,
        "UPDATE patients SET full_name = ?, phone = ?, updated_at = ? WHERE id = ?",
        [patientName, patientPhone, nowIso, patientId]
      );
    }

    const newVisitId = `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const paidAmount = paidImmediately ? amount : 0;
    const debtAmount = paidImmediately ? 0 : amount;

    await qRun(
      tx,
      `INSERT INTO visits (
        id, queue_number, sort_order, patient_id, visit_date,
        visit_type_code, visit_type_name, status, is_urgent, is_control,
        complaint, base_price, actes_total, total_amount, paid_amount, debt_amount,
        is_manual_debt, recorded_by, hidden_from_queue, created_at, updated_at
      ) VALUES (?, 0, 99999, ?, ?, 'manual_debt', 'دين مسجل', 'دين مسجل', 0, 0, ?, ?, 0, ?, ?, ?, 1, ?, 0, ?, ?)`,
      [
        newVisitId,
        patientId,
        dueDate,
        reasonNote,
        amount,
        amount,
        paidAmount,
        debtAmount,
        actor.displayName,
        nowIso,
        nowIso,
      ]
    );

    if (paidImmediately) {
      await qRun(
        tx,
        `INSERT INTO payments (id, visit_id, patient_id, amount, payment_date, payment_type, note, recorded_by, created_at)
         VALUES (?, ?, ?, ?, ?, 'debt_repayment', ?, ?, ?)`,
        [
          `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          newVisitId,
          patientId,
          amount,
          today,
          `تم الدفع مباشرة — ${reasonNote}`,
          actor.displayName,
          nowIso,
        ]
      );
    }

    return newVisitId;
  });

  const all = paidImmediately
    ? await getSettledDebtsInDb()
    : (await getPatientDebtsInDb()).flatMap((g) => g.unpaidVisits);
  return all.find((x) => x.visitId === visitId)!;
}

export async function updateDebtMetaInDb(input: {
  visitId: string;
  patientPhone: string;
  note: string;
}): Promise<void> {
  const cleanPhone = input.patientPhone.trim();
  const cleanNote = input.note.trim();
  const nowIso = new Date().toISOString();

  await withWriteTx(async (tx) => {
    const row = await qGet<{ id: string; patient_id: string }>(
      tx,
      "SELECT id, patient_id FROM visits WHERE id = ?",
      [input.visitId]
    );
    if (!row) throw new Error("سجل الدين غير موجود.");
    await qRun(
      tx,
      "UPDATE visits SET complaint = ?, updated_at = ? WHERE id = ?",
      [cleanNote, nowIso, String(row.id)]
    );
    if (cleanPhone) {
      await qRun(
        tx,
        "UPDATE patients SET phone = ?, updated_at = ? WHERE id = ?",
        [cleanPhone, nowIso, String(row.patient_id)]
      );
    }
  });
}

async function loadDebtItemsByCondition(settled: boolean): Promise<DebtItem[]> {
  const db = await ensureDb();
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

  const [rows, vsRows, payRows] = await Promise.all([
    qAll<{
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
    }>(db, sql),
    qAll<{ visit_id: string; service_name: string }>(
      db,
      "SELECT visit_id, service_name FROM visit_services"
    ),
    qAll<{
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
    }>(
      db,
      `SELECT pay.*, p.full_name as patient_name
       FROM payments pay
       JOIN patients p ON p.id = pay.patient_id
       ORDER BY pay.payment_date DESC, pay.created_at DESC`
    ),
  ]);

  const vsMap = new Map<string, string[]>();
  for (const r of vsRows) {
    const vid = String(r.visit_id);
    const arr = vsMap.get(vid) ?? [];
    arr.push(String(r.service_name));
    vsMap.set(vid, arr);
  }

  const payMap = new Map<string, PaymentRecord[]>();
  for (const p of payRows) {
    const vid = String(p.visit_id);
    const arr = payMap.get(vid) ?? [];
    arr.push({
      id: String(p.id),
      visitId: vid,
      patientId: String(p.patient_id),
      patientName: String(p.patient_name),
      amount: Number(p.amount),
      paymentDate: String(p.payment_date),
      paymentType: p.payment_type,
      note: String(p.note ?? ""),
      recordedBy: String(p.recorded_by ?? ""),
      createdAt: String(p.created_at),
    });
    payMap.set(vid, arr);
  }

  return rows.map((r) => {
    const vid = String(r.visit_id);
    const extras = vsMap.get(vid) ?? [];
    const payments = payMap.get(vid) ?? [];
    const fallbackRecorder =
      String(r.recorded_by ?? "").trim() ||
      payments[payments.length - 1]?.recordedBy ||
      "أمينة بن علي (السكرتيرة)";
    const isManual = Number(r.is_manual_debt) === 1;
    const summary = isManual
      ? String(r.complaint ?? "").trim() || "دين مسجل يدوياً"
      : [String(r.visit_type_name), ...extras].join(" + ");

    return {
      visitId: vid,
      patientId: String(r.patient_id),
      patientName: String(r.patient_name),
      patientPhone: String(r.patient_phone),
      visitDate: String(r.visit_date),
      visitTypeName: String(r.visit_type_name),
      complaint: String(r.complaint ?? ""),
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

export async function getPatientDebtsInDb(): Promise<PatientDebtGroup[]> {
  const items = await loadDebtItemsByCondition(false);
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

export async function getSettledDebtsInDb(): Promise<DebtItem[]> {
  return loadDebtItemsByCondition(true);
}

// =========================================================================
// Daily Cash Register Closing (Clôture de caisse)
// =========================================================================
export async function getDailyClosingSummary(
  date = getTodayServerISO()
): Promise<DailyClosingSummary> {
  const db = await ensureDb();

  const [closingRow, completedStats, waitingRow, oldDebtPaidRow, paymentsRows] =
    await Promise.all([
      qGet<{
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
      }>(db, "SELECT * FROM daily_closings WHERE closing_date = ?", [date]),
      qGet<{ cnt: number; total_billed: number; new_debts: number }>(
        db,
        `SELECT
          COUNT(*) as cnt,
          COALESCE(SUM(total_amount), 0) as total_billed,
          COALESCE(SUM(debt_amount), 0) as new_debts
         FROM visits
         WHERE visit_date = ? AND status = 'تم الفحص'`,
        [date]
      ),
      qGet<{ cnt: number }>(
        db,
        "SELECT COUNT(*) as cnt FROM visits WHERE visit_date = ? AND status IN ('في الانتظار', 'داخل الفحص')",
        [date]
      ),
      qGet<{ total: number }>(
        db,
        "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE payment_date = ? AND payment_type = 'debt_repayment'",
        [date]
      ),
      qAll<{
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
      }>(
        db,
        `SELECT pay.*, p.full_name as patient_name
         FROM payments pay
         JOIN patients p ON p.id = pay.patient_id
         WHERE pay.payment_date = ?
         ORDER BY pay.created_at DESC`,
        [date]
      ),
    ]);

  const closingRecord: DailyClosingRecord | null = closingRow
    ? {
        id: String(closingRow.id),
        closingDate: String(closingRow.closing_date),
        completedVisitsCount: Number(closingRow.completed_visits_count),
        totalBilledToday: Number(closingRow.total_billed_today),
        newDebtsToday: Number(closingRow.new_debts_today),
        oldDebtRepaymentsToday: Number(closingRow.old_debt_repayments_today),
        expectedCash: Number(closingRow.expected_cash),
        actualCash: Number(closingRow.actual_cash),
        variance: Number(closingRow.variance),
        note: String(closingRow.note ?? ""),
        closedBy: String(closingRow.closed_by),
        closedAt: String(closingRow.closed_at),
      }
    : null;

  const totalBilledToday = Number(completedStats?.total_billed || 0);
  const newDebtsToday = Number(completedStats?.new_debts || 0);
  const oldDebtRepaymentsToday = Number(oldDebtPaidRow?.total || 0);
  const expectedCash =
    totalBilledToday - newDebtsToday + oldDebtRepaymentsToday;

  return {
    date,
    isClosed: Boolean(closingRecord),
    closingRecord,
    completedVisitsCount: Number(completedStats?.cnt || 0),
    waitingVisitsCount: Number(waitingRow?.cnt || 0),
    totalBilledToday,
    newDebtsToday,
    oldDebtRepaymentsToday,
    expectedCash,
    todayPayments: paymentsRows.map((p) => ({
      id: String(p.id),
      visitId: String(p.visit_id),
      patientId: String(p.patient_id),
      patientName: String(p.patient_name),
      amount: Number(p.amount),
      paymentDate: String(p.payment_date),
      paymentType: p.payment_type,
      note: String(p.note ?? ""),
      recordedBy: String(p.recorded_by),
      createdAt: String(p.created_at),
    })),
  };
}

export async function closeDailyRegisterInDb(
  date: string,
  actualCash: number,
  note: string,
  actor: StaffSession
): Promise<DailyClosingRecord> {
  const db = await ensureDb();
  if (await isDayClosed(date, db)) {
    throw new DayClosedError(date);
  }
  const summary = await getDailyClosingSummary(date);
  const safeActual = Math.max(0, Math.round(Number(actualCash) || 0));
  const variance = safeActual - summary.expectedCash;
  const id = `close-${date}`;
  const closedAt = new Date().toISOString();

  await qRun(
    db,
    `INSERT INTO daily_closings (
      id, closing_date, completed_visits_count, total_billed_today,
      new_debts_today, old_debt_repayments_today, expected_cash,
      actual_cash, variance, note, closed_by, closed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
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
      closedAt,
    ]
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

export async function getDailyClosingsHistory(): Promise<DailyClosingRecord[]> {
  const db = await ensureDb();
  const rows = await qAll<{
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
  }>(db, "SELECT * FROM daily_closings ORDER BY closing_date DESC LIMIT 30");

  return rows.map((r) => ({
    id: String(r.id),
    closingDate: String(r.closing_date),
    completedVisitsCount: Number(r.completed_visits_count),
    totalBilledToday: Number(r.total_billed_today),
    newDebtsToday: Number(r.new_debts_today),
    oldDebtRepaymentsToday: Number(r.old_debt_repayments_today),
    expectedCash: Number(r.expected_cash),
    actualCash: Number(r.actual_cash),
    variance: Number(r.variance),
    note: String(r.note ?? ""),
    closedBy: String(r.closed_by),
    closedAt: String(r.closed_at),
  }));
}

// =========================================================================
// Expenses, Comparison Months & Monthly Net Profit Report (DOCTOR ONLY)
// =========================================================================
export async function addExpenseInDb(
  input: {
    title: string;
    expenseType: ExpenseType;
    category: string;
    amount: number;
    expenseDate: string;
    note?: string;
  },
  actor: StaffSession
): Promise<ExpenseRecord> {
  const db = await ensureDb();
  const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const date = input.expenseDate || getTodayServerISO();
  const monthKey = date.slice(0, 7);
  const amount = Math.max(0, Math.round(Number(input.amount) || 0));
  const createdAt = new Date().toISOString();

  await qRun(
    db,
    `INSERT INTO expenses (id, title, expense_type, category, amount, expense_date, month_key, note, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.title.trim(),
      input.expenseType,
      input.category.trim(),
      amount,
      date,
      monthKey,
      (input.note ?? "").trim(),
      actor.displayName,
      createdAt,
    ]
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

export async function deleteExpenseInDb(id: string): Promise<void> {
  const db = await ensureDb();
  await qRun(db, "DELETE FROM expenses WHERE id = ?", [id]);
}

export async function addComparisonMonthInDb(monthKey: string): Promise<string> {
  const db = await ensureDb();
  const clean = monthKey.trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(clean)) {
    throw new Error("صيغة الشهر أو السنة غير صالحة.");
  }
  const existing = await qGet<{ month_key: string }>(
    db,
    "SELECT month_key FROM comparison_months WHERE month_key = ?",
    [clean]
  );
  if (existing) {
    throw new Error(`الشهر «${formatMonthLabelDZ(clean)}» مضاف بالفعل في المقارنة.`);
  }
  await qRun(
    db,
    "INSERT INTO comparison_months (month_key, created_at) VALUES (?, ?)",
    [clean, new Date().toISOString()]
  );
  return clean;
}

export async function removeComparisonMonthInDb(monthKey: string): Promise<void> {
  const db = await ensureDb();
  await qRun(db, "DELETE FROM comparison_months WHERE month_key = ?", [
    monthKey.trim(),
  ]);
}

export type FinanceResetScope =
  | "income"
  | "debts"
  | "expenses"
  | "profit"
  | "chart_previous"
  | "chart_all";

async function zeroPaymentsForMonth(
  exec: SqlExecutor,
  monthKey: string
): Promise<void> {
  const visitRows = await qAll<{ visit_id: string }>(
    exec,
    "SELECT DISTINCT visit_id FROM payments WHERE substr(payment_date, 1, 7) = ?",
    [monthKey]
  );

  await qRun(
    exec,
    "DELETE FROM payments WHERE substr(payment_date, 1, 7) = ?",
    [monthKey]
  );

  const nowIso = new Date().toISOString();
  for (const row of visitRows) {
    const vid = String(row.visit_id);
    const v = await qGet<{ visit_date: string }>(
      exec,
      "SELECT visit_date FROM visits WHERE id = ?",
      [vid]
    );
    if (!v) continue;

    if (String(v.visit_date).slice(0, 7) === monthKey) {
      await qRun(exec, "DELETE FROM visit_services WHERE visit_id = ?", [vid]);
      await qRun(
        exec,
        `UPDATE visits
         SET base_price = 0, actes_total = 0, total_amount = 0, paid_amount = 0, debt_amount = 0, updated_at = ?
         WHERE id = ?`,
        [nowIso, vid]
      );
    } else {
      const paidRow = await qGet<{ total: number }>(
        exec,
        "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE visit_id = ?",
        [vid]
      );
      const newPaid = Number(paidRow?.total || 0);
      await qRun(
        exec,
        `UPDATE visits
         SET paid_amount = ?, total_amount = ?, debt_amount = 0, updated_at = ?
         WHERE id = ?`,
        [newPaid, newPaid, nowIso, vid]
      );
    }
  }
}

export async function resetFinanceDataInDb(input: {
  scope: FinanceResetScope;
  monthKey: string;
}): Promise<void> {
  const safeMonth = /^\d{4}-\d{2}$/.test(input.monthKey)
    ? input.monthKey
    : getTodayServerISO().slice(0, 7);
  const nowIso = new Date().toISOString();

  await withWriteTx(async (tx) => {
    switch (input.scope) {
      case "income": {
        await zeroPaymentsForMonth(tx, safeMonth);
        break;
      }
      case "expenses": {
        await qRun(tx, "DELETE FROM expenses WHERE month_key = ?", [safeMonth]);
        break;
      }
      case "profit": {
        await zeroPaymentsForMonth(tx, safeMonth);
        await qRun(tx, "DELETE FROM expenses WHERE month_key = ?", [safeMonth]);
        break;
      }
      case "debts": {
        await qRun(
          tx,
          `UPDATE visits
           SET
             debt_amount = 0,
             total_amount = paid_amount,
             base_price = CASE WHEN paid_amount > actes_total THEN paid_amount - actes_total ELSE 0 END,
             actes_total = CASE WHEN paid_amount < actes_total THEN paid_amount ELSE actes_total END,
             status = CASE WHEN is_manual_debt = 1 THEN 'ملغى' ELSE status END,
             updated_at = ?
           WHERE status != 'ملغى' AND debt_amount > 0`,
          [nowIso]
        );
        break;
      }
      case "chart_previous": {
        const compRows = await qAll<{ month_key: string }>(
          tx,
          "SELECT month_key FROM comparison_months WHERE month_key != ?",
          [safeMonth]
        );
        for (const row of compRows) {
          const mk = String(row.month_key);
          await zeroPaymentsForMonth(tx, mk);
          await qRun(tx, "DELETE FROM expenses WHERE month_key = ?", [mk]);
          await qRun(tx, "DELETE FROM comparison_months WHERE month_key = ?", [
            mk,
          ]);
        }
        break;
      }
      case "chart_all": {
        const compRows = await qAll<{ month_key: string }>(
          tx,
          "SELECT month_key FROM comparison_months"
        );
        for (const row of compRows) {
          const mk = String(row.month_key);
          await zeroPaymentsForMonth(tx, mk);
          await qRun(tx, "DELETE FROM expenses WHERE month_key = ?", [mk]);
        }
        await qRun(tx, "DELETE FROM comparison_months");
        break;
      }
      default:
        throw new Error("نطاق التصفير غير صالح.");
    }
  });
}

export async function getMonthlyFinanceReport(
  monthKey = getTodayServerISO().slice(0, 7)
): Promise<MonthlyFinanceReport> {
  const db = await ensureDb();

  const [payRow, debtRow, expenseRows, compMonths] = await Promise.all([
    qGet<{
      total_cash: number;
      visit_cash: number;
      debt_cash: number;
    }>(
      db,
      `SELECT
        COALESCE(SUM(amount), 0) as total_cash,
        COALESCE(SUM(CASE WHEN payment_type = 'visit_payment' THEN amount ELSE 0 END), 0) as visit_cash,
        COALESCE(SUM(CASE WHEN payment_type = 'debt_repayment' THEN amount ELSE 0 END), 0) as debt_cash
       FROM payments
       WHERE substr(payment_date, 1, 7) = ?`,
      [monthKey]
    ),
    qGet<{ total: number }>(
      db,
      "SELECT COALESCE(SUM(debt_amount), 0) as total FROM visits WHERE status NOT IN ('ملغى', 'بانتظار الدفع', 'غائب') AND debt_amount > 0"
    ),
    qAll<{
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
    }>(
      db,
      "SELECT * FROM expenses WHERE month_key = ? ORDER BY expense_date DESC, created_at DESC",
      [monthKey]
    ),
    qAll<{ month_key: string }>(
      db,
      "SELECT month_key FROM comparison_months ORDER BY month_key ASC"
    ),
  ]);

  const fixedExpensesTotal = expenseRows
    .filter((e) => e.expense_type === "fixed")
    .reduce((s, e) => s + Number(e.amount), 0);
  const variableExpensesTotal = expenseRows
    .filter((e) => e.expense_type === "variable")
    .reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = fixedExpensesTotal + variableExpensesTotal;
  const totalCashCollected = Number(payRow?.total_cash || 0);
  const netProfit = totalCashCollected - totalExpenses;

  const monthlySeries: MonthlyChartPoint[] = await Promise.all(
    compMonths.map(async (row) => {
      const mk = String(row.month_key);
      const [pSum, eSum, vCnt] = await Promise.all([
        qGet<{ s: number }>(
          db,
          "SELECT COALESCE(SUM(amount), 0) as s FROM payments WHERE substr(payment_date, 1, 7) = ?",
          [mk]
        ),
        qGet<{ s: number }>(
          db,
          "SELECT COALESCE(SUM(amount), 0) as s FROM expenses WHERE month_key = ?",
          [mk]
        ),
        qGet<{ c: number }>(
          db,
          "SELECT COUNT(*) as c FROM visits WHERE substr(visit_date, 1, 7) = ? AND status != 'ملغى' AND is_manual_debt = 0",
          [mk]
        ),
      ]);
      const inc = Number(pSum?.s || 0);
      const exp = Number(eSum?.s || 0);
      return {
        monthKey: mk,
        monthLabel: formatMonthLabelDZ(mk),
        incomeCash: inc,
        expensesTotal: exp,
        netProfit: inc - exp,
        visitsCount: Number(vCnt?.c || 0),
      };
    })
  );

  return {
    monthKey,
    totalCashCollected,
    visitCashCollected: Number(payRow?.visit_cash || 0),
    debtRepaymentsCollected: Number(payRow?.debt_cash || 0),
    outstandingDebtsTotal: Number(debtRow?.total || 0),
    totalExpenses,
    fixedExpensesTotal,
    variableExpensesTotal,
    netProfit,
    expenses: expenseRows.map((e) => ({
      id: String(e.id),
      title: String(e.title),
      expenseType: e.expense_type,
      category: String(e.category),
      amount: Number(e.amount),
      expenseDate: String(e.expense_date),
      monthKey: String(e.month_key),
      note: String(e.note ?? ""),
      createdBy: String(e.created_by),
      createdAt: String(e.created_at),
    })),
    monthlySeries,
  };
}

// =========================================================================
// Hybrid Appointment Requests (Demande de RDV)
// =========================================================================
function mapAppointmentRequestRow(r: {
  id: string;
  patient_name: string;
  phone: string;
  preferred_date: string;
  preferred_time?: string | null;
  notes: string;
  status: string;
  created_at: string;
}): AppointmentRequestRecord {
  const status: AppointmentRequestStatus =
    r.status === "confirmed" ||
    r.status === "cancelled" ||
    r.status === "converted_to_queue"
      ? r.status
      : "pending";
  return {
    id: String(r.id),
    patientName: String(r.patient_name),
    phone: String(r.phone),
    preferredDate: String(r.preferred_date),
    preferredTime: String(r.preferred_time ?? ""),
    notes: String(r.notes ?? ""),
    status,
    createdAt: String(r.created_at),
  };
}

export async function getAppointmentRequestsInDb(): Promise<
  AppointmentRequestRecord[]
> {
  const db = await ensureDb();
  const rows = await qAll<{
    id: string;
    patient_name: string;
    phone: string;
    preferred_date: string;
    preferred_time: string;
    notes: string;
    status: string;
    created_at: string;
  }>(
    db,
    `SELECT id, patient_name, phone, preferred_date, preferred_time, notes, status, created_at
     FROM appointment_requests
     ORDER BY
       CASE status
         WHEN 'pending' THEN 0
         WHEN 'confirmed' THEN 1
         WHEN 'converted_to_queue' THEN 2
         ELSE 3
       END ASC,
       created_at DESC`
  );
  return rows.map(mapAppointmentRequestRow);
}

export async function createAppointmentRequestInDb(input: {
  patientName: string;
  phone: string;
  preferredDate: string;
  preferredTime: string;
  notes?: string;
}): Promise<AppointmentRequestRecord> {
  const patientName = input.patientName.trim();
  const phone = input.phone.trim();
  const preferredDate = input.preferredDate.trim();
  const preferredTime = input.preferredTime.trim();
  const notes = (input.notes ?? "").trim();

  if (!patientName || patientName.length < 2) {
    throw new Error("يرجى إدخال الاسم الكامل.");
  }
  if (!phone || normalizePhoneDigits(phone).length < 6) {
    throw new Error("يرجى إدخال رقم هاتف صحيح.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    throw new Error("يرجى اختيار اليوم المفضل للموعد.");
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(preferredTime)) {
    throw new Error("يرجى اختيار الوقت المفضل للموعد.");
  }
  if (!PREFERRED_TIME_SLOT_VALUES.has(preferredTime)) {
    throw new Error(
      "الوقت المختار خارج أوقات المواعيد المتاحة (من 09:00 صباحاً حتى 17:30، باستثناء استراحة الغداء 12:30–13:30)."
    );
  }

  const { dateISO: todayAlgiers, minutes: nowMinutesAlgiers } =
    getNowAlgiersDateAndMinutes();
  if (preferredDate < todayAlgiers) {
    throw new Error(
      "لا يمكن اختيار يوم قد مضى، يرجى اختيار اليوم أو يوم قادم."
    );
  }
  if (preferredDate === todayAlgiers) {
    const slotMinutes = timeSlotToMinutes(preferredTime);
    if (slotMinutes <= nowMinutesAlgiers) {
      if (nowMinutesAlgiers >= 17 * 60 + 30) {
        throw new Error("انتهت أوقات الحجز لهذا اليوم، يرجى اختيار يوم آخر.");
      }
      throw new Error(
        "هذا الوقت قد مضى بالفعل، يرجى اختيار وقت قادم لهذا اليوم أو يوم آخر."
      );
    }
  }

  const db = await ensureDb();
  const id = `rdv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();

  await qRun(
    db,
    `INSERT INTO appointment_requests (
      id, patient_name, phone, preferred_date, preferred_time, notes, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [id, patientName, phone, preferredDate, preferredTime, notes, nowIso]
  );

  return {
    id,
    patientName,
    phone,
    preferredDate,
    preferredTime,
    notes,
    status: "pending",
    createdAt: nowIso,
  };
}

export async function updateAppointmentRequestStatusInDb(
  id: string,
  status: "pending" | "confirmed" | "cancelled"
): Promise<AppointmentRequestRecord> {
  const db = await ensureDb();
  const existing = await qGet<{ id: string }>(
    db,
    "SELECT id FROM appointment_requests WHERE id = ?",
    [id]
  );
  if (!existing) {
    throw new Error("طلب الموعد غير موجود.");
  }
  await qRun(
    db,
    "UPDATE appointment_requests SET status = ? WHERE id = ?",
    [status, id]
  );
  const updated = await qGet<{
    id: string;
    patient_name: string;
    phone: string;
    preferred_date: string;
    preferred_time: string;
    notes: string;
    status: string;
    created_at: string;
  }>(
    db,
    "SELECT id, patient_name, phone, preferred_date, preferred_time, notes, status, created_at FROM appointment_requests WHERE id = ?",
    [id]
  );
  return mapAppointmentRequestRow(updated!);
}

export async function deleteAppointmentRequestInDb(id: string): Promise<void> {
  const db = await ensureDb();
  await qRun(db, "DELETE FROM appointment_requests WHERE id = ?", [id]);
}

export async function getBookedTimeSlotsForDateInDb(
  preferredDate: string
): Promise<string[]> {
  const cleaned = preferredDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    throw new Error("صيغة التاريخ غير صالحة.");
  }

  const db = await ensureDb();
  const rows = await qAll<{ preferred_time: string }>(
    db,
    `SELECT DISTINCT preferred_time
     FROM appointment_requests
     WHERE preferred_date = ?
       AND status IN ('pending', 'confirmed', 'converted_to_queue')
       AND preferred_time IS NOT NULL
       AND preferred_time != ''`,
    [cleaned]
  );

  return rows
    .map((r) => String(r.preferred_time).trim())
    .filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))
    .sort();
}

export async function lookupAppointmentRequestsByPhoneInDb(
  phone: string
): Promise<PublicAppointmentStatusItem[]> {
  const normInput = normalizePhoneDigits(phone).replace(/\D/g, "");
  if (normInput.length < 8) {
    throw new Error("يرجى إدخال رقم هاتف صحيح (8 أرقام على الأقل).");
  }

  const db = await ensureDb();
  const rows = await qAll<{
    id: string;
    patient_name: string;
    phone: string;
    preferred_date: string;
    preferred_time: string;
    status: string;
    created_at: string;
  }>(
    db,
    `SELECT id, patient_name, phone, preferred_date, preferred_time, status, created_at
     FROM appointment_requests
     ORDER BY created_at DESC`
  );

  return rows
    .filter((r) => normalizePhoneDigits(r.phone).replace(/\D/g, "") === normInput)
    .map((r) => {
      const status: AppointmentRequestStatus =
        r.status === "confirmed" ||
        r.status === "cancelled" ||
        r.status === "converted_to_queue"
          ? r.status
          : "pending";
      return {
        id: String(r.id),
        patientNameMasked: maskPatientName(String(r.patient_name)),
        preferredDate: String(r.preferred_date),
        preferredTime: String(r.preferred_time ?? ""),
        status,
        createdAt: String(r.created_at),
      };
    });
}

export async function convertAppointmentRequestToQueueInDb(
  id: string,
  actor: StaffSession
): Promise<{
  request: AppointmentRequestRecord;
  visitId: string;
  visitDate: string;
  queueNumber: number;
}> {
  const today = getTodayServerISO();
  const nowIso = new Date().toISOString();

  return await withWriteTx(async (tx) => {
    const reqRow = await qGet<{
      id: string;
      patient_name: string;
      phone: string;
      preferred_date: string;
      preferred_time: string;
      notes: string;
      status: string;
      created_at: string;
    }>(
      tx,
      "SELECT id, patient_name, phone, preferred_date, preferred_time, notes, status, created_at FROM appointment_requests WHERE id = ?",
      [id]
    );
    if (!reqRow) {
      throw new Error("طلب الموعد غير موجود.");
    }
    if (reqRow.status === "converted_to_queue") {
      throw new Error("تم إدخال هذا الطلب مسبقاً إلى الطابور.");
    }

    // Use the patient's preferred_date so future appointments go to their own day's queue!
    const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(reqRow.preferred_date.trim())
      ? reqRow.preferred_date.trim()
      : today;

    await assertDayOpen(targetDate, tx);

    // Match existing patient by phone or create a new record
    let patientId = "";
    const normPhone = normalizePhoneDigits(reqRow.phone);
    if (normPhone.length >= 6) {
      const allPats = await qAll<{ id: string; phone: string }>(
        tx,
        "SELECT id, phone FROM patients"
      );
      const found = allPats.find(
        (p) => normalizePhoneDigits(String(p.phone)) === normPhone
      );
      if (found) patientId = String(found.id);
    }

    if (!patientId) {
      patientId = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await qRun(
        tx,
        "INSERT INTO patients (id, full_name, phone, age, notes, created_at, updated_at) VALUES (?, ?, ?, NULL, '', ?, ?)",
        [patientId, reqRow.patient_name.trim(), reqRow.phone.trim(), nowIso, nowIso]
      );
    } else {
      await qRun(
        tx,
        "UPDATE patients SET full_name = ?, phone = ?, updated_at = ? WHERE id = ?",
        [reqRow.patient_name.trim(), reqRow.phone.trim(), nowIso, patientId]
      );
    }

    // Independent queue numbering per visit_date (starts at #1 for every day)
    const qRow = await qGet<{ max_q: number; max_s: number }>(
      tx,
      "SELECT COALESCE(MAX(queue_number), 0) as max_q, COALESCE(MAX(sort_order), 0) as max_s FROM visits WHERE visit_date = ?",
      [targetDate]
    );
    const queueNumber = Number(qRow?.max_q ?? 0) + 1;
    const sortOrder = Number(qRow?.max_s ?? 0) + 10;
    const visitId = `vis-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    await qRun(
      tx,
      `INSERT INTO visits (
        id, queue_number, sort_order, patient_id, visit_date,
        visit_type_code, visit_type_name, status, is_urgent, is_control,
        complaint, base_price, actes_total, total_amount, paid_amount, debt_amount,
        is_manual_debt, recorded_by, hidden_from_queue, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'pending', 'بانتظار تحديد الطبيب', 'في الانتظار', 0, 0, ?, 0, 0, 0, 0, 0, 0, ?, 0, ?, ?)`,
      [
        visitId,
        queueNumber,
        sortOrder,
        patientId,
        targetDate,
        (reqRow.notes ?? "").trim(),
        actor.displayName,
        nowIso,
        nowIso,
      ]
    );

    await qRun(
      tx,
      "UPDATE appointment_requests SET status = 'converted_to_queue' WHERE id = ?",
      [id]
    );

    return {
      request: mapAppointmentRequestRow({
        ...reqRow,
        status: "converted_to_queue",
      }),
      visitId,
      visitDate: targetDate,
      queueNumber,
    };
  });
}
