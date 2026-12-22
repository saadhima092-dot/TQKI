"use client";

import React from "react";
import { useClinic } from "@/lib/clinic-store";
import { formatMoneyDZD } from "@/lib/seed-data";
import { StaffRole } from "@/lib/types";

interface CashClosingTabProps {
  role: StaffRole;
}

export function CashClosingTab({ role }: CashClosingTabProps) {
  const { dashboard, clinicSettings } = useClinic();
  const currency = clinicSettings.currency || "دج";
  const closing = dashboard?.todayClosing;
  const history = dashboard?.dailyClosingsHistory ?? [];
  const isDoctor = role === "doctor";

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
      {/* Header */}
      <div className="glass-card-strong rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-2xl font-extrabold text-[#0F172A]">
            صندوق اليوم
          </h2>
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
