"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { PatientNavbar } from "@/components/PatientNavbar";
import { LUXURY_EASE } from "@/components/MotionPrimitives";
import { useClinic } from "@/lib/clinic-store";
import {
  formatEstimatedWaitAR,
  formatLastUpdatedTimeDZ,
  getClinicStatusMeta,
  getEffectiveClinicStatus,
} from "@/lib/seed-data";
import {
  AppointmentRequestStatus,
  PublicAppointmentStatusItem,
} from "@/lib/types";

const PUBLIC_STATUS_META: Record<
  AppointmentRequestStatus,
  { label: string; badgeClass: string; note: string }
> = {
  pending: {
    label: "قيد المراجعة",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    note: "طلبك مستلم وقيد المراجعة. يرجى متابعة هذه الصفحة لمعرفة حالة تأكيد موعدك (التوقيت تقديري وقد يتغيّر).",
  },
  confirmed: {
    label: "مؤكد",
    badgeClass: "bg-[#CCFBF1] text-[#0F766E] border-[#0D9488]/40",
    note: "تم تأكيد موعدك في العيادة. نرحب بك في الوقت المحدد.",
  },
  converted_to_queue: {
    label: "مؤكد — تم تسجيل الحضور",
    badgeClass: "bg-sky-100 text-sky-900 border-sky-300",
    note: "تم تأكيد حضورك في العيادة. يرجى متابعة النداء داخل قاعة الانتظار.",
  },
  cancelled: {
    label: "ملغى / مرفوض",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300",
    note: "تم إلغاء هذا الطلب. يمكنك تقديم طلب موعد جديد أو التواصل مع العيادة.",
  },
};

