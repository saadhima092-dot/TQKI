"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { getTodayISO } from "@/lib/seed-data";
import {
  ClinicExpense,
  ClinicIncome,
  ExpenseCategory,
  IncomeCategory,
} from "@/lib/types";
import { LUXURY_EASE } from "../MotionPrimitives";

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "مستلزمات الجبس والضمادات",
  "رواتب",
  "إيجار",
  "صيانة الأجهزة",
];

const INCOME_CATEGORIES: IncomeCategory[] = ["كشفية", "تجبير", "حقن", "عملية"];

type KpiFieldKey =
  | "todayIncome"
  | "monthlyIncome"
  | "totalMonthlyExpenses"
  | "netMonthlyProfit";

export function FinancialAnalyticsTab() {
  const {
    clinicSettings,
    financialMetrics,
    expenses,
    incomes,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    updateIncome,
    deleteIncome,
    updateHistoricalMonth,
    setFinancialKPIOverride,
  } = useClinic();

  const currency = clinicSettings.currency;

  // Inline KPI Editor State
  const [editingKpi, setEditingKpi] = useState<KpiFieldKey | null>(null);
  const [kpiDraftValue, setKpiDraftValue] = useState<string>("");

  // Expense Form + Inline Row Edit State
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState<ExpenseCategory>(
    "مستلزمات الجبس والضمادات"
  );
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(getTodayISO());
  const [editingExpense, setEditingExpense] = useState<ClinicExpense | null>(
    null
  );

  // Daily Income Form + Inline Row Edit State
  const [incTitle, setIncTitle] = useState("");
  const [incCategory, setIncCategory] = useState<IncomeCategory>("كشفية");
  const [incAmount, setIncAmount] = useState("");
  const [incDate, setIncDate] = useState(getTodayISO());
  const [editingIncome, setEditingIncome] = useState<ClinicIncome | null>(null);

  // Monthly Chart Selection & Editor
  const series = financialMetrics.monthlyComparisonSeries;
  const [selectedBarIdx, setSelectedBarIdx] = useState<number>(
    series.length - 1
  );
  const activeMonth = series[selectedBarIdx] ?? series[series.length - 1];
  const isCurrentSelected = selectedBarIdx === series.length - 1;

  const [editingChartMonthKey, setEditingChartMonthKey] = useState<
    string | null
  >(null);
  const [chartDraftRevenue, setChartDraftRevenue] = useState("");
  const [chartDraftExpenses, setChartDraftExpenses] = useState("");
  const [chartDraftProfit, setChartDraftProfit] = useState("");
  const [chartDraftPatients, setChartDraftPatients] = useState("");
  const [financeFeedback, setFinanceFeedback] = useState("");

  const maxProfit = Math.max(...series.map((m) => Math.max(m.netProfit, 1)), 1);

  const openKpiEdit = (field: KpiFieldKey, currentVal: number) => {
    setEditingKpi(field);
    setKpiDraftValue(String(currentVal));
  };

  const handleSaveKpi = async (field: KpiFieldKey) => {
    const num = Number(kpiDraftValue);
    if (!Number.isFinite(num) || num < 0) return;
    await setFinancialKPIOverride(field, num);
    setEditingKpi(null);
    setFinanceFeedback("تم تحديث القيمة المالية وإعادة حساب الفائدة بنجاح.");
  };

  const handleZeroKpi = async (field: KpiFieldKey) => {
    await setFinancialKPIOverride(field, 0);
    setEditingKpi(null);
    setFinanceFeedback("تم تصفير البطاقة وإعادة حساب صافي الفائدة تلقائياً.");
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(expAmount);
    if (!expTitle.trim() || !Number.isFinite(num) || num <= 0) return;
    await addExpense({
      title: expTitle,
      category: expCategory,
      amount: num,
      date: expDate,
    });
    setExpTitle("");
    setExpAmount("");
    setFinanceFeedback("تم تسجيل المصروف وخصمه تلقائياً من صافي الفائدة.");
  };

  const handleSaveEditedExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense || editingExpense.amount <= 0) return;
    await updateExpense(editingExpense);
    setEditingExpense(null);
    setFinanceFeedback("تم تعديل بند المصروف وحفظه في قاعدة البيانات.");
  };

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(incAmount);
    if (!incTitle.trim() || !Number.isFinite(num) || num <= 0) return;
    await addIncome({
      title: incTitle,
      category: incCategory,
      amount: num,
      date: incDate,
    });
    setIncTitle("");
    setIncAmount("");
    setFinanceFeedback("تم تسجيل المدخول وإضافته تلقائياً للأرباح.");
  };

  const handleSaveEditedIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIncome || editingIncome.amount <= 0) return;
    await updateIncome(editingIncome);
    setEditingIncome(null);
    setFinanceFeedback("تم تعديل بند المدخول وحفظه في قاعدة البيانات.");
  };

  const openChartEditor = () => {
    if (!activeMonth) return;
    setEditingChartMonthKey(activeMonth.monthKey);
    setChartDraftRevenue(String(activeMonth.revenue));
    setChartDraftExpenses(String(activeMonth.expenses));
    setChartDraftProfit(String(activeMonth.netProfit));
    setChartDraftPatients(String(activeMonth.patientsCount));
  };

  const handleSaveChartMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMonth) return;
    const rev = Math.max(0, Number(chartDraftRevenue) || 0);
    const exp = Math.max(0, Number(chartDraftExpenses) || 0);
    const prof = Number(chartDraftProfit) || 0;
    const pats = Math.max(0, Number(chartDraftPatients) || 0);

    if (isCurrentSelected) {
      await setFinancialKPIOverride("monthlyIncome", rev);
      await setFinancialKPIOverride("totalMonthlyExpenses", exp);
      await setFinancialKPIOverride("netMonthlyProfit", prof);
    } else {
      await updateHistoricalMonth({
        monthKey: activeMonth.monthKey,
        monthLabel: activeMonth.monthLabel,
        revenue: rev,
        expenses: exp,
        netProfit: prof,
        patientsCount: pats,
      });
    }
    setEditingChartMonthKey(null);
    setFinanceFeedback(`تم تحديث بيانات شهر (${activeMonth.monthLabel}) بنجاح.`);
  };

  const handleExportExcel = () => {
    const bom = "\uFEFF";
    const lines: string[] = [
      `التقرير المالي الشهري - ${clinicSettings.clinicName}`,
      `مداخيل اليوم,${financialMetrics.todayIncome},${currency}`,
      `مداخيل الشهر,${financialMetrics.monthlyIncome},${currency}`,
      `إجمالي المصاريف التشغيلية,${financialMetrics.totalMonthlyExpenses},${currency}`,
      `صافي الفائدة الشهرية,${financialMetrics.netMonthlyProfit},${currency}`,
      "",
      "مقارنة الأشهر,المداخيل,المصاريف,صافي الفائدة,عدد المرضى",
      ...series.map(
        (m) =>
          `${m.monthLabel},${m.revenue},${m.expenses},${m.netProfit},${m.patientsCount}`
      ),
      "",
      "سجل المداخيل اليومية,التصنيف,المبلغ,التاريخ",
      ...incomes.map(
        (inc) => `"${inc.title}","${inc.category}",${inc.amount},${inc.date}`
      ),
      "",
      "سجل المصاريف التشغيلية,الفئة,المبلغ,التاريخ",
      ...expenses.map(
        (ex) => `"${ex.title}","${ex.category}",${ex.amount},${ex.date}`
      ),
    ];

    const blob = new Blob([bom + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `التقرير-المالي-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartW = 540;
  const chartH = 110;
  const maxPatients = Math.max(...series.map((m) => m.patientsCount), 1);
  const trendPoints = series.map((m, idx) => {
    const x =
      series.length === 1
        ? chartW / 2
        : 32 + (idx / (series.length - 1)) * (chartW - 64);
    const y = chartH - 18 - (m.patientsCount / maxPatients) * (chartH - 34);
    return { x, y, m };
  });
  const polylinePath = trendPoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");

  const kpiCards: {
    key: KpiFieldKey;
    label: string;
    value: number;
    subtitle: string;
    variant: "normal" | "expense" | "profit";
  }[] = [
    {
      key: "todayIncome",
      label: "مداخيل اليوم",
      value: financialMetrics.todayIncome,
      subtitle: "كشفيات + مداخيل اليوم المسجلة",
      variant: "normal",
    },
    {
      key: "monthlyIncome",
      label: "مداخيل الشهر الإجمالية",
      value: financialMetrics.monthlyIncome,
      subtitle: "الكشفيات + التجبير + الحقن + العمليات",
      variant: "normal",
    },
    {
      key: "totalMonthlyExpenses",
      label: "إجمالي المصاريف التشغيلية",
      value: financialMetrics.totalMonthlyExpenses,
      subtitle: `${expenses.length} بنود تشغيلية مسجلة`,
      variant: "expense",
    },
    {
      key: "netMonthlyProfit",
      label: "صافي الفائدة الشهرية (الأرباح الصافية)",
      value: financialMetrics.netMonthlyProfit,
      subtitle: `هامش ربح صافي ${financialMetrics.profitMarginPct}%`,
      variant: "profit",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: LUXURY_EASE }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-card-strong rounded-3xl p-5">
        <div>
          <span className="text-[11px] font-bold text-[#0D9488] block mb-0.5">
            إدارة مالية شاملة • متاحة للطبيب والسكرتير
          </span>
          <h2 className="font-heading text-xl font-bold text-[#0F172A]">
            الحسابات المالية، المداخيل اليومية، وصافي الفائدة الشهرية
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0F172A] text-xs sm:text-sm font-bold min-h-[42px] cursor-pointer"
          >
            تصدير Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold min-h-[42px] cursor-pointer"
          >
            تصدير وطباعة PDF
          </button>
        </div>
      </div>

      {financeFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="no-print p-3.5 rounded-2xl bg-[#CCFBF1] border border-[#0D9488] text-[#0F766E] text-sm font-bold"
        >
          {financeFeedback}
        </div>
      )}

      {/* 4 Editable Financial KPI Cards with ✏️ Edit + تصفير */}
      <section
        aria-label="المؤشرات المالية"
        className="print-surface grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {kpiCards.map((card) => {
          const isProfit = card.variant === "profit";
          const isExpense = card.variant === "expense";
          const isEditing = editingKpi === card.key;

          return (
            <div
              key={card.key}
              id={
                card.key === "netMonthlyProfit"
                  ? "net-monthly-profit-card"
                  : undefined
              }
              className={`rounded-3xl p-5 flex flex-col justify-between gap-3 ${
                isProfit
                  ? "bg-gradient-to-br from-[#0F172A] via-[#0F2F3F] to-[#0D9488] text-white elevated-shadow"
                  : "glass-card-strong"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`text-xs font-bold ${
                    isProfit ? "text-[#99F6E4]" : "text-[#475569]"
                  }`}
                >
                  {card.label}
                </span>
                <div className="no-print flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openKpiEdit(card.key, card.value)}
                    title={`تعديل ${card.label}`}
                    aria-label={`تعديل ${card.label}`}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      isProfit
                        ? "bg-white/15 hover:bg-white/25 text-white"
                        : "bg-slate-100 hover:bg-[#CCFBF1] text-[#0F172A]"
                    }`}
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZeroKpi(card.key)}
                    title={`تصفير ${card.label}`}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      isProfit
                        ? "bg-white/15 hover:bg-[#DC2626] text-white"
                        : "bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626]"
                    }`}
                  >
                    تصفير
                  </button>
                </div>
              </div>

              {isEditing ? (
                <div className="no-print flex items-center gap-1.5 my-1">
                  <input
                    type="number"
                    min={0}
                    aria-label={`قيمة جديدة لـ ${card.label}`}
                    value={kpiDraftValue}
                    onChange={(e) => setKpiDraftValue(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-[#0F172A] font-bold text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveKpi(card.key)}
                    className="px-3 py-1.5 rounded-xl bg-[#0D9488] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    حفظ
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingKpi(null)}
                    className="px-2 py-1.5 rounded-xl bg-slate-200 text-[#0F172A] text-xs font-bold shrink-0 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <strong
                  id={
                    card.key === "netMonthlyProfit"
                      ? "net-monthly-profit-value"
                      : undefined
                  }
                  className={`font-heading text-2xl sm:text-3xl font-extrabold tabular-nums block ${
                    isProfit
                      ? "text-white"
                      : isExpense
                      ? "text-[#DC2626]"
                      : "text-[#0F172A]"
                  }`}
                >
                  {card.value.toLocaleString("en-US")}{" "}
                  <span
                    className={`text-sm font-normal ${
                      isProfit ? "text-[#99F6E4]" : "text-[#475569]"
                    }`}
                  >
                    {currency}
                  </span>
                </strong>
              )}

              <span
                className={`text-xs font-bold block ${
                  isProfit
                    ? "inline-block w-fit px-2.5 py-0.5 rounded-full bg-white/15 text-[#CCFBF1]"
                    : card.key === "todayIncome"
                    ? "text-[#0D9488]"
                    : "text-[#475569]"
                }`}
              >
                {card.subtitle}
              </span>
            </div>
          );
        })}
      </section>

      {/* Daily Incomes + Operational Expenses Side-by-Side */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily Income Recording & List (6 cols) */}
        <section
          aria-labelledby="incomes-heading"
          className="lg:col-span-6 glass-card-strong rounded-3xl p-6 space-y-5"
        >
          <div>
            <span className="text-[11px] font-bold text-[#0D9488] block mb-0.5">
              إيرادات العيادة
            </span>
            <h3
              id="incomes-heading"
              className="font-heading text-lg font-bold text-[#0F172A]"
            >
              تسجيل المداخيل اليومية
            </h3>
            <p className="text-xs text-[#475569]">
              تُضاف تلقائياً إلى مداخيل اليوم والشهر وصافي الفائدة الشهرية
            </p>
          </div>

          <form onSubmit={handleAddIncome} className="space-y-3">
            <div>
              <label
                htmlFor="inc-title-input"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                بيان المدخول
              </label>
              <input
                id="inc-title-input"
                name="incomeTitle"
                type="text"
                required
                value={incTitle}
                onChange={(e) => setIncTitle(e.target.value)}
                placeholder="مثال: تجبير كسر معصم أو حقن مفصل الركبة"
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inc-category-select"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  تصنيف المدخول
                </label>
                <select
                  id="inc-category-select"
                  name="incomeCategory"
                  value={incCategory}
                  onChange={(e) =>
                    setIncCategory(e.target.value as IncomeCategory)
                  }
                  className="w-full min-h-[44px] px-3 rounded-2xl border border-slate-200 bg-white text-sm"
                >
                  {INCOME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="inc-amount-input"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  المبلغ ({currency})
                </label>
                <input
                  id="inc-amount-input"
                  name="incomeAmount"
                  type="number"
                  required
                  min={1}
                  value={incAmount}
                  onChange={(e) => setIncAmount(e.target.value)}
                  placeholder="450"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label htmlFor="inc-date-input" className="sr-only">
                  تاريخ المدخول
                </label>
                <input
                  id="inc-date-input"
                  type="date"
                  value={incDate}
                  onChange={(e) => setIncDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-2xl border border-slate-200 bg-white text-xs tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm min-h-[44px] cursor-pointer"
              >
                + تسجيل المدخول
              </button>
            </div>
          </form>

          {editingIncome && (
            <form
              onSubmit={handleSaveEditedIncome}
              className="p-3.5 rounded-2xl bg-[#F0FDFA] border border-[#0D9488]/40 space-y-2.5"
            >
              <strong className="text-xs font-bold text-[#0F766E] block">
                تعديل المدخول المحدد
              </strong>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={editingIncome.title}
                  onChange={(e) =>
                    setEditingIncome({ ...editingIncome, title: e.target.value })
                  }
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={editingIncome.amount}
                  onChange={(e) =>
                    setEditingIncome({
                      ...editingIncome,
                      amount: Number(e.target.value),
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={editingIncome.category}
                  onChange={(e) =>
                    setEditingIncome({
                      ...editingIncome,
                      category: e.target.value as IncomeCategory,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  {INCOME_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={editingIncome.date}
                  onChange={(e) =>
                    setEditingIncome({ ...editingIncome, date: e.target.value })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer"
                >
                  حفظ التعديل
                </button>
                <button
                  type="button"
                  onClick={() => setEditingIncome(null)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="incomes-heading"
            className="ortho-table-region border-t border-slate-200 pt-3"
          >
            <table className="ortho-responsive-table text-right text-xs sm:text-sm">
              <thead>
                <tr className="text-[#475569] border-b border-slate-200">
                  <th className="py-2 px-2">البند</th>
                  <th className="py-2 px-2">التصنيف</th>
                  <th className="py-2 px-2">المبلغ</th>
                  <th className="py-2 px-2">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {incomes.map((inc) => (
                  <tr key={inc.id}>
                    <td
                      data-label="البند"
                      className="py-2.5 px-2 font-bold text-[#0F172A]"
                    >
                      {inc.title}
                    </td>
                    <td
                      data-label="التصنيف"
                      className="py-2.5 px-2 text-[#475569] text-xs"
                    >
                      {inc.category}
                    </td>
                    <td
                      data-label="المبلغ"
                      className="py-2.5 px-2 font-bold text-[#0D9488] tabular-nums"
                    >
                      +{inc.amount.toLocaleString("en-US")}
                    </td>
                    <td data-label="إجراء" className="py-2.5 px-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingIncome(inc)}
                          className="text-xs font-bold text-[#0F172A] hover:text-[#0D9488] hover:underline cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteIncome(inc.id)}
                          className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Operational Expenses Form & Editable Ledger (6 cols) */}
        <section
          aria-labelledby="expenses-heading"
          className="lg:col-span-6 glass-card-strong rounded-3xl p-6 space-y-5"
        >
          <div>
            <span className="text-[11px] font-bold text-[#DC2626] block mb-0.5">
              المصروفات التشغيلية
            </span>
            <h3
              id="expenses-heading"
              className="font-heading text-lg font-bold text-[#0F172A]"
            >
              سجل وإضافة المصاريف التشغيلية
            </h3>
            <p className="text-xs text-[#475569]">
              أدخل أي مصروف تشغيلي ليُخصم تلقائياً من صافي الفائدة الشهرية
            </p>
          </div>

          <form onSubmit={handleAddExpense} className="space-y-3">
            <div>
              <label
                htmlFor="exp-title-input"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                بيان المصروف
              </label>
              <input
                id="exp-title-input"
                name="expenseTitle"
                type="text"
                required
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="مثال: شراء لفافات جبس وضمادات معقمة"
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="exp-category-select"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  تصنيف المصروف
                </label>
                <select
                  id="exp-category-select"
                  name="expenseCategory"
                  value={expCategory}
                  onChange={(e) =>
                    setExpCategory(e.target.value as ExpenseCategory)
                  }
                  className="w-full min-h-[44px] px-3 rounded-2xl border border-slate-200 bg-white text-sm"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="exp-amount-input"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  المبلغ ({currency})
                </label>
                <input
                  id="exp-amount-input"
                  name="expenseAmount"
                  type="number"
                  required
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="500"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label htmlFor="exp-date-input" className="sr-only">
                  تاريخ المصروف
                </label>
                <input
                  id="exp-date-input"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-2xl border border-slate-200 bg-white text-xs tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-sm min-h-[44px] cursor-pointer"
              >
                + تسجيل وخصم المصروف
              </button>
            </div>
          </form>

          {editingExpense && (
            <form
              onSubmit={handleSaveEditedExpense}
              className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] space-y-2.5"
            >
              <strong className="text-xs font-bold text-[#DC2626] block">
                تعديل المصروف المحدد
              </strong>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={editingExpense.title}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      title: e.target.value,
                    })
                  }
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={editingExpense.amount}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      amount: Number(e.target.value),
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={editingExpense.category}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      category: e.target.value as ExpenseCategory,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={editingExpense.date}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      date: e.target.value,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
                >
                  حفظ التعديل
                </button>
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="expenses-heading"
            className="ortho-table-region border-t border-slate-200 pt-3"
          >
            <table className="ortho-responsive-table text-right text-xs sm:text-sm">
              <thead>
                <tr className="text-[#475569] border-b border-slate-200">
                  <th className="py-2 px-2">البند</th>
                  <th className="py-2 px-2">الفئة</th>
                  <th className="py-2 px-2">المبلغ</th>
                  <th className="py-2 px-2">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td
                      data-label="البند"
                      className="py-2.5 px-2 font-bold text-[#0F172A]"
                    >
                      {ex.title}
                    </td>
                    <td
                      data-label="الفئة"
                      className="py-2.5 px-2 text-[#475569] text-xs"
                    >
                      {ex.category}
                    </td>
                    <td
                      data-label="المبلغ"
                      className="py-2.5 px-2 font-bold text-[#DC2626] tabular-nums"
                    >
                      {ex.amount.toLocaleString("en-US")}
                    </td>
                    <td data-label="إجراء" className="py-2.5 px-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingExpense(ex)}
                          className="text-xs font-bold text-[#0F172A] hover:text-[#0D9488] hover:underline cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteExpense(ex.id)}
                          className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Interactive Editable Monthly Comparison Chart */}
      <section
        aria-labelledby="chart-heading"
        className="no-print glass-card-strong rounded-3xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3
              id="chart-heading"
              className="font-heading text-lg font-bold text-[#0F172A]"
            >
              مقارنة صافي الأرباح وعدد المرضى عبر الأشهر (قابلة للتعديل)
            </h3>
            <p className="text-xs text-[#475569]">
              اختر أي شهر من يوليو حتى الشهر الحالي لاستعراض أرقامه أو تعديلها
              مباشرة
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-[#0F172A]">
              <span className="w-3 h-3 rounded-sm bg-[#0F172A] inline-block" />
              صافي الفائدة
            </span>
            <span className="flex items-center gap-1.5 text-[#0D9488]">
              <span className="w-3 h-3 rounded-full bg-[#0D9488] inline-block" />
              عدد المرضى
            </span>
          </div>
        </div>

        <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4 space-y-3">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-24 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="tealTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0D9488" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#0D9488" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d={`${polylinePath} L ${
                trendPoints[trendPoints.length - 1]?.x ?? chartW
              } ${chartH} L ${trendPoints[0]?.x ?? 0} ${chartH} Z`}
              fill="url(#tealTrendFill)"
            />
            <motion.path
              d={polylinePath}
              fill="none"
              stroke="#0D9488"
              strokeWidth="3"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: LUXURY_EASE }}
            />
            {trendPoints.map((pt, idx) => (
              <circle
                key={pt.m.monthKey}
                cx={pt.x}
                cy={pt.y}
                r={idx === selectedBarIdx ? 6 : 4}
                fill={idx === selectedBarIdx ? "#0F172A" : "#0D9488"}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            ))}
          </svg>

          <div className="h-44 flex items-end justify-between gap-3 pt-4 pb-1 border-t border-slate-200/70">
            {series.map((m, idx) => {
              const heightPct = Math.max(
                18,
                Math.round((Math.max(0, m.netProfit) / maxProfit) * 100)
              );
              const isCurrent = idx === series.length - 1;
              const isSelected = idx === selectedBarIdx;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => setSelectedBarIdx(idx)}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                >
                  <span className="text-[11px] font-bold text-[#0D9488] tabular-nums">
                    {m.patientsCount}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{
                      duration: 0.55,
                      delay: idx * 0.05,
                      ease: LUXURY_EASE,
                    }}
                    className={`w-full max-w-[46px] rounded-t-xl transition-colors ${
                      isSelected
                        ? "bg-[#0D9488]"
                        : isCurrent
                        ? "bg-[#0D9488]/75"
                        : "bg-[#0F172A]/75 group-hover:bg-[#0F172A]"
                    }`}
                  />
                  <span
                    className={`text-xs font-bold ${
                      isSelected ? "text-[#0D9488]" : "text-[#0F172A]"
                    }`}
                  >
                    {m.monthLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeMonth && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 flex-1 text-xs sm:text-sm">
                <div>
                  <span className="text-[#475569] block text-xs">الشهر</span>
                  <strong className="text-[#0F172A]">
                    {activeMonth.monthLabel}
                  </strong>
                </div>
                <div>
                  <span className="text-[#475569] block text-xs">المداخيل</span>
                  <strong className="text-[#0F172A] tabular-nums">
                    {activeMonth.revenue.toLocaleString("en-US")} {currency}
                  </strong>
                </div>
                <div>
                  <span className="text-[#475569] block text-xs">المصاريف</span>
                  <strong className="text-[#DC2626] tabular-nums">
                    {activeMonth.expenses.toLocaleString("en-US")} {currency}
                  </strong>
                </div>
                <div>
                  <span className="text-[#475569] block text-xs">
                    صافي الفائدة
                  </span>
                  <strong className="text-[#0D9488] tabular-nums">
                    {activeMonth.netProfit.toLocaleString("en-US")} {currency}
                  </strong>
                </div>
                <div>
                  <span className="text-[#475569] block text-xs">
                    عدد المرضى
                  </span>
                  <strong className="text-[#0F172A] tabular-nums">
                    {activeMonth.patientsCount}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={openChartEditor}
                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                ✏️ تعديل بيانات الشهر ({activeMonth.monthLabel})
              </button>
            </div>

            {editingChartMonthKey === activeMonth.monthKey && (
              <form
                onSubmit={handleSaveChartMonth}
                className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label className="block text-[11px] font-bold text-[#0F172A] mb-1">
                    المداخيل ({currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={chartDraftRevenue}
                    onChange={(e) => setChartDraftRevenue(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F172A] mb-1">
                    المصاريف ({currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={chartDraftExpenses}
                    onChange={(e) => setChartDraftExpenses(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F172A] mb-1">
                    صافي الأرباح ({currency})
                  </label>
                  <input
                    type="number"
                    value={chartDraftProfit}
                    onChange={(e) => setChartDraftProfit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F172A] mb-1">
                    عدد المرضى
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={chartDraftPatients}
                    onChange={(e) => setChartDraftPatients(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 px-3 rounded-xl bg-[#0D9488] text-white text-xs font-bold cursor-pointer"
                  >
                    حفظ
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingChartMonthKey(null)}
                    className="py-2 px-3 rounded-xl bg-slate-100 text-[#0F172A] text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </motion.div>
  );
}
