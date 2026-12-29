"use client";

import React, { useMemo, useState } from "react";
import { useClinic } from "@/lib/clinic-store";
import {
  AppointmentRequestRecord,
  AppointmentRequestStatus,
} from "@/lib/types";

type FilterStatus = "all" | AppointmentRequestStatus;

const STATUS_META: Record<
  AppointmentRequestStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "قيد الانتظار",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
  },
  confirmed: {
    label: "مؤكد",
    badgeClass: "bg-[#CCFBF1] text-[#0F766E] border-[#0D9488]/35",
  },
  converted_to_queue: {
    label: "أُدخل للطابور",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-300",
  },
  cancelled: {
    label: "ملغى",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-300",
  },
};

function formatCreatedAt(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("ar-DZ", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function AppointmentRequestsTab() {
  const {
    staffSession,
    dashboard,
    refreshDashboard,
    updateAppointmentRequest,
    deleteAppointmentRequest,
  } = useClinic();
  const isSecretary = staffSession?.role === "secretary";

  const requests = useMemo(
    () => dashboard?.appointmentRequests ?? [],
    [dashboard?.appointmentRequests]
  );

  const [filter, setFilter] = useState<FilterStatus>("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingReq, setDeletingReq] =
    useState<AppointmentRequestRecord | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 4000);
  };

  const counts = useMemo(() => {
    return {
      all: requests.length,
      pending: requests.filter((r) => r.status === "pending").length,
      confirmed: requests.filter((r) => r.status === "confirmed").length,
      converted_to_queue: requests.filter(
        (r) => r.status === "converted_to_queue"
      ).length,
      cancelled: requests.filter((r) => r.status === "cancelled").length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.patientName.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q) ||
        r.preferredDate.includes(q) ||
        r.preferredTime.includes(q)
      );
    });
  }, [requests, filter, search]);

  const handleAction = async (
    req: AppointmentRequestRecord,
    action: "confirm" | "cancel" | "restore" | "convert_to_queue"
  ) => {
    setBusyId(req.id);
    const res = await updateAppointmentRequest(req.id, action);
    setBusyId(null);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تحديث الطلب.");
      return;
    }
    if (action === "confirm") {
      showToast("ok", `تم تأكيد طلب موعد «${req.patientName}».`);
    } else if (action === "convert_to_queue") {
      const conv = res.result as
        | { visitDate?: string; queueNumber?: number }
        | undefined;
      if (conv?.visitDate && conv?.queueNumber) {
        showToast(
          "ok",
          `تم إدخال «${req.patientName}» إلى طابور يوم ${conv.visitDate} برقم #${conv.queueNumber} (في الانتظار — 0 دج).`
        );
      } else {
        showToast(
          "ok",
          `تم إدخال «${req.patientName}» إلى طابور يوم ${req.preferredDate} بحالة «في الانتظار» (0 دج).`
        );
      }
    } else if (action === "cancel") {
      showToast("ok", `تم إلغاء طلب موعد «${req.patientName}».`);
    } else {
      showToast("ok", `تمت إعادة الطلب «${req.patientName}» إلى قيد الانتظار.`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReq) return;
    setBusyId(deletingReq.id);
    const res = await deleteAppointmentRequest(deletingReq.id);
    setBusyId(null);
    const name = deletingReq.patientName;
    setDeletingReq(null);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر حذف الطلب.");
      return;
    }
    showToast("ok", `تم حذف طلب الموعد الخاص بـ «${name}».`);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshDashboard();
    setRefreshing(false);
  };

  const buildConfirmWhatsappHref = (req: AppointmentRequestRecord) => {
    const digits = req.phone.replace(/\D/g, "");
    const intl = digits.startsWith("0")
      ? `213${digits.slice(1)}`
      : digits.startsWith("213")
        ? digits
        : `213${digits}`;
    const timePart = req.preferredTime
      ? ` على الساعة ${req.preferredTime}`
      : "";
    const msg = `السلام عليكم ${req.patientName}، تم تأكيد موعدك في عيادة د. عمار فلاح يوم ${req.preferredDate}${timePart}. نرحب بك.`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
  };

  const buildTurnSoonWhatsappHref = (req: AppointmentRequestRecord) => {
    const digits = req.phone.replace(/\D/g, "");
    const intl = digits.startsWith("0")
      ? `213${digits.slice(1)}`
      : digits.startsWith("213")
        ? digits
        : `213${digits}`;
    const msg = `السلام عليكم ${req.patientName}، دورك اقترب في عيادة د. عمار فلاح، يرجى الحضور قريباً إلى العيادة.`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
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

      {/* Header KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-card-strong rounded-3xl p-4 sm:p-5">
          <span className="text-xs font-bold text-[#64748B] block">
            طلبات جديدة (بانتظار التأكيد)
          </span>
          <strong className="font-heading text-3xl font-extrabold text-amber-600 tabular-nums mt-1 block">
            {counts.pending}
          </strong>
        </div>
        <div className="glass-card-strong rounded-3xl p-4 sm:p-5">
          <span className="text-xs font-bold text-[#64748B] block">
            طلبات مؤكدة هاتفياً
          </span>
          <strong className="font-heading text-3xl font-extrabold text-[#0D9488] tabular-nums mt-1 block">
            {counts.confirmed}
          </strong>
        </div>
        <div className="glass-card-strong rounded-3xl p-4 sm:p-5">
          <span className="text-xs font-bold text-[#64748B] block">
            أُدخلت للطابور اليومي
          </span>
          <strong className="font-heading text-3xl font-extrabold text-sky-700 tabular-nums mt-1 block">
            {counts.converted_to_queue}
          </strong>
        </div>
        <div className="glass-card-strong rounded-3xl p-4 sm:p-5">
          <span className="text-xs font-bold text-[#64748B] block">
            إجمالي الطلبات
          </span>
          <strong className="font-heading text-3xl font-extrabold text-[#0F172A] tabular-nums mt-1 block">
            {counts.all}
          </strong>
        </div>
      </div>

      {/* Main Card */}
      <div className="glass-card-strong rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-extrabold text-[#0F172A]">
              طلبات المواعيد الواردة (Demandes de RDV)
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              راجع الطلبات المرسلة من الموقع، حدّث حالة الموعد ليظهر تأكيده للمريض
              عبر الموقع (أو أرسل له رسالة واتساب)، ثم أدخله إلى الطابور اليومي
              عند حضوره.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold px-4 py-2.5 transition cursor-pointer disabled:opacity-60"
          >
            <span>{refreshing ? "جارٍ التحديث..." : "تحديث الطلبات"}</span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: `الكل (${counts.all})` },
                { id: "pending", label: `قيد الانتظار (${counts.pending})` },
                { id: "confirmed", label: `مؤكد (${counts.confirmed})` },
                {
                  id: "converted_to_queue",
                  label: `أُدخل للطابور (${counts.converted_to_queue})`,
                },
                { id: "cancelled", label: `ملغى (${counts.cancelled})` },
              ] as Array<{ id: FilterStatus; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                  filter === f.id
                    ? "bg-[#0F172A] text-white border-[#0F172A]"
                    : "bg-white text-[#475569] border-slate-200 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم، الهاتف، أو التاريخ..."
            className="w-full md:w-72 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
          />
        </div>

        {/* Table */}
        {filteredRequests.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-10 text-center space-y-1">
            <p className="font-heading text-base font-bold text-[#0F172A]">
              لا توجد طلبات مواعيد مطابقة حالياً
            </p>
            <p className="text-xs text-[#64748B]">
              ستظهر هنا الطلبات الجديدة فور إرسالها من زر «طلب موعد» في الواجهة
              الرئيسية.
            </p>
          </div>
        ) : (
          <div className="ortho-table-region overflow-x-auto">
            <table className="ortho-responsive-table w-full text-sm text-right">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-[#64748B]">
                  <th className="py-2.5 px-3 font-bold">المريض</th>
                  <th className="py-2.5 px-3 font-bold">الهاتف</th>
                  <th className="py-2.5 px-3 font-bold">اليوم والوقت المفضل</th>
                  <th className="py-2.5 px-3 font-bold">الملاحظة / السبب</th>
                  <th className="py-2.5 px-3 font-bold">الحالة</th>
                  <th className="py-2.5 px-3 font-bold">إجراءات سريعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map((req) => {
                  const meta = STATUS_META[req.status];
                  const isBusy = busyId === req.id;
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-3">
                        <div className="font-extrabold text-[#0F172A]">
                          {req.patientName}
                        </div>
                        <div
                          dir="ltr"
                          className="text-[11px] text-[#64748B] tabular-nums mt-0.5 text-right"
                        >
                          {formatCreatedAt(req.createdAt)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col items-start gap-1.5">
                          <a
                            href={`tel:${req.phone.replace(/\s+/g, "")}`}
                            dir="ltr"
                            className="font-bold text-[#0F172A] hover:text-[#0D9488] tabular-nums"
                          >
                            {req.phone}
                          </a>
                          <div className="flex flex-wrap items-center gap-1">
                            <a
                              href={buildConfirmWhatsappHref(req)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#DCFCE7] hover:bg-[#16A34A] text-[#166534] hover:text-white border border-[#86EFAC] text-[11px] font-bold transition"
                              title="إرسال رسالة تأكيد الموعد عبر واتساب"
                            >
                              <span>تأكيد عبر واتساب</span>
                            </a>
                            <a
                              href={buildTurnSoonWhatsappHref(req)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-white border border-amber-300 text-[11px] font-bold transition"
                              title="إرسال تنبيه باقتراب الدور عبر واتساب"
                            >
                              <span>اقترب دورك</span>
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            dir="ltr"
                            className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-[#0F172A] text-xs font-extrabold tabular-nums"
                          >
                            {req.preferredDate}
                          </span>
                          {req.preferredTime ? (
                            <span
                              dir="ltr"
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#CCFBF1] text-[#0F766E] text-[11px] font-extrabold tabular-nums"
                            >
                              {req.preferredTime}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              وقت غير محدد
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 max-w-[240px]">
                        <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-wrap">
                          {req.notes || (
                            <span className="text-slate-400">
                              لا توجد ملاحظة
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-bold whitespace-nowrap ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {req.status === "pending" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAction(req, "confirm")}
                              className="rounded-xl bg-[#CCFBF1] hover:bg-[#0D9488] text-[#0F766E] hover:text-white border border-[#0D9488]/30 text-xs font-bold px-3 py-1.5 transition cursor-pointer disabled:opacity-60"
                            >
                              تأكيد
                            </button>
                          )}

                          {isSecretary &&
                            (req.status === "pending" ||
                              req.status === "confirmed") && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleAction(req, "convert_to_queue")
                              }
                              className="rounded-xl bg-[#0F172A] hover:bg-[#0D9488] text-white text-xs font-bold px-3 py-1.5 transition cursor-pointer disabled:opacity-60"
                            >
                              إدخال للطابور
                            </button>
                          )}

                          {(req.status === "pending" ||
                            req.status === "confirmed") && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAction(req, "cancel")}
                              className="rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold px-3 py-1.5 transition cursor-pointer disabled:opacity-60"
                            >
                              إلغاء
                            </button>
                          )}

                          {req.status === "cancelled" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAction(req, "restore")}
                              className="rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold px-3 py-1.5 transition cursor-pointer disabled:opacity-60"
                            >
                              استرجاع
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeletingReq(req)}
                            className="rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-bold px-2.5 py-1.5 transition cursor-pointer disabled:opacity-60"
                            title="حذف الطلب نهائياً"
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200">
            <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
              تأكيد حذف طلب الموعد
            </h3>
            <p className="text-sm text-[#334155] leading-relaxed">
              هل أنت متأكد من حذف طلب الموعد الخاص بـ{" "}
              <strong className="text-[#0F172A]">
                {deletingReq.patientName}
              </strong>{" "}
              (<span dir="ltr">{deletingReq.phone}</span>)؟
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busyId === deletingReq.id}
                onClick={() => setDeletingReq(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-sm font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busyId === deletingReq.id}
                onClick={() => void handleConfirmDelete()}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer"
              >
                {busyId === deletingReq.id ? "جارٍ الحذف..." : "نعم، حذف"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
