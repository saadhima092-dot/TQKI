"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { BoneIcon } from "@/components/OrthoIcons";
import { StaffLoginGate } from "@/components/dashboard/StaffLoginGate";
import { WaitingRoomAndEHRTab } from "@/components/dashboard/WaitingRoomAndEHRTab";
import { FinancialAnalyticsTab } from "@/components/dashboard/FinancialAnalyticsTab";
import { PrescriptionAndInventoryTab } from "@/components/dashboard/PrescriptionAndInventoryTab";
import { ClinicSettingsAndOverrideTab } from "@/components/dashboard/ClinicSettingsAndOverrideTab";
import { LUXURY_EASE } from "@/components/MotionPrimitives";

type DashboardSection =
  | "queue-ehr"
  | "finance"
  | "rx-inventory"
  | "settings-override";

export default function DoctorAndStaffDashboardPage() {
  const {
    hydrated,
    backendMode,
    clinicSettings,
    staffSession,
    queueMetrics,
    switchDemoRole,
    signOutStaff,
  } = useClinic();

  const [activeSection, setActiveSection] =
    useState<DashboardSection>("queue-ehr");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-[#0F172A] font-bold">
        جارٍ تحميل لوحة إدارة العيادة...
      </div>
    );
  }

  if (!staffSession) {
    return <StaffLoginGate />;
  }

  const isDoctor = staffSession.role === "doctor";

  const navItems: {
    id: DashboardSection;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "queue-ehr",
      label: "جدول اليوم والملف الطبي",
      icon: (
        <svg
          className="w-5 h-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      ),
    },
    {
      id: "finance",
      label: "الحسابات والفائدة الشهرية",
      icon: (
        <svg
          className="w-5 h-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M3 3v18h18" />
          <path d="m19 9-5 5-4-4-3 3" />
        </svg>
      ),
    },
    {
      id: "rx-inventory",
      label: isDoctor ? "منشئ الوصفات والمخزون" : "مخزون المستلزمات",
      icon: (
        <svg
          className="w-5 h-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
          <rect x="9" y="3" width="6" height="4" rx="1" />
          <path d="M9 12h6M9 16h4" />
        </svg>
      ),
    },
    {
      id: "settings-override",
      label: "إعدادات العيادة والتحكم اليدوي",
      icon: (
        <svg
          className="w-5 h-5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Collapsible Modern SaaS Sidebar */}
      <motion.aside
        animate={{ width: sidebarCollapsed ? 88 : 284 }}
        transition={{ duration: 0.28, ease: LUXURY_EASE }}
        className="no-print w-full lg:w-[284px] bg-[#0F172A] text-white flex flex-col justify-between shrink-0 lg:sticky lg:top-0 lg:h-screen border-l border-white/10 overflow-hidden"
      >
        <div className="p-4 sm:p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
            <Link
              href="/"
              className="flex items-center gap-3 min-w-0"
              title={clinicSettings.clinicName}
            >
              <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0D9488] to-[#14B8A6] text-white flex items-center justify-center shrink-0 shadow-sm">
                <BoneIcon className="w-5 h-5" />
              </span>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <h1 className="font-heading text-sm font-bold leading-tight text-white truncate">
                    {clinicSettings.doctorName}
                  </h1>
                  <span className="text-[11px] text-slate-400 block truncate">
                    إدارة العيادة المتكاملة
                  </span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-expanded={!sidebarCollapsed}
              aria-label={
                sidebarCollapsed
                  ? "توسيع القائمة الجانبية"
                  : "طي القائمة الجانبية"
              }
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors shrink-0 cursor-pointer"
            >
              <svg
                className={`w-4 h-4 transition-transform ${
                  sidebarCollapsed ? "rotate-180" : ""
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path
                  d="m9 18 6-6-6-6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>

          {!sidebarCollapsed ? (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#5EEAD4] font-bold">
                  <span
                    className="w-2 h-2 rounded-full bg-[#0D9488] animate-pulse"
                    aria-hidden="true"
                  />
                  {isDoctor ? "صلاحية الطبيب الكاملة" : "صلاحية سكرتير الاستقبال"}
                </span>
              </div>
              <p className="font-heading text-sm font-bold text-white truncate">
                {staffSession.displayName}
              </p>
              <button
                type="button"
                onClick={() =>
                  switchDemoRole(isDoctor ? "secretary" : "doctor")
                }
                className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-100 transition-colors cursor-pointer"
              >
                التبديل إلى: {isDoctor ? "سكرتير الاستقبال" : "طبيب العظام"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchDemoRole(isDoctor ? "secretary" : "doctor")}
              title={`الحساب الحالي: ${staffSession.displayName}`}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#5EEAD4] cursor-pointer"
            >
              {isDoctor ? "طبيب" : "مكتب"}
            </button>
          )}

          <nav aria-label="أقسام لوحة التحكم" className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  title={item.label}
                  className={`relative w-full text-right px-3.5 py-3 rounded-xl text-sm font-bold transition-colors flex items-center gap-3 cursor-pointer ${
                    active ? "text-white" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="saasSidebarActivePill"
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-[#0D9488]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3 w-full">
                    {item.icon}
                    {!sidebarCollapsed && (
                      <span className="flex-1 truncate">{item.label}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2">
          {!sidebarCollapsed && (
            <div className="px-3 py-2 rounded-xl bg-white/5 text-[11px] text-slate-300 flex items-center justify-between">
              <span>قاعدة البيانات:</span>
              <strong className="text-[#5EEAD4]">
                {backendMode === "sqlite"
                  ? "SQLite متصلة (WAL)"
                  : backendMode === "firebase"
                  ? "Firebase Cloud متصل"
                  : "مزامنة فورية"}
              </strong>
            </div>
          )}
          <Link
            href="/"
            title="معاينة موقع المريض"
            className="block text-center py-2.5 px-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#5EEAD4]"
          >
            {sidebarCollapsed ? "↗" : "معاينة موقع المريض والعداد الحي ↗"}
          </Link>
          <button
            type="button"
            onClick={signOutStaff}
            title="تسجيل الخروج"
            className="w-full py-2.5 px-3 rounded-xl border border-white/15 hover:bg-[#DC2626] text-xs font-bold text-white transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? "خروج" : "تسجيل الخروج"}
          </button>
        </div>
      </motion.aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-6 py-3.5">
          <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#0F172A] text-white rounded-2xl px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-slate-300">
                الرقم الحالي داخل غرفة الفحص
              </span>
              <strong className="font-heading text-xl font-extrabold text-[#5EEAD4] tabular-nums">
                {queueMetrics.currentExamQueueNumber
                  ? `#${queueMetrics.currentExamQueueNumber}`
                  : "متاح"}
              </strong>
            </div>

            <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-[#475569]">
                المنتظرون في القاعة الآن
              </span>
              <strong className="font-heading text-xl font-extrabold text-[#0F172A] tabular-nums">
                {queueMetrics.waitingCount} مرضى
              </strong>
            </div>

            <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-[#475569]">
                الحالات المكتملة اليوم
              </span>
              <strong className="font-heading text-xl font-extrabold text-[#0D9488] tabular-nums">
                {queueMetrics.completedCount} مريضاً
              </strong>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeSection === "queue-ehr" && (
            <WaitingRoomAndEHRTab role={staffSession.role} />
          )}

          {activeSection === "finance" && <FinancialAnalyticsTab />}

          {activeSection === "rx-inventory" && (
            <PrescriptionAndInventoryTab role={staffSession.role} />
          )}

          {activeSection === "settings-override" && (
            <ClinicSettingsAndOverrideTab />
          )}
        </main>
      </div>
    </div>
  );
}
