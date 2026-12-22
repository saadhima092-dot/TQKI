"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useClinic } from "@/lib/clinic-store";
import { formatMoneyDZD, getClinicStatusMeta } from "@/lib/seed-data";
import { StaffLoginGate } from "@/components/dashboard/StaffLoginGate";
import { QueueManagementTab } from "@/components/dashboard/QueueManagementTab";
import { AppointmentRequestsTab } from "@/components/dashboard/AppointmentRequestsTab";
import { DebtsTab } from "@/components/dashboard/DebtsTab";
import { CashClosingTab } from "@/components/dashboard/CashClosingTab";
import { ProfitAndExpensesTab } from "@/components/dashboard/ProfitAndExpensesTab";
import { ServicesAndSettingsTab } from "@/components/dashboard/ServicesAndSettingsTab";

type DashboardTabId =
  | "queue"
  | "requests"
  | "debts"
  | "closing"
  | "finance"
  | "settings";

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    hydrated,
    staffSession,
    signOutStaff,
    clinicSettings,
    queueMetrics,
    dashboard,
  } = useClinic();

  const [activeTab, setActiveTab] = useState<DashboardTabId>("queue");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isDoctor = staffSession?.role === "doctor";
  const defaultTabForRole: DashboardTabId = isDoctor ? "closing" : "queue";
  const profitEnabled = Boolean(clinicSettings.enableProfitTracking);
  const currency = clinicSettings.currency || "دج";
  const pendingRequestsCount = useMemo(
    () =>
      (dashboard?.appointmentRequests ?? []).filter(
        (r) => r.status === "pending"
      ).length,
    [dashboard?.appointmentRequests]
  );

  // Sync default landing tab when role hydrates & guard direct ?tab= access
  const urlTabParam = searchParams.get("tab");
  useEffect(() => {
    if (!hydrated || !staffSession) return;
    if (urlTabParam === "finance" && (!isDoctor || !profitEnabled)) {
      setActiveTab(defaultTabForRole);
      router.replace("/dashboard");
      return;
    }
    if (urlTabParam === "settings" && !isDoctor) {
      setActiveTab("queue");
      router.replace("/dashboard");
      return;
    }
    if (
      urlTabParam === "queue" ||
      urlTabParam === "requests" ||
      urlTabParam === "debts" ||
      urlTabParam === "closing" ||
      urlTabParam === "finance" ||
      urlTabParam === "settings"
    ) {
      setActiveTab(urlTabParam);
    } else {
      setActiveTab(defaultTabForRole);
    }
  }, [
    hydrated,
    staffSession,
    urlTabParam,
    isDoctor,
    profitEnabled,
    defaultTabForRole,
    router,
  ]);

  useEffect(() => {
    if (activeTab === "finance" && !profitEnabled) {
      setActiveTab(defaultTabForRole);
      if (urlTabParam === "finance") {
        router.replace("/dashboard");
      }
    }
  }, [activeTab, profitEnabled, urlTabParam, defaultTabForRole, router]);
  const totalDebtAmount = useMemo(
    () => (dashboard?.debts ?? []).reduce((s, g) => s + g.totalDebt, 0),
    [dashboard?.debts]
  );
  const todayPaymentsTotal = useMemo(
    () =>
      (dashboard?.todayClosing?.todayPayments ?? []).reduce(
        (s, p) => s + p.amount,
        0
      ),
    [dashboard?.todayClosing?.todayPayments]
  );

  const navItems: Array<{
    id: DashboardTabId;
    label: string;
    subtitle: string;
    badge?: string;
    badgeTone?: "default" | "amber";
    doctorOnly?: boolean;
    hidden?: boolean;
  }> = isDoctor
    ? [
        {
          id: "closing",
          label: "صندوق اليوم",
          subtitle: "متابعة مداخيل اليوم",
        },
        {
          id: "debts",
          label: "الديون والمتأخرات",
          subtitle: "عرض ومراقبة الديون",
          badge:
            totalDebtAmount > 0
              ? String(dashboard?.debts?.length ?? 0)
              : undefined,
        },
        {
          id: "finance",
          label: "المصاريف والأرباح الشهرية",
          subtitle: "صافي الربح والتقارير",
          doctorOnly: true,
          hidden: !profitEnabled,
        },
        {
          id: "settings",
          label: "التسعيرات وإعدادات العيادة",
          subtitle: "الأسعار وأوقات العمل",
          doctorOnly: true,
        },
        {
          id: "queue",
          label: "الطابور اليومي",
          subtitle: "مراقبة فقط (إدارة السكرتيرة)",
          badge: String(queueMetrics.waitingCount),
        },
        {
          id: "requests",
          label: "طلبات المواعيد",
          subtitle: "عرض الطلبات الواردة",
          badge:
            pendingRequestsCount > 0 ? String(pendingRequestsCount) : undefined,
          badgeTone: "amber",
        },
      ]
    : [
        {
          id: "queue",
          label: "الطابور اليومي",
          subtitle: "إدارة كاملة + نداء المريض",
          badge: String(queueMetrics.waitingCount),
        },
        {
          id: "requests",
          label: "طلبات المواعيد",
          subtitle: "تأكيد وإدخال للطابور",
          badge:
            pendingRequestsCount > 0 ? String(pendingRequestsCount) : undefined,
          badgeTone: "amber",
        },
        {
          id: "debts",
          label: "الديون والمتأخرات",
          subtitle: "Crédit / Reste à payer",
          badge:
            totalDebtAmount > 0
              ? String(dashboard?.debts?.length ?? 0)
              : undefined,
        },
        {
          id: "closing",
          label: "صندوق اليوم",
          subtitle: "متابعة مداخيل اليوم",
        },
      ];

  const visibleNav = navItems.filter(
    (item) => (!item.doctorOnly || isDoctor) && !item.hidden
  );
  const safeTab: DashboardTabId =
    (!isDoctor && (activeTab === "finance" || activeTab === "settings")) ||
    (activeTab === "finance" && !profitEnabled)
      ? defaultTabForRole
      : activeTab;

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="glass-card rounded-3xl px-8 py-6 text-sm font-bold text-[#0F172A]">
          جارٍ تحميل لوحة إدارة العيادة...
        </div>
      </div>
    );
  }

  if (!staffSession) {
    return <StaffLoginGate />;
  }

  const statusMeta = getClinicStatusMeta(clinicSettings.clinicStatus);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Collapsible Sidebar (RTL Right Side) */}
      <aside
        className={`no-print bg-[#0F172A] text-white shrink-0 transition-all duration-200 flex flex-col justify-between ${
          sidebarCollapsed ? "lg:w-20" : "lg:w-72"
        }`}
      >
        <div className="p-4 lg:p-5 space-y-6">
          {/* Brand Logo + Collapse Toggle (Unclipped full logo inside white card) */}
          <div
            className={`flex items-center gap-2 ${
              sidebarCollapsed ? "flex-col justify-center" : "justify-between"
            }`}
          >
            {!sidebarCollapsed ? (
              <Link
                href="/"
                className="bg-white rounded-xl p-2.5 flex-1 min-w-0 flex items-center justify-center shadow-sm"
                title="العودة للموقع الرئيسي"
              >
                <img
                  src="/images/logo.webp"
                  alt="Dr. Fellah Amar — Chirurgie orthopédique"
                  width={420}
                  height={195}
                  decoding="async"
                  className="block w-full h-auto max-h-16 object-contain"
                />
              </Link>
            ) : (
              <Link
                href="/"
                className="bg-white rounded-xl p-1.5 w-12 h-12 flex items-center justify-center shrink-0 shadow-sm"
                title="Dr. Fellah Amar"
              >
                <img
                  src="/images/logo.webp"
                  alt="Dr. Fellah Amar"
                  width={420}
                  height={195}
                  decoding="async"
                  className="block w-full h-full object-contain"
                />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0 cursor-pointer"
              aria-label={sidebarCollapsed ? "توسيع القائمة" : "طي القائمة"}
            >
              {sidebarCollapsed ? "«" : "»"}
            </button>
          </div>

          {/* Role Badge */}
          {!sidebarCollapsed && (
            <div className="rounded-2xl bg-white/10 border border-white/10 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-300">
                  {staffSession.displayName}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    isDoctor
                      ? "bg-[#0D9488] text-white"
                      : "bg-amber-400 text-[#0F172A]"
                  }`}
                >
                  {isDoctor ? "طبيب" : "سكرتيرة"}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {isDoctor
                  ? "مراقبة وإعدادات (الصندوق + الأرباح + الأسعار)"
                  : "إدارة كاملة للطابور والمواعيد والدفع"}
              </div>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {visibleNav.map((item) => {
              const active = safeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-right transition shrink-0 cursor-pointer ${
                    active
                      ? "bg-[#0D9488] text-white shadow-lg shadow-[#0D9488]/25"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                  title={item.label}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold whitespace-nowrap">
                      {sidebarCollapsed ? item.label.slice(0, 2) : item.label}
                    </div>
                    {!sidebarCollapsed && (
                      <div
                        className={`text-[11px] truncate ${
                          active ? "text-[#CCFBF1]" : "text-slate-400"
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  {!sidebarCollapsed && item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-extrabold tabular-nums ${
                        active
                          ? "bg-white text-[#0F766E]"
                          : item.badgeTone === "amber"
                            ? "bg-amber-400 text-[#0F172A]"
                            : "bg-white/15 text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer Actions */}
        <div className="p-4 lg:p-5 border-t border-white/10 space-y-2">
          <Link
            href="/"
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold py-2.5 px-3 transition"
          >
            {sidebarCollapsed ? "↗" : "عرض الموقع العام"}
          </Link>
          <button
            type="button"
            onClick={() => {
              setActiveTab("queue");
              void signOutStaff();
            }}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-bold py-2.5 px-3 transition cursor-pointer"
          >
            {sidebarCollapsed ? "×" : "تسجيل الخروج"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Live Bar */}
        <header className="no-print sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold ${statusMeta.badgeClass}`}
            >
              <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            <span className="text-xs font-bold text-[#475569]">
              تاريخ اليوم:{" "}
              <strong dir="ltr" className="text-[#0F172A] tabular-nums">
                {dashboard?.serverDate || "—"}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-bold">
            <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-[#0F172A] tabular-nums">
              غرفة الفحص الآن:{" "}
              <span className="text-[#0F766E] font-extrabold">
                {queueMetrics.currentExamQueueNumber
                  ? `#${queueMetrics.currentExamQueueNumber}`
                  : "—"}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-[#0F172A] tabular-nums">
              الانتظار:{" "}
              <span className="font-extrabold">
                {queueMetrics.waitingCount}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#CCFBF1]/80 text-[#0F766E] tabular-nums">
              صندوق اليوم:{" "}
              <span className="font-extrabold">
                {formatMoneyDZD(todayPaymentsTotal, currency)}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {safeTab === "queue" && <QueueManagementTab role={staffSession.role} />}
          {safeTab === "requests" && <AppointmentRequestsTab />}
          {safeTab === "debts" && <DebtsTab role={staffSession.role} />}
          {safeTab === "closing" && <CashClosingTab role={staffSession.role} />}
          {safeTab === "finance" && isDoctor && profitEnabled && (
            <ProfitAndExpensesTab />
          )}
          {safeTab === "settings" && isDoctor && <ServicesAndSettingsTab />}
        </main>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="glass-card rounded-3xl px-8 py-6 text-sm font-bold text-[#0F172A]">
            جارٍ تحميل لوحة إدارة العيادة...
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
