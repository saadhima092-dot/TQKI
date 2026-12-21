"use client";

import React, { useEffect, useState } from "react";
import { useClinic } from "@/lib/clinic-store";
import { formatMoneyDZD } from "@/lib/seed-data";
import { StaffRole } from "@/lib/types";

interface CashClosingTabProps {
  role: StaffRole;
}

export function CashClosingTab({ role }: CashClosingTabProps) {
  const { dashboard, clinicSettings, closeDailyRegister } = useClinic();
  const currency = clinicSettings.currency || "دج";
  const closing = dashboard?.todayClosing;
  const history = dashboard?.dailyClosingsHistory ?? [];
  const isDoctor = role === "doctor";
  const isClosed = closing?.isClosed ?? false;

  const [actualCashInput, setActualCashInput] = useState<string>("");
  const [closingNote, setClosingNote] = useState<string>("");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  useEffect(() => {
    if (!closing) return;
    if (closing.isClosed && closing.closingRecord) {
      setActualCashInput(String(closing.closingRecord.actualCash));
      setClosingNote(closing.closingRecord.note || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing?.date, closing?.isClosed]);

  const parsedActual = Number(actualCashInput);
  const validActual =
    actualCashInput.trim() !== "" && Number.isFinite(parsedActual) && parsedActual >= 0
      ? parsedActual
      : 0;

  const handleCloseDay = async () => {
    if (!closing || !isDoctor || isClosed) return;
    if (actualCashInput.trim() === "" || !Number.isFinite(parsedActual) || parsedActual < 0) {
      setToast({
        type: "err",
        msg: "يرجى إدخال المبلغ المحصّل فعلياً (كاش) في الدرج قبل إغلاق الصندوق.",
      });
      window.setTimeout(() => setToast(null), 4000);
      return;
    }
    setSubmitting(true);
    const res = await closeDailyRegister({
      date: closing.date,
      actualCash: validActual,
      note: closingNote.trim(),
    });
    setSubmitting(false);
    setConfirming(false);

    if (!res.ok) {
      setToast({ type: "err", msg: res.error ?? "تعذر إغلاق صندوق اليوم." });
    } else {
      setToast({
        type: "ok",
        msg: "تم إغلاق صندوق اليوم وحفظ التقرير نهائياً وقفل تعديلات معاملات اليوم.",
      });
    }
    window.setTimeout(() => setToast(null), 5000);
  };

  if (!closing) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center text-[#475569] font-semibold">
        جارٍ تحميل بيانات صندوق اليوم...
      </div>
    );
  }

  const payments = closing.todayPayments ?? [];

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

      {/* Header */}
      <div className="glass-card-strong rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-heading text-2xl font-extrabold text-[#0F172A]">
              صندوق اليوم (Clôture de caisse)
            </h2>
            {isClosed ? (
              <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-bold">
                مغلق نهائياً
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] border border-[#0D9488]/30 text-xs font-bold">
                مفتوح للتسجيل
              </span>
            )}
          </div>
          <p className="text-sm text-[#475569] mt-1">
            التاريخ:{" "}
            <strong dir="ltr" className="tabular-nums text-[#0F172A]">
              {closing.date}
            </strong>{" "}
            • الحالات المفحوصة:{" "}
            <strong className="tabular-nums text-[#0F172A]">
              {closing.completedVisitsCount}
            </strong>{" "}
            • في الانتظار:{" "}
            <strong className="tabular-nums text-[#0F172A]">
              {closing.waitingVisitsCount}
            </strong>
          </p>
        </div>

        {!isDoctor && (
          <div className="rounded-2xl bg-slate-100 border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#334155]">
            صلاحية السكرتيرة: عرض ملخص صندوق اليوم الحالي فقط
          </div>
        )}
      </div>

      {/* Summary Breakdown Cards (3 balanced columns) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-1.5">
          <span className="text-xs font-bold text-[#475569] block">
            مجموع فواتير «تم الفحص» اليوم
          </span>
          <strong className="font-heading text-2xl font-extrabold text-[#0F172A] tabular-nums block">
            {formatMoneyDZD(closing.totalBilledToday, currency)}
          </strong>
          <span className="text-[11px] text-[#64748B]">
            {closing.completedVisitsCount} زيارات مكتملة
          </span>
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-1.5 border-r-4 border-rose-400">
          <span className="text-xs font-bold text-rose-700 block">
            (−) الديون الجديدة اليوم
          </span>
          <strong className="font-heading text-2xl font-extrabold text-rose-700 tabular-nums block">
            − {formatMoneyDZD(closing.newDebtsToday, currency)}
          </strong>
          <span className="text-[11px] text-[#64748B]">
            مبالغ متبقية لم تُدفع بعد
          </span>
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-1.5 border-r-4 border-[#0D9488]">
          <span className="text-xs font-bold text-[#0F766E] block">
            (+) تسديدات ديون سابقة اليوم
          </span>
          <strong className="font-heading text-2xl font-extrabold text-[#0F766E] tabular-nums block">
            + {formatMoneyDZD(closing.oldDebtRepaymentsToday, currency)}
          </strong>
          <span className="text-[11px] text-[#64748B]">
            مقبوضات زيارات من أيام سابقة
          </span>
        </div>
      </div>

      {/* Daily Closing Panel */}
      <div className="glass-card-strong rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
            إغلاق الصندوق اليومي
          </h3>
          {isClosed && closing.closingRecord && (
            <span className="text-xs font-semibold text-[#475569]">
              أُغلق بواسطة <strong>{closing.closingRecord.closedBy}</strong> في{" "}
              <span dir="ltr">{closing.closingRecord.closedAt.slice(0, 16).replace("T", " ")}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label
              htmlFor="actual-cash-input"
              className="block text-sm font-bold text-[#0F172A] mb-1.5"
            >
              المبلغ المحصّل فعلياً (كاش) في الدرج ({currency})
            </label>
            <input
              id="actual-cash-input"
              type="number"
              min={0}
              step={100}
              disabled={isClosed}
              value={actualCashInput}
              onChange={(e) => setActualCashInput(e.target.value)}
              className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-lg font-extrabold text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488] disabled:bg-slate-100 disabled:text-slate-600"
              placeholder="أدخل المبلغ الفعلي في الدرج"
            />
          </div>

          <div className="flex flex-col gap-2">
            {isDoctor && !isClosed && (
              <>
                {!confirming ? (
                  <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    className="w-full rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-heading font-bold py-3.5 px-4 transition shadow-md cursor-pointer"
                  >
                    إغلاق صندوق اليوم
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleCloseDay}
                      className="flex-1 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold py-3.5 px-3 text-sm transition cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? "جارٍ الإغلاق..." : "تأكيد الإغلاق النهائي"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(false)}
                      className="rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                )}
              </>
            )}

            {!isDoctor && !isClosed && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs font-bold text-amber-900">
                زر «إغلاق صندوق اليوم» متاح للطبيب فقط لمراجعة الحسابات وقفل
                معاملات اليوم.
              </div>
            )}

            {isClosed && (
              <div className="rounded-2xl bg-slate-900 text-white p-3.5 text-xs font-bold text-center">
                تم قفل هذا اليوم نهائياً في قاعدة البيانات
              </div>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="closing-note-input"
            className="block text-xs font-bold text-[#475569] mb-1"
          >
            ملاحظة الإغلاق (اختياري)
          </label>
          <input
            id="closing-note-input"
            type="text"
            disabled={isClosed || !isDoctor}
            value={closingNote}
            onChange={(e) => setClosingNote(e.target.value)}
            placeholder="مثال: تم تسليم الصندوق للطبيب / فرق فكة..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0D9488] disabled:bg-slate-100"
          />
        </div>
      </div>

      {/* Today's Cash Movements */}
      <div className="glass-card-strong rounded-3xl p-6 space-y-4">
        <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
          حركات الدفع المسجّلة اليوم ({payments.length})
        </h3>
        {payments.length === 0 ? (
          <p className="text-sm text-[#64748B] py-4">
            لم تُسجَّل مقبوضات اليوم بعد.
          </p>
        ) : (
          <div className="ortho-table-region overflow-x-auto">
            <table className="ortho-responsive-table w-full text-sm text-right">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-[#64748B]">
                  <th className="py-2.5 px-3 font-bold">المريض</th>
                  <th className="py-2.5 px-3 font-bold">نوع الدفع</th>
                  <th className="py-2.5 px-3 font-bold">المبلغ</th>
                  <th className="py-2.5 px-3 font-bold">الملاحظة</th>
                  <th className="py-2.5 px-3 font-bold">سُجّل بواسطة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-bold text-[#0F172A]">
                      {p.patientName || "مريض"}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          p.paymentType === "debt_repayment"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#CCFBF1] text-[#0F766E]"
                        }`}
                      >
                        {p.paymentType === "debt_repayment"
                          ? "تسديد دين سابق"
                          : "دفعة زيارة"}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-heading font-extrabold text-[#0F766E] tabular-nums">
                      {formatMoneyDZD(p.amount, currency)}
                    </td>
                    <td className="py-3 px-3 text-[#475569]">
                      {p.note || "—"}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#64748B]">
                      {p.recordedBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Closed Days History (Doctor ONLY) */}
      {isDoctor && (
        <div className="glass-card-strong rounded-3xl p-6 space-y-4">
          <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
            سجل الأيام المغلقة (خاص بالطبيب)
          </h3>
          {history.length === 0 ? (
            <p className="text-sm text-[#64748B] py-4">
              لا توجد تقارير إغلاق يومي محفوظة بعد.
            </p>
          ) : (
            <div className="ortho-table-region overflow-x-auto">
              <table className="ortho-responsive-table w-full text-sm text-right">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-[#64748B]">
                    <th className="py-2.5 px-3 font-bold">التاريخ</th>
                    <th className="py-2.5 px-3 font-bold">الحالات</th>
                    <th className="py-2.5 px-3 font-bold">المبلغ المحصّل فعلياً</th>
                    <th className="py-2.5 px-3 font-bold">ملاحظة</th>
                    <th className="py-2.5 px-3 font-bold">أُغلق بواسطة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td
                        dir="ltr"
                        className="py-3 px-3 font-bold text-[#0F172A] tabular-nums"
                      >
                        {rec.closingDate}
                      </td>
                      <td className="py-3 px-3 tabular-nums">
                        {rec.completedVisitsCount}
                      </td>
                      <td className="py-3 px-3 tabular-nums font-bold text-[#0F172A]">
                        {formatMoneyDZD(rec.actualCash, currency)}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#475569]">
                        {rec.note || "—"}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#64748B]">
                        {rec.closedBy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
