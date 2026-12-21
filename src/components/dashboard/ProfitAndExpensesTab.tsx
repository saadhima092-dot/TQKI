"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useClinic } from "@/lib/clinic-store";
import {
  ARABIC_MONTH_NAMES,
  FIXED_EXPENSE_CATEGORIES,
  VARIABLE_EXPENSE_CATEGORIES,
  formatMoneyDZD,
  formatMonthLabelDZ,
} from "@/lib/seed-data";
import { ExpenseType, MonthlyFinanceReport } from "@/lib/types";

type ResetModalKind = "income" | "debts" | "expenses" | "profit" | "chart" | null;

function ResetIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function ProfitAndExpensesTab() {
  const {
    dashboard,
    serverDate,
    clinicSettings,
    addExpense,
    deleteExpense,
    addComparisonMonth,
    removeComparisonMonth,
    resetFinanceData,
  } = useClinic();
  const currency = clinicSettings.currency || "دج";
  const currentMonthKey =
    (dashboard?.serverDate || serverDate || "2026-01-01").slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [report, setReport] = useState<MonthlyFinanceReport | null>(
    dashboard?.monthlyFinance ?? null
  );
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  // Expense form state
  const [expenseType, setExpenseType] = useState<ExpenseType>("fixed");
  const [category, setCategory] = useState<string>(FIXED_EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    dashboard?.serverDate || serverDate || "2026-01-01"
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // Reset confirmation modal state
  const [resetModal, setResetModal] = useState<ResetModalKind>(null);
  const [resetting, setResetting] = useState(false);

  // Add Comparison Month modal state
  const [showAddMonthModal, setShowAddMonthModal] = useState(false);
  const [newCompMonth, setNewCompMonth] = useState(
    currentMonthKey.split("-")[1] || "01"
  );
  const [newCompYear, setNewCompYear] = useState(
    currentMonthKey.split("-")[0] || "2026"
  );
  const [addingMonth, setAddingMonth] = useState(false);

  const fetchMonthReport = useCallback(async (monthKey: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/finance?month=${encodeURIComponent(monthKey)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok: boolean;
          report: MonthlyFinanceReport;
        };
        if (json.ok && json.report) {
          setReport(json.report);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedMonth === dashboard?.monthlyFinance?.monthKey) {
      setReport(dashboard.monthlyFinance);
    } else {
      void fetchMonthReport(selectedMonth);
    }
  }, [selectedMonth, dashboard?.monthlyFinance, fetchMonthReport]);

  useEffect(() => {
    setCategory(
      expenseType === "fixed"
        ? FIXED_EXPENSE_CATEGORIES[0]
        : VARIABLE_EXPENSE_CATEGORIES[0]
    );
  }, [expenseType]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!title.trim() || !numAmount || numAmount <= 0) {
      setToast({ type: "err", msg: "يرجى إدخال بيان المصروف ومبلغ صحيح." });
      return;
    }
    setSaving(true);
    const res = await addExpense({
      title: title.trim(),
      expenseType,
      category,
      amount: numAmount,
      expenseDate,
      note: note.trim(),
    });
    setSaving(false);
    if (!res.ok) {
      setToast({ type: "err", msg: res.error ?? "تعذر إضافة المصروف." });
    } else {
      setToast({ type: "ok", msg: "تم تسجيل المصروف وتحديث صافي الربح بنجاح." });
      setTitle("");
      setAmount("");
      setNote("");
      await fetchMonthReport(selectedMonth);
    }
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleDeleteExpense = async (expenseId: string) => {
    const res = await deleteExpense(expenseId);
    if (!res.ok) {
      setToast({ type: "err", msg: res.error ?? "تعذر حذف المصروف." });
    } else {
      setToast({ type: "ok", msg: "تم حذف المصروف وتحديث الحسابات." });
      await fetchMonthReport(selectedMonth);
    }
    window.setTimeout(() => setToast(null), 4000);
  };

  const executeReset = async (
    scope:
      | "income"
      | "debts"
      | "expenses"
      | "profit"
      | "chart_previous"
      | "chart_all",
    successMsg: string
  ) => {
    setResetting(true);
    const res = await resetFinanceData({ scope, monthKey: selectedMonth });
    setResetting(false);
    setResetModal(null);
    if (!res.ok) {
      setToast({ type: "err", msg: res.error ?? "تعذر تنفيذ التصفير." });
    } else {
      setToast({ type: "ok", msg: successMsg });
      await fetchMonthReport(selectedMonth);
    }
    window.setTimeout(() => setToast(null), 4500);
  };

  const handleAddComparisonMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    const mk = `${newCompYear}-${newCompMonth}`;
    if (series.some((pt) => pt.monthKey === mk)) {
      setToast({
        type: "err",
        msg: `الشهر «${formatMonthLabelDZ(mk)}» مضاف بالفعل في المقارنة.`,
      });
      window.setTimeout(() => setToast(null), 4000);
      return;
    }
    setAddingMonth(true);
    const res = await addComparisonMonth(mk);
    setAddingMonth(false);
    if (!res.ok) {
      setToast({ type: "err", msg: res.error ?? "تعذر إضافة الشهر." });
      window.setTimeout(() => setToast(null), 4000);
      return;
    }
    setShowAddMonthModal(false);
    setSelectedMonth(mk);
    setExpenseDate(`${mk}-01`);
    setToast({
      type: "ok",
      msg: `تمت إضافة «${formatMonthLabelDZ(mk)}» إلى مقارنة الأداء المالي.`,
    });
    await fetchMonthReport(mk);
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleRemoveComparisonMonth = async (monthKey: string) => {
    const res = await removeComparisonMonth(monthKey);
    if (!res.ok) {
      setToast({ type: "err", msg: res.error ?? "تعذر إزالة الشهر." });
    } else {
      setToast({
        type: "ok",
        msg: `تمت إزالة «${formatMonthLabelDZ(monthKey)}» من المقارنة (بياناته المالية محفوظة بالكامل).`,
      });
      await fetchMonthReport(selectedMonth);
    }
    window.setTimeout(() => setToast(null), 4000);
  };

  const categories =
    expenseType === "fixed"
      ? FIXED_EXPENSE_CATEGORIES
      : VARIABLE_EXPENSE_CATEGORIES;

  const series = report?.monthlySeries ?? [];
  const maxBarValue = Math.max(
    1,
    ...series.flatMap((pt) => [
      pt.incomeCash,
      pt.expensesTotal,
      Math.max(0, pt.netProfit),
    ])
  );

  return (
    <div className="space-y-6 print-surface">
      {toast && (
        <div
          role="status"
          className={`no-print p-3.5 rounded-2xl border text-sm font-bold ${
            toast.type === "ok"
              ? "bg-[#CCFBF1] border-[#0D9488] text-[#0F766E]"
              : "bg-rose-50 border-rose-300 text-rose-700"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Header + Month/Year Filter + Print */}
      <div className="glass-card-strong rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-extrabold text-[#0F172A]">
            المصاريف وصافي الربح الشهري
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            {clinicSettings.clinicName} • تقرير شهر{" "}
            <strong className="text-[#0F172A]">
              {formatMonthLabelDZ(selectedMonth)}
            </strong>{" "}
            (خاص بالطبيب فقط)
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-2xl px-3.5 py-2">
            <label
              htmlFor="finance-month-picker"
              className="text-xs font-bold text-[#475569]"
            >
              الشهر والسنة:
            </label>
            <input
              id="finance-month-picker"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedMonth(e.target.value);
                  setExpenseDate(`${e.target.value}-01`);
                }
              }}
              className="text-sm font-bold text-[#0F172A] focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="button"
            onClick={() => setResetModal("profit")}
            className="rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs sm:text-sm px-3.5 py-2.5 transition cursor-pointer flex items-center gap-1.5"
            title="تصفير مداخيل ومصاريف هذا الشهر"
          >
            <ResetIcon className="w-4 h-4" />
            تصفير بيانات الشهر
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-sm px-4 py-2.5 transition cursor-pointer flex items-center gap-2"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
            طباعة التقرير المالي الشهري
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card-strong rounded-3xl p-5 space-y-1.5 border-r-4 border-[#0D9488]">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-bold text-[#0F766E] leading-snug">
              1. إجمالي المداخيل المحصّلة (كاش فعلي)
            </span>
            <button
              type="button"
              onClick={() => setResetModal("income")}
              className="no-print shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-[11px] font-bold transition cursor-pointer"
              title="تصفير مداخيل الشهر المحدد"
            >
              <ResetIcon className="w-3 h-3" />
              تصفير
            </button>
          </div>
          <strong className="font-heading text-2xl font-extrabold text-[#0F172A] tabular-nums block">
            {formatMoneyDZD(report?.totalCashCollected ?? 0, currency)}
          </strong>
          <span className="text-[11px] text-[#64748B] block">
            فحوصات وإجراءات:{" "}
            {formatMoneyDZD(report?.visitCashCollected ?? 0, currency)} • تسديد
            ديون:{" "}
            {formatMoneyDZD(report?.debtRepaymentsCollected ?? 0, currency)}
          </span>
        </div>

        <div className="glass-card-strong rounded-3xl p-5 space-y-1.5 border-r-4 border-amber-500">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-bold text-amber-800 leading-snug">
              2. الديون العالقة عند المرضى
            </span>
            <button
              type="button"
              onClick={() => setResetModal("debts")}
              className="no-print shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-[11px] font-bold transition cursor-pointer"
              title="تصفير الديون العالقة"
            >
              <ResetIcon className="w-3 h-3" />
              تصفير
            </button>
          </div>
          <strong className="font-heading text-2xl font-extrabold text-amber-700 tabular-nums block">
            {formatMoneyDZD(report?.outstandingDebtsTotal ?? 0, currency)}
          </strong>
          <span className="text-[11px] text-[#64748B] block">
            منفصلة تماماً عن الكاش المحصّل
          </span>
        </div>

        <div className="glass-card-strong rounded-3xl p-5 space-y-1.5 border-r-4 border-rose-500">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-bold text-rose-700 leading-snug">
              3. إجمالي المصاريف (ثابتة + متغيرة)
            </span>
            <button
              type="button"
              onClick={() => setResetModal("expenses")}
              className="no-print shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-[11px] font-bold transition cursor-pointer"
              title="تصفير مصاريف الشهر المحدد"
            >
              <ResetIcon className="w-3 h-3" />
              تصفير
            </button>
          </div>
          <strong className="font-heading text-2xl font-extrabold text-rose-700 tabular-nums block">
            {formatMoneyDZD(report?.totalExpenses ?? 0, currency)}
          </strong>
          <span className="text-[11px] text-[#64748B] block">
            ثابتة: {formatMoneyDZD(report?.fixedExpensesTotal ?? 0, currency)} •
            متغيرة:{" "}
            {formatMoneyDZD(report?.variableExpensesTotal ?? 0, currency)}
          </span>
        </div>

        <div
          className={`rounded-3xl p-5 space-y-1.5 text-white shadow-lg ${
            (report?.netProfit ?? 0) >= 0 ? "bg-[#0F172A]" : "bg-rose-800"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs font-bold text-[#99F6E4] leading-snug">
              4. صافي الربح الحقيقي
            </span>
            <button
              type="button"
              onClick={() => setResetModal("profit")}
              className="no-print shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-rose-500/80 text-white text-[11px] font-bold transition cursor-pointer"
              title="تصفير مداخيل ومصاريف الشهر المحدد"
            >
              <ResetIcon className="w-3 h-3" />
              تصفير
            </button>
          </div>
          <strong className="font-heading text-2xl font-extrabold text-white tabular-nums block">
            {formatMoneyDZD(report?.netProfit ?? 0, currency)}
          </strong>
          <span className="text-[11px] text-slate-300 block">
            = المداخيل المحصّلة كاش − إجمالي المصاريف
          </span>
        </div>
      </div>

      {/* Monthly Bar Chart Comparison */}
      <div className="glass-card-strong rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
              مقارنة الأداء المالي الشهري
            </h3>
            <p className="text-xs text-[#64748B]">
              المداخيل المحصّلة مقابل المصاريف وصافي الربح الحقيقي
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-[#0F172A]">
              <span className="w-3 h-3 rounded bg-[#0D9488] inline-block" />
              المداخيل كاش
            </span>
            <span className="flex items-center gap-1.5 text-[#0F172A]">
              <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
              المصاريف
            </span>
            <span className="flex items-center gap-1.5 text-[#0F172A]">
              <span className="w-3 h-3 rounded bg-[#0F172A] inline-block" />
              صافي الربح
            </span>
            <button
              type="button"
              onClick={() => setShowAddMonthModal(true)}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-extrabold transition cursor-pointer shadow-sm"
            >
              + إضافة شهر
            </button>
            <button
              type="button"
              onClick={() => setResetModal("chart")}
              className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 text-xs font-bold transition cursor-pointer"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              تصفير المقارنة
            </button>
          </div>
        </div>

        {loading && (
          <p className="text-xs font-bold text-[#0F766E]">
            جارٍ تحديث بيانات الشهر...
          </p>
        )}

        {series.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#475569]">
              لا توجد أشهر مضافة في المقارنة حالياً.
            </p>
            <button
              type="button"
              onClick={() => setShowAddMonthModal(true)}
              className="no-print inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-extrabold cursor-pointer"
            >
              + إضافة شهر للمقارنة
            </button>
          </div>
        ) : (
          <div
            className={`grid gap-4 pt-4 ${
              series.length === 1
                ? "grid-cols-1 max-w-xs"
                : series.length === 2
                  ? "grid-cols-1 sm:grid-cols-2 max-w-xl"
                  : series.length === 3
                    ? "grid-cols-1 sm:grid-cols-3"
                    : series.length === 4
                      ? "grid-cols-2 sm:grid-cols-4"
                      : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
            }`}
          >
            {series.map((pt) => {
              const incomePct = Math.round((pt.incomeCash / maxBarValue) * 100);
              const expPct = Math.round((pt.expensesTotal / maxBarValue) * 100);
              const profitPct = Math.round(
                (Math.max(0, pt.netProfit) / maxBarValue) * 100
              );
              const isSelected = pt.monthKey === selectedMonth;
              return (
                <div
                  key={pt.monthKey}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedMonth(pt.monthKey);
                    setExpenseDate(`${pt.monthKey}-01`);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedMonth(pt.monthKey);
                      setExpenseDate(`${pt.monthKey}-01`);
                    }
                  }}
                  className={`relative rounded-2xl p-3 border transition cursor-pointer ${
                    isSelected
                      ? "bg-[#F0FDFA] border-[#0D9488] ring-2 ring-[#0D9488]/20"
                      : "bg-slate-50/60 border-slate-200/70 hover:border-[#0D9488]/50"
                  }`}
                >
                  <button
                    type="button"
                    aria-label={`إزالة ${pt.monthLabel} من المقارنة`}
                    title="إزالة الشهر من المقارنة فقط (تبقى بياناته محفوظة)"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleRemoveComparisonMonth(pt.monthKey);
                    }}
                    className="no-print absolute top-2 left-2 w-6 h-6 rounded-full bg-white hover:bg-rose-100 text-slate-400 hover:text-rose-700 border border-slate-200 flex items-center justify-center text-xs font-extrabold transition cursor-pointer"
                  >
                    ×
                  </button>
                  <div className="h-36 flex items-end justify-center gap-2 pb-2 border-b border-slate-200 pt-3">
                    <div
                      title={`المداخيل كاش: ${formatMoneyDZD(pt.incomeCash, currency)}`}
                      className="w-5 rounded-t-md bg-[#0D9488] transition-all"
                      style={{ height: `${Math.max(4, incomePct)}%` }}
                    />
                    <div
                      title={`المصاريف: ${formatMoneyDZD(pt.expensesTotal, currency)}`}
                      className="w-5 rounded-t-md bg-rose-500 transition-all"
                      style={{ height: `${Math.max(4, expPct)}%` }}
                    />
                    <div
                      title={`صافي الربح: ${formatMoneyDZD(pt.netProfit, currency)}`}
                      className="w-5 rounded-t-md bg-[#0F172A] transition-all"
                      style={{ height: `${Math.max(4, profitPct)}%` }}
                    />
                  </div>
                  <div className="text-center mt-2 space-y-0.5">
                    <div className="text-xs font-extrabold text-[#0F172A]">
                      {pt.monthLabel}
                    </div>
                    <div
                      className={`text-[11px] font-bold tabular-nums ${
                        pt.netProfit >= 0 ? "text-[#0F766E]" : "text-rose-700"
                      }`}
                    >
                      {formatMoneyDZD(pt.netProfit, currency)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Expense Form + Expenses List */}
      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddExpense}
          className="no-print lg:col-span-5 glass-card-strong rounded-3xl p-6 space-y-4 h-fit"
        >
          <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
            إضافة مصروف جديد
          </h3>

          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setExpenseType("fixed")}
              className={`py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                expenseType === "fixed"
                  ? "bg-[#0F172A] text-white shadow"
                  : "text-[#475569]"
              }`}
            >
              مصروف ثابت شهري
            </button>
            <button
              type="button"
              onClick={() => setExpenseType("variable")}
              className={`py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                expenseType === "variable"
                  ? "bg-[#0F172A] text-white shadow"
                  : "text-[#475569]"
              }`}
            >
              مصروف يومي متغير
            </button>
          </div>

          <div>
            <label
              htmlFor="exp-cat"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              التصنيف
            </label>
            <select
              id="exp-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="exp-title"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              بيان المصروف
            </label>
            <input
              id="exp-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                expenseType === "fixed"
                  ? "مثال: كراء العيادة لشهر ديسمبر"
                  : "مثال: شراء لفافات جبس فايبرجلاس"
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="exp-amount"
                className="block text-xs font-bold text-[#334155] mb-1"
              >
                المبلغ ({currency})
              </label>
              <input
                id="exp-amount"
                type="number"
                required
                min={1}
                step={50}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-[#0F172A] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="exp-date"
                className="block text-xs font-bold text-[#334155] mb-1"
              >
                التاريخ
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="exp-note"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              ملاحظة (اختياري)
            </label>
            <input
              id="exp-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="رقم الوصل أو اسم المورد..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading font-bold py-3 transition cursor-pointer disabled:opacity-60"
          >
            {saving ? "جارٍ الحفظ..." : "تسجيل المصروف"}
          </button>
        </form>

        <div className="lg:col-span-7 glass-card-strong rounded-3xl p-6 space-y-4">
          <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
            سجل مصاريف {formatMonthLabelDZ(selectedMonth)} (
            {report?.expenses.length ?? 0})
          </h3>
          {!report || report.expenses.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              لا توجد مصاريف مسجلة في هذا الشهر.
            </p>
          ) : (
            <div className="ortho-table-region overflow-x-auto">
              <table className="ortho-responsive-table w-full text-sm text-right">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-[#64748B]">
                    <th className="py-2.5 px-3 font-bold">التاريخ</th>
                    <th className="py-2.5 px-3 font-bold">البيان</th>
                    <th className="py-2.5 px-3 font-bold">النوع</th>
                    <th className="py-2.5 px-3 font-bold">المبلغ</th>
                    <th className="no-print py-2.5 px-3 font-bold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td
                        dir="ltr"
                        className="py-3 px-3 text-xs text-[#475569] tabular-nums"
                      >
                        {exp.expenseDate}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#0F172A]">
                          {exp.title}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {exp.category}
                          {exp.note ? ` • ${exp.note}` : ""}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            exp.expenseType === "fixed"
                              ? "bg-slate-200 text-[#0F172A]"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {exp.expenseType === "fixed" ? "ثابت" : "متغير"}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-heading font-extrabold text-rose-700 tabular-nums">
                        {formatMoneyDZD(exp.amount, currency)}
                      </td>
                      <td className="no-print py-3 px-3">
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="text-xs font-bold text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          حذف
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Comparison Month Modal */}
      {showAddMonthModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddComparisonMonth}
            className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200"
          >
            <div>
              <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
                إضافة شهر للمقارنة
              </h3>
              <p className="text-xs text-[#64748B] mt-1">
                ستُحسب المداخيل كاش والمصاريف وصافي الربح تلقائياً من بيانات هذا
                الشهر الحقيقية في قاعدة البيانات (أو 0 دج إن لم توجد حركات).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="comp-month-select"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  الشهر
                </label>
                <select
                  id="comp-month-select"
                  value={newCompMonth}
                  onChange={(e) => setNewCompMonth(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#0F172A]"
                >
                  {Object.entries(ARABIC_MONTH_NAMES).map(([num, label]) => (
                    <option key={num} value={num}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="comp-year-input"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  السنة
                </label>
                <input
                  id="comp-year-input"
                  type="number"
                  required
                  min={2020}
                  max={2035}
                  value={newCompYear}
                  onChange={(e) => setNewCompYear(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-[#0F172A] tabular-nums"
                />
              </div>
            </div>

            {series.some((pt) => pt.monthKey === `${newCompYear}-${newCompMonth}`) && (
              <p className="text-xs font-bold text-rose-600">
                هذا الشهر مضاف بالفعل في المقارنة — اختر شهراً أو سنة أخرى.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddMonthModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-sm font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={
                  addingMonth ||
                  series.some(
                    (pt) => pt.monthKey === `${newCompYear}-${newCompMonth}`
                  )
                }
                className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white text-sm font-extrabold cursor-pointer"
              >
                {addingMonth ? "جارٍ الإضافة..." : "إضافة"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Confirmation Modal (Doctor ONLY) */}
      {resetModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <ResetIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
                  {resetModal === "income" && "تأكيد تصفير مداخيل الشهر"}
                  {resetModal === "debts" && "تأكيد تصفير الديون العالقة"}
                  {resetModal === "expenses" && "تأكيد تصفير مصاريف الشهر"}
                  {resetModal === "profit" && "تأكيد تصفير بيانات وصافي ربح الشهر"}
                  {resetModal === "chart" && "تصفير مقارنة الأداء المالي الشهري"}
                </h3>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                  {resetModal === "income" && (
                    <>
                      سيتم مسح جميع دفعات المداخيل المحصّلة لشهر{" "}
                      <strong className="text-[#0F172A]">
                        {formatMonthLabelDZ(selectedMonth)}
                      </strong>{" "}
                      فقط وإعادة قيمة البطاقة إلى 0 دج دون رفع الديون العالقة.
                    </>
                  )}
                  {resetModal === "debts" &&
                    "سيتم تصفير جميع الديون العالقة المسجلة حالياً على المرضى وإعادة البطاقة إلى 0 دج."}
                  {resetModal === "expenses" && (
                    <>
                      سيتم حذف جميع المصاريف الثابتة والمتغيرة لشهر{" "}
                      <strong className="text-[#0F172A]">
                        {formatMonthLabelDZ(selectedMonth)}
                      </strong>{" "}
                      وإعادة السجل والبطاقة إلى 0 دج.
                    </>
                  )}
                  {resetModal === "profit" && (
                    <>
                      سيتم تصفير <strong>مداخيل ومصاريف</strong> شهر{" "}
                      <strong className="text-[#0F172A]">
                        {formatMonthLabelDZ(selectedMonth)}
                      </strong>{" "}
                      معاً حتى يصبح صافي الربح الحقيقي 0 دج.
                    </>
                  )}
                  {resetModal === "chart" && (
                    <>
                      اختر نطاق التصفير للأشهر الظاهرة في الرسم البياني (المرجع:{" "}
                      <strong className="text-[#0F172A]">
                        {formatMonthLabelDZ(selectedMonth)}
                      </strong>
                      ):
                    </>
                  )}
                </p>
              </div>
            </div>

            {resetModal === "chart" ? (
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() =>
                    void executeReset(
                      "chart_previous",
                      "تم تصفير جميع الأشهر السابقة مع الإبقاء على الشهر المحدد فقط."
                    )
                  }
                  className="w-full py-3 px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-extrabold transition cursor-pointer"
                >
                  {resetting
                    ? "جارٍ التصفير..."
                    : "تصفير جميع الأشهر السابقة (إبقاء الشهر الحالي فقط)"}
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() =>
                    void executeReset(
                      "chart_all",
                      "تم تصفير جميع الأشهر المعروضة في المقارنة بنجاح."
                    )
                  }
                  className="w-full py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-extrabold transition cursor-pointer"
                >
                  {resetting
                    ? "جارٍ التصفير..."
                    : "تصفير كل الأشهر المعروضة بالكامل"}
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setResetModal(null)}
                  className="w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-sm font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setResetModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-sm font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => {
                    const labels: Record<string, string> = {
                      income: "تم تصفير مداخيل الشهر بنجاح.",
                      debts: "تم تصفير الديون العالقة بنجاح.",
                      expenses: "تم تصفير مصاريف الشهر بنجاح.",
                      profit: "تم تصفير مداخيل ومصاريف الشهر وصافي الربح بنجاح.",
                    };
                    void executeReset(resetModal, labels[resetModal]);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer"
                >
                  {resetting ? "جارٍ التصفير..." : "نعم، تصفير الآن"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
