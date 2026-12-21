"use client";

import React, { useMemo, useState } from "react";
import { useClinic } from "@/lib/clinic-store";
import { formatMoneyDZD, normalizePhoneDigits } from "@/lib/seed-data";
import { DebtItem, StaffRole } from "@/lib/types";

interface DebtsTabProps {
  role: StaffRole;
}

type DebtFilterMode = "pending" | "settled" | "all";

export function DebtsTab({ role }: DebtsTabProps) {
  const {
    dashboard,
    serverDate,
    clinicSettings,
    recordPayment,
    addDebt,
    updateDebtMeta,
  } = useClinic();

  const isSecretary = role === "secretary";
  const isDoctor = role === "doctor";
  const currency = clinicSettings.currency || "دج";
  const todayISO = dashboard?.serverDate || serverDate || "2026-01-01";
  const isTodayClosed = dashboard?.todayClosing?.isClosed ?? false;

  const patients = useMemo(() => dashboard?.patients ?? [], [dashboard?.patients]);
  const pendingGroups = useMemo(() => dashboard?.debts ?? [], [dashboard?.debts]);
  const settledItems = useMemo(
    () => dashboard?.settledDebts ?? [],
    [dashboard?.settledDebts]
  );

  const pendingItems = useMemo(
    () => pendingGroups.flatMap((g) => g.unpaidVisits),
    [pendingGroups]
  );

  const totalOutstanding = useMemo(
    () => pendingGroups.reduce((sum, g) => sum + g.totalDebt, 0),
    [pendingGroups]
  );

  // Filters & search
  const [filterMode, setFilterMode] = useState<DebtFilterMode>("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedPayments, setExpandedPayments] = useState<Record<string, boolean>>({});

  // Add Debt Form state (Secretary only)
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newDueDate, setNewDueDate] = useState(todayISO);
  const [savingMode, setSavingMode] = useState<"unpaid" | "paid" | null>(null);

  // Pay modal (Secretary only)
  const [payingItem, setPayingItem] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");

  // Edit Meta modal (phone & note only — Secretary only)
  const [editingItem, setEditingItem] = useState<DebtItem | null>(null);
  const [editPhone, setEditPhone] = useState("");
  const [editNote, setEditNote] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 4500);
  };

  // Autocomplete patient suggestions for Add Debt form
  const patientSuggestions = useMemo(() => {
    if (selectedPatientId) return [];
    const q = newName.trim().toLowerCase();
    if (q.length < 2) return [];
    const qDigits = normalizePhoneDigits(q);
    return patients
      .filter((p) => {
        const nameMatch = p.fullName.toLowerCase().includes(q);
        const phoneMatch =
          qDigits.length >= 2 &&
          normalizePhoneDigits(p.phone).includes(qDigits);
        return nameMatch || phoneMatch;
      })
      .slice(0, 5);
  }, [newName, patients, selectedPatientId]);

  const resetAddForm = () => {
    setSelectedPatientId("");
    setNewName("");
    setNewPhone("");
    setNewAmount("");
    setNewNote("");
    setNewDueDate(todayISO);
  };

  const handleSubmitNewDebt = async (paidImmediately: boolean) => {
    if (!isSecretary) return;
    const cleanName = newName.trim();
    const cleanPhone = newPhone.trim();
    const amt = Number(newAmount);

    if (!cleanName || !cleanPhone) {
      showToast("err", "يرجى إدخال اسم المريض الكامل ورقم الهاتف.");
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast("err", "يرجى إدخال مبلغ دين صحيح أكبر من 0 دج.");
      return;
    }
    if (paidImmediately && isTodayClosed) {
      showToast("err", "صندوق اليوم مغلق؛ لا يمكن تسجيل دفعة كاش جديدة بتاريخ اليوم.");
      return;
    }

    setSavingMode(paidImmediately ? "paid" : "unpaid");
    const res = await addDebt({
      patientId: selectedPatientId || undefined,
      patientName: cleanName,
      patientPhone: cleanPhone,
      amount: amt,
      note: newNote.trim(),
      dueDate: newDueDate || todayISO,
      paidImmediately,
    });
    setSavingMode(null);

    if (!res.ok) {
      showToast("err", res.error ?? "تعذر حفظ السجل.");
      return;
    }

    if (paidImmediately) {
      showToast(
        "ok",
        `تم تسجيل «${cleanName}» كمسدّد بالكامل وإضافة ${formatMoneyDZD(amt, currency)} إلى صندوق اليوم.`
      );
      setFilterMode("settled");
    } else {
      showToast(
        "ok",
        `تم حفظ دين بقيمة ${formatMoneyDZD(amt, currency)} على «${cleanName}» وإضافته لإجمالي الديون العالقة.`
      );
      setFilterMode("pending");
    }
    resetAddForm();
    setShowAddForm(false);
  };

  const handlePayDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingItem || !isSecretary) return;
    const val = Number(payAmount);
    if (!val || val <= 0) return;
    const res = await recordPayment({
      visitId: payingItem.visitId,
      amount: val,
      note: payNote.trim() || "تسديد دفعة دين",
      forceType: "debt_repayment",
    });
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تسجيل التسديد.");
    } else {
      showToast(
        "ok",
        `تم تسديد ${formatMoneyDZD(val, currency)} وإضافتها فوراً لصندوق اليوم.`
      );
      setPayingItem(null);
      setPayAmount("");
      setPayNote("");
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !isSecretary) return;
    setSavingMeta(true);
    const res = await updateDebtMeta({
      visitId: editingItem.visitId,
      patientPhone: editPhone.trim(),
      note: editNote.trim(),
    });
    setSavingMeta(false);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تعديل البيانات.");
    } else {
      showToast("ok", "تم تحديث الملاحظة ورقم الهاتف بنجاح.");
      setEditingItem(null);
    }
  };

  const filteredItems = useMemo(() => {
    let source: DebtItem[] = [];
    if (filterMode === "pending") source = pendingItems;
    else if (filterMode === "settled") source = settledItems;
    else source = [...pendingItems, ...settledItems];

    const q = searchTerm.trim().toLowerCase();
    if (!q) return source;
    const qDigits = normalizePhoneDigits(q);
    return source.filter((item) => {
      const matchName = item.patientName.toLowerCase().includes(q);
      const matchReason = item.servicesSummary.toLowerCase().includes(q);
      const matchPhone =
        qDigits.length >= 2 &&
        normalizePhoneDigits(item.patientPhone).includes(qDigits);
      return matchName || matchReason || matchPhone;
    });
  }, [filterMode, pendingItems, settledItems, searchTerm]);

  const togglePayments = (visitId: string) => {
    setExpandedPayments((prev) => ({ ...prev, [visitId]: !prev[visitId] }));
  };

  const toWhatsappLink = (phone: string) => {
    const digits = normalizePhoneDigits(phone).replace(/^0/, "213");
    return `https://wa.me/${digits}`;
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border text-sm font-bold ${
            toast.type === "ok"
              ? "bg-[#CCFBF1] border-[#0D9488] text-[#0F766E]"
              : "bg-rose-50 border-rose-300 text-rose-700"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Header Summary Card */}
      <div className="glass-card-strong rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-heading text-2xl font-extrabold text-[#0F172A]">
              الديون والمتأخرات (Crédit / Reste à payer)
            </h2>
            {isDoctor && (
              <span className="px-3 py-1 rounded-full bg-slate-200 text-slate-700 border border-slate-300 text-xs font-extrabold">
                وضع العرض فقط
              </span>
            )}
          </div>
          <p className="text-sm text-[#475569]">
            {isSecretary
              ? "إدارة الديون وتسجيل الدفعات الجديدة. أي تسديد (جزئي أو كامل) يُضاف فوراً إلى مداخيل صندوق اليوم الحالي."
              : "متابعة ومراقبة الديون العالقة وسجل التسديدات والمستخدم المسؤول عن كل عملية (بدون صلاحية تعديل أو إضافة)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isSecretary && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className={`min-h-[54px] px-5 rounded-2xl font-heading text-sm font-extrabold transition shadow-md cursor-pointer ${
                showAddForm
                  ? "bg-slate-200 text-[#0F172A] hover:bg-slate-300"
                  : "bg-[#0F172A] hover:bg-[#1E293B] text-white"
              }`}
            >
              {showAddForm ? "إغلاق نموذج الإضافة ×" : "+ إضافة دين جديد"}
            </button>
          )}

          <div
            className={`rounded-2xl border px-6 py-3.5 text-center ${
              totalOutstanding > 0
                ? "bg-rose-50 border-rose-300"
                : "bg-emerald-50 border-emerald-300"
            }`}
          >
            <span
              className={`text-xs font-bold block ${
                totalOutstanding > 0 ? "text-rose-700" : "text-emerald-700"
              }`}
            >
              إجمالي الديون العالقة
            </span>
            <strong
              className={`font-heading text-2xl font-extrabold tabular-nums ${
                totalOutstanding > 0 ? "text-rose-700" : "text-emerald-700"
              }`}
            >
              {formatMoneyDZD(totalOutstanding, currency)}
            </strong>
          </div>
        </div>
      </div>

      {/* Add New Debt Form (Secretary ONLY — stays visible even when total = 0 دج) */}
      {isSecretary && showAddForm && (
        <section className="glass-card-strong rounded-3xl p-5 sm:p-6 space-y-4 border-2 border-amber-300/80">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
                تسجيل دين جديد أو عملية دفع فوري
              </h3>
              <p className="text-xs text-[#475569]">
                اختر مريضاً سابقاً من القائمة التلقائية أو اكتب بيانات مريض جديد.
              </p>
            </div>
            <button
              type="button"
              onClick={resetAddForm}
              className="text-xs font-bold text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              مسح الحقول
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Patient Name with Autocomplete */}
            <div className="md:col-span-5 relative">
              <label
                htmlFor="debt-patient-name"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                اسم المريض الكامل *
              </label>
              <input
                id="debt-patient-name"
                type="text"
                required
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setSelectedPatientId("");
                }}
                placeholder="ابحث عن مريض سابق أو اكتب اسماً جديداً..."
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-[#0F172A]"
              />
              {selectedPatientId && (
                <span className="inline-block mt-1 text-[11px] font-bold text-[#0F766E]">
                  ✓ مرتبط بملف مريض مسجل مسبقاً
                </span>
              )}
              {patientSuggestions.length > 0 && (
                <div className="absolute z-20 right-0 left-0 mt-1 rounded-2xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100 overflow-hidden">
                  {patientSuggestions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPatientId(p.id);
                        setNewName(p.fullName);
                        setNewPhone(p.phone);
                      }}
                      className="w-full text-right px-4 py-2.5 hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="text-sm font-bold text-[#0F172A]">
                        {p.fullName}
                      </span>
                      <span
                        dir="ltr"
                        className="text-xs text-[#475569] tabular-nums"
                      >
                        {p.phone}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Phone */}
            <div className="md:col-span-3">
              <label
                htmlFor="debt-patient-phone"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                رقم الهاتف *
              </label>
              <input
                id="debt-patient-phone"
                type="tel"
                dir="ltr"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0550 12 34 56"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A] text-left tabular-nums"
              />
            </div>

            {/* Amount */}
            <div className="md:col-span-2">
              <label
                htmlFor="debt-amount"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                مبلغ الدين ({currency}) *
              </label>
              <input
                id="debt-amount"
                type="number"
                required
                min={1}
                step={100}
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="3000"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-[#0F172A] tabular-nums"
              />
            </div>

            {/* Date */}
            <div className="md:col-span-2">
              <label
                htmlFor="debt-due-date"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                تاريخ التسجيل / الاستحقاق
              </label>
              <input
                id="debt-due-date"
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A] tabular-nums"
              />
            </div>

            {/* Reason / Note */}
            <div className="md:col-span-12">
              <label
                htmlFor="debt-note"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                سبب الدين / ملاحظة
              </label>
              <input
                id="debt-note"
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="مثال: باقي سعر جبس فايبرجلاس، حقنة PRP، دين قديم من الدفتر..."
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A]"
              />
            </div>
          </div>

          {/* Two side-by-side Action Buttons: حفظ الدين vs تم الدفع */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200/80">
            <p className="text-xs text-[#475569]">
              <strong>حفظ الدين</strong> يضيفه للديون العالقة دون لمس كاش اليوم •{" "}
              <strong>تم الدفع</strong> يحفظه كمسدّد بالكامل ويضيفه مباشرةً لصندوق اليوم.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={savingMode !== null}
                onClick={() => void handleSubmitNewDebt(false)}
                className="min-h-[46px] px-6 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-heading text-sm font-extrabold transition shadow-sm cursor-pointer"
              >
                {savingMode === "unpaid" ? "جارٍ الحفظ..." : "حفظ الدين"}
              </button>
              <button
                type="button"
                disabled={savingMode !== null || isTodayClosed}
                onClick={() => void handleSubmitNewDebt(true)}
                className="min-h-[46px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-heading text-sm font-extrabold transition shadow-sm cursor-pointer"
              >
                {savingMode === "paid" ? "جارٍ التسجيل..." : "تم الدفع ✓"}
              </button>
            </div>
          </div>
        </section>
      )}

      {isTodayClosed && isSecretary && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-bold">
          صندوق اليوم مغلق حالياً؛ لا يمكن تسجيل تسديدات نقدية أو دفع فوري بتاريخ
          اليوم (يمكنك فقط حفظ دين جديد معلّق أو تعديل الملاحظات).
        </div>
      )}

      {/* Search & Status Filter Bar */}
      <div className="glass-card rounded-3xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex-1">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="🔍 بحث سريع باسم المريض، رقم الهاتف، أو سبب الدين..."
            className="w-full min-h-[44px] px-4 rounded-2xl border border-slate-300 bg-white text-sm font-medium text-[#0F172A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-2xl shrink-0">
          {(
            [
              { id: "pending", label: "الديون العالقة", count: pendingItems.length },
              { id: "settled", label: "المسددة بالكامل", count: settledItems.length },
              {
                id: "all",
                label: "الكل",
                count: pendingItems.length + settledItems.length,
              },
            ] as const
          ).map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? tab.id === "settled"
                      ? "bg-emerald-600 text-white shadow"
                      : tab.id === "pending"
                        ? "bg-rose-600 text-white shadow"
                        : "bg-[#0F172A] text-white shadow"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                    active ? "bg-white/25 text-white" : "bg-slate-200 text-[#0F172A]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty States */}
      {filteredItems.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-2">
          {filterMode === "pending" && !searchTerm ? (
            <p className="text-emerald-700 font-heading text-lg font-extrabold">
              ممتاز! لا توجد ديون عالقة على المرضى حالياً.
            </p>
          ) : filterMode === "settled" && !searchTerm ? (
            <p className="text-[#475569] font-bold">
              لا توجد ديون مسددة بالكامل في السجل بعد.
            </p>
          ) : (
            <p className="text-[#475569] font-bold">
              لا توجد نتائج مطابقة لبحثك «{searchTerm}».
            </p>
          )}
        </div>
      ) : (
        /* Detailed Debts List / Cards */
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const settled = item.isSettled || item.debtAmount === 0;
            const isExpanded = Boolean(expandedPayments[item.visitId]);
            return (
              <article
                key={item.visitId}
                className={`glass-card-strong rounded-3xl p-5 sm:p-6 space-y-4 border-r-4 ${
                  settled ? "border-emerald-500" : "border-rose-500"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Patient & Reason */}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
                        {item.patientName}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          settled
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {settled ? "مسدّد بالكامل ✓" : "معلّق (غير مدفوع)"}
                      </span>
                      {item.isManualDebt && (
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                          دين مسجل يدوياً
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#475569]">
                      <a
                        href={`tel:${normalizePhoneDigits(item.patientPhone)}`}
                        dir="ltr"
                        className="text-[#0F172A] hover:text-[#0D9488] tabular-nums"
                      >
                        📞 {item.patientPhone}
                      </a>
                      <a
                        href={toWhatsappLink(item.patientPhone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 hover:underline"
                      >
                        واتساب
                      </a>
                      <span className="tabular-nums">
                        التاريخ: <strong className="text-[#0F172A]">{item.visitDate}</strong>
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-[#334155]">
                      السبب / التفاصيل:{" "}
                      <span className="text-[#0F172A] font-bold">
                        {item.servicesSummary}
                      </span>
                    </p>

                    <p className="text-[11px] font-semibold text-[#64748B]">
                      مسجّل بواسطة:{" "}
                      <strong className="text-[#334155]">
                        {item.recordedBy}
                      </strong>
                    </p>
                  </div>

                  {/* Financial Summary */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0 lg:min-w-[300px]">
                    <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 px-3 py-2 text-center">
                      <span className="text-[10px] font-bold text-[#64748B] block">
                        المبلغ الأصلي
                      </span>
                      <strong className="font-heading text-xs sm:text-sm font-extrabold text-[#0F172A] tabular-nums">
                        {formatMoneyDZD(item.totalAmount, currency)}
                      </strong>
                    </div>
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-center">
                      <span className="text-[10px] font-bold text-emerald-700 block">
                        المدفوع
                      </span>
                      <strong className="font-heading text-xs sm:text-sm font-extrabold text-emerald-700 tabular-nums">
                        {formatMoneyDZD(item.paidAmount, currency)}
                      </strong>
                    </div>
                    <div
                      className={`rounded-2xl border px-3 py-2 text-center ${
                        settled
                          ? "bg-emerald-100/70 border-emerald-300 text-emerald-800"
                          : "bg-rose-50 border-rose-300 text-rose-700"
                      }`}
                    >
                      <span className="text-[10px] font-bold block">الباقي</span>
                      <strong className="font-heading text-xs sm:text-sm font-extrabold tabular-nums">
                        {formatMoneyDZD(item.debtAmount, currency)}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Footer Row: Payments History Toggle + Secretary-only Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => togglePayments(item.visitId)}
                    className="text-xs font-extrabold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    {isExpanded
                      ? "إخفاء سجل الدفعات ▲"
                      : `عرض سجل الدفعات السابقة (${item.payments.length}) ▼`}
                  </button>

                  {isSecretary && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setEditPhone(item.patientPhone);
                          setEditNote(item.complaint || item.servicesSummary);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold cursor-pointer"
                      >
                        تعديل الملاحظة / الهاتف
                      </button>

                      {!settled && (
                        <button
                          type="button"
                          disabled={isTodayClosed}
                          onClick={() => {
                            setPayingItem(item);
                            setPayAmount(String(item.debtAmount));
                            setPayNote("");
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                        >
                          تسديد دفعة
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Expandable Payments History Log */}
                {isExpanded && (
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2">
                    <h4 className="text-xs font-extrabold text-[#0F172A]">
                      سجل الدفعات المسجّلة لهذا الملف
                    </h4>
                    {item.payments.length === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        لا توجد دفعات مسددة لهذا الدين حتى الآن.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-200/70 text-xs">
                        {item.payments.map((pay) => (
                          <li
                            key={pay.id}
                            className="py-2 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="space-y-0.5">
                              <span className="font-bold text-[#0F172A] tabular-nums">
                                {pay.paymentDate}
                              </span>{" "}
                              <span className="text-[#475569]">
                                — {pay.note || "دفعة نقدية"}
                              </span>
                              <span className="block text-[11px] text-[#64748B]">
                                مسجّل بواسطة: {pay.recordedBy}
                              </span>
                            </div>
                            <strong className="font-heading text-sm font-extrabold text-emerald-700 tabular-nums">
                              {formatMoneyDZD(pay.amount, currency)}
                            </strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Pay Debt Modal (Secretary ONLY) */}
      {isSecretary && payingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handlePayDebt}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200"
          >
            <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
              تسديد دين — {payingItem.patientName}
            </h3>
            <p className="text-xs text-[#475569]">
              السبب: {payingItem.servicesSummary} ({payingItem.visitDate})
              <br />
              المتبقي حالياً:{" "}
              <strong className="text-rose-600 tabular-nums">
                {formatMoneyDZD(payingItem.debtAmount, currency)}
              </strong>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPayAmount(String(payingItem.debtAmount))}
                className="flex-1 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-extrabold cursor-pointer"
              >
                تسديد كامل المبلغ
              </button>
              <button
                type="button"
                onClick={() =>
                  setPayAmount(String(Math.max(100, Math.round(payingItem.debtAmount / 2))))
                }
                className="flex-1 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-extrabold cursor-pointer"
              >
                تسديد النصف
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                المبلغ المراد تسديده ({currency}) — جزئي أو كامل
              </label>
              <input
                type="number"
                required
                min={1}
                max={payingItem.debtAmount}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-300 text-base font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                ملاحظة
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="تسديد دفعة نقدية"
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingItem(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
              >
                تأكيد التسديد وإضافة للصندوق
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Note / Phone Modal (Secretary ONLY — no amount edit, no delete!) */}
      {isSecretary && editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMeta}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200"
          >
            <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
              تعديل بيانات التواصل والملاحظة — {editingItem.patientName}
            </h3>
            <p className="text-xs text-[#475569]">
              لحماية الصندوق، لا يمكن تعديل مبلغ الدين أو حذفه؛ يُسمح فقط بتحديث
              رقم الهاتف والملاحظة.
            </p>
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                رقم الهاتف
              </label>
              <input
                type="tel"
                dir="ltr"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm text-left tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                سبب الدين / ملاحظة
              </label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {savingMeta ? "جارٍ الحفظ..." : "حفظ التعديلات"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
