"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { PatientNavbar } from "@/components/PatientNavbar";
import { LUXURY_EASE } from "@/components/MotionPrimitives";
import { useClinic } from "@/lib/clinic-store";
import {
  formatEstimatedWaitAR,
  formatLastUpdatedTimeDZ,
  getClinicStatusMeta,
} from "@/lib/seed-data";

export default function LiveQueueTrackerPage() {
  const { queueMetrics, clinicSettings, openRequestModal } = useClinic();

  const statusMeta = getClinicStatusMeta(queueMetrics.clinicStatus);
  const lastUpdatedLabel = formatLastUpdatedTimeDZ(queueMetrics.lastUpdatedAt);
  const estimatedWaitText = formatEstimatedWaitAR(
    queueMetrics.estimatedWaitMinutes,
    queueMetrics.waitingCount
  );

  const whatsappClean = clinicSettings.whatsappNumber.replace(/[^\d]/g, "");
  const whatsappHref = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    `السلام عليكم، أود الاستفسار عن حالة دوري في ${clinicSettings.clinicName}`
  )}`;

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
            تتبّع دورك في قاعة الانتظار
          </h1>
          <p className="text-base text-[#475569] max-w-xl mx-auto leading-relaxed">
            تابع عدد المنتظرين والوقت التقديري في قاعة الانتظار مباشرة قبل
            حضورك للعيادة.
          </p>
        </motion.div>

        {/* Public Live Queue Telemetry Cards */}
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

        {/* Contact & Appointment Guidance Card (replaces search box) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: LUXURY_EASE }}
          className="glass-card-strong rounded-3xl p-6 sm:p-8 max-w-2xl mx-auto w-full text-center space-y-5"
        >
          <p className="text-base sm:text-lg font-bold text-[#0F172A] leading-relaxed">
            للاستفسار عن حالة دورك أو حجز موعد جديد، يمكنك طلب موعد أو التواصل
            مباشرة مع العيادة.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={openRequestModal}
              className="inline-flex items-center justify-center gap-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-base font-bold px-7 py-3.5 rounded-2xl transition-colors shadow-md shadow-[#0D9488]/25 cursor-pointer"
            >
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
              </svg>
              <span>طلب موعد</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white font-heading text-base font-bold px-7 py-3.5 rounded-2xl transition-colors shadow-md shadow-[#16A34A]/25"
            >
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                aria-hidden="true"
              >
                <path
                  d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>تواصل عبر واتساب</span>
            </a>
          </div>
        </motion.div>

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between text-xs text-slate-300">
          <span>{clinicSettings.clinicName}</span>
          <Link href="/dashboard" className="text-slate-400 hover:text-[#5EEAD4]">
            دخول الإدارة
          </Link>
        </div>
      </footer>
    </div>
  );
}