export default function LiveQueueTrackerPage() {
  const { queueMetrics, clinicSettings, openRequestModal } = useClinic();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<PublicAppointmentStatusItem[] | null>(
    null
  );

  const [statusTick, setStatusTick] = useState<number>(0);

  useEffect(() => {
    const t0 = window.setTimeout(() => setStatusTick(Date.now()), 0);
    const interval = window.setInterval(() => setStatusTick(Date.now()), 60000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(interval);
    };
  }, []);

  const effectiveStatus =
    statusTick > 0
      ? getEffectiveClinicStatus(queueMetrics.clinicStatus, new Date(statusTick))
      : queueMetrics.clinicStatus;
  const statusMeta = getClinicStatusMeta(effectiveStatus);
  const lastUpdatedLabel = formatLastUpdatedTimeDZ(queueMetrics.lastUpdatedAt);
  const estimatedWaitText = formatEstimatedWaitAR(
    queueMetrics.estimatedWaitMinutes,
    queueMetrics.waitingCount
  );

  const whatsappClean = clinicSettings.whatsappNumber.replace(/[^\d]/g, "");
  const whatsappHref = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    `السلام عليكم، أود الاستفسار عن حالة موعدي في ${clinicSettings.clinicName}`
  )}`;
  const landlineDisplay = (clinicSettings.landline || "039 42 65 75").trim();
  const landlineHref = `tel:${landlineDisplay.replace(/\D/g, "")}`;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = phone.trim();
    if (cleaned.replace(/\D/g, "").length < 8) {
      setErrorMsg("يرجى إدخال رقم هاتف صحيح (8 أرقام على الأقل).");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/appointment-requests/lookup?phone=${encodeURIComponent(cleaned)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        results?: PublicAppointmentStatusItem[];
      };
      if (!res.ok || !json.ok) {
        setResults(null);
        setErrorMsg(json.error ?? "تعذر التحقق من حالة الموعد حالياً.");
      } else {
        setResults(json.results ?? []);
      }
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم، يرجى المحاولة لاحقاً.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PatientNavbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: LUXURY_EASE }}
          className="text-center space-y-3"
        >
          <span
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-sm font-bold ${statusMeta.badgeClass}`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${statusMeta.dotClass}`} />
            حالة العيادة الآن: {statusMeta.label}
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0F172A]">
            تتبع حالة الموعد
          </h1>
          <p className="text-base text-[#475569] max-w-xl mx-auto leading-relaxed">
            تابع عدد المنتظرين والوقت التقديري في قاعة الانتظار مباشرة، وتحقّق من
            حالة موعدك المسجل عبر الموقع.
          </p>
        </motion.div>

        {/* Public Live Queue Telemetry Cards (Only 2 cards) */}
        <div className="space-y-3 max-w-2xl mx-auto w-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="glass-card-strong rounded-3xl p-6 sm:p-7 text-center">
              <span className="text-sm font-semibold text-[#475569] block">
                في قاعة الانتظار الآن
              </span>
              <strong className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0F172A] tabular-nums block mt-2">
                {queueMetrics.waitingCount}
              </strong>
              <span className="text-xs text-[#64748B] block mt-1.5">
                {queueMetrics.waitingCount === 0
                  ? "لا يوجد انتظار"
                  : "مريض في الانتظار"}
              </span>
            </div>
            <div className="glass-card-strong rounded-3xl p-6 sm:p-7 text-center">
              <span className="text-sm font-semibold text-[#475569] block">
                الانتظار التقديري
              </span>
              <strong
                className={`font-heading font-extrabold text-[#0D9488] tabular-nums block mt-2 leading-tight ${
                  queueMetrics.waitingCount === 0 ||
                  queueMetrics.estimatedWaitMinutes <= 0
                    ? "text-2xl sm:text-3xl pt-2"
                    : "text-3xl sm:text-4xl"
                }`}
              >
                {estimatedWaitText}
              </strong>
              <span className="text-xs text-[#64748B] block mt-1.5">
                {queueMetrics.waitingCount === 0
                  ? "متاح الآن"
                  : `لـ ${queueMetrics.waitingCount} منتظر`}
              </span>
            </div>
          </div>

          {lastUpdatedLabel && (
            <p className="text-xs font-semibold text-[#64748B] text-center tabular-nums">
              آخر تحديث للأرقام: {lastUpdatedLabel}
            </p>
          )}
        </div>

        {/* Phone-Only Appointment Status Lookup (NO queue numbers!) */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06, ease: LUXURY_EASE }}
          className="glass-card-strong rounded-3xl p-6 sm:p-8 max-w-2xl mx-auto w-full space-y-5"
        >
          <div className="space-y-1.5 text-center sm:text-right">
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#0F172A]">
              تتبّع حالة موعدك
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              إذا قمت بطلب موعد عبر الموقع، أدخل رقم هاتفك لمعرفة حالة طلبك
              وموعدك المؤكد.
            </p>
          </div>

          <form onSubmit={handleLookup} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="appointment-phone-lookup"
                type="tel"
                dir="ltr"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="05 / 06 / 07 XX XX XX XX"
                aria-label="رقم الهاتف للاستعلام عن حالة الموعد"
                className="flex-1 min-h-[54px] px-5 rounded-2xl border border-slate-300 bg-white text-lg font-bold text-[#0F172A] text-left tabular-nums focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
              />
              <button
                type="submit"
                disabled={loading}
                className="min-h-[54px] px-7 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white font-heading text-base font-bold transition-colors cursor-pointer shrink-0 shadow-sm"
              >
                {loading ? "جارٍ التحقق..." : "تحقق من موعدي"}
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700"
              >
                {errorMsg}
              </div>
            )}
          </form>

          {/* Lookup Results */}
          {results !== null && (
            <div className="pt-2 space-y-3">
              {results.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-center space-y-4">
                  <p className="text-sm font-bold text-[#334155] leading-relaxed">
                    لا يوجد طلب موعد مسجل بهذا الرقم على الموقع. يمكنك طلب موعد
                    جديد أو التواصل معنا عبر واتساب.
                  </p>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={openRequestModal}
                      className="inline-flex items-center justify-center gap-2 bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-sm font-bold px-5 py-2.5 rounded-xl cursor-pointer transition"
                    >
                      <span>طلب موعد جديد</span>
                    </button>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-white font-heading text-sm font-bold px-5 py-2.5 rounded-xl transition"
                    >
                      <span>تواصل عبر واتساب</span>
                    </a>
                  </div>
                </div>
              ) : (
                results.map((item) => {
                  const meta = PUBLIC_STATUS_META[item.status];
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#F8FAFC] border border-slate-200 border-r-4 border-r-[#0D9488] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="font-heading text-lg font-extrabold text-[#0F172A]">
                          {item.patientNameMasked}
                        </strong>
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-extrabold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0F172A]">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200">
                          <span className="text-xs text-[#64748B]">التاريخ:</span>
                          <span dir="ltr" className="tabular-nums">
                            {item.preferredDate}
                          </span>
                        </span>
                        {item.preferredTime && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#CCFBF1]/70 border border-[#0D9488]/25 text-[#0F766E]">
                            <span className="text-xs">الساعة:</span>
                            <span dir="ltr" className="tabular-nums">
                              {item.preferredTime}
                            </span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#475569] leading-relaxed">
                        {meta.note}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </motion.section>

        {/* Contact & Appointment Guidance Buttons */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-3 max-w-3xl mx-auto w-full">
          <button
            type="button"
            onClick={openRequestModal}
            className="inline-flex items-center justify-center gap-2 bg-[#0F172A] hover:bg-[#1E293B] text-white font-heading text-sm font-bold px-6 py-3 rounded-2xl transition cursor-pointer whitespace-nowrap"
          >
            <span>طلب موعد جديد</span>
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-white font-heading text-sm font-bold px-6 py-3 rounded-2xl transition whitespace-nowrap"
          >
            <span>تواصل عبر واتساب</span>
          </a>
          <a
            href={landlineHref}
            className="inline-flex items-center justify-center gap-2 bg-[#334155] hover:bg-[#1E293B] text-white font-heading text-sm font-bold px-6 py-3 rounded-2xl transition whitespace-nowrap"
          >
            <svg
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
            </svg>
            <span>اتصال بالعيادة:</span>
            <span dir="ltr" className="tabular-nums shrink-0">
              {landlineDisplay}
            </span>
          </a>
        </div>

        <div className="text-center pt-2">
          <Link
            href="/"
            className="text-sm font-bold text-[#0D9488] hover:underline"
          >
            ← العودة إلى الصفحة الرئيسية
          </Link>
        </div>
      </main>

      <footer className="no-print bg-[#0F172A] text-white py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <span>{clinicSettings.clinicName}</span>
            <span dir="ltr" className="text-[#5EEAD4] font-bold tabular-nums">
              {clinicSettings.phone}
            </span>
            {clinicSettings.landline &&
              clinicSettings.landline !== clinicSettings.phone && (
                <span dir="ltr" className="text-slate-300 font-bold tabular-nums">
                  {clinicSettings.landline}
                </span>
              )}
          </div>
          <Link href="/" className="text-slate-300 hover:text-[#5EEAD4]">
            الصفحة الرئيسية
          </Link>
        </div>
      </footer>
    </div>
  );
}
