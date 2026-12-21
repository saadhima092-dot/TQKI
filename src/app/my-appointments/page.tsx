"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { PatientNavbar } from "@/components/PatientNavbar";
import { LUXURY_EASE } from "@/components/MotionPrimitives";
import { useClinic } from "@/lib/clinic-store";
import { getClinicStatusMeta } from "@/lib/seed-data";
import { QueueLookupItem } from "@/lib/types";

export default function LiveQueueTrackerPage() {
  const { queueMetrics, clinicSettings } = useClinic();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QueueLookupItem[] | null>(null);
  const [loading, setLoading] = useState(false);

  const statusMeta = getClinicStatusMeta(queueMetrics.clinicStatus);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/queue-status?q=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = (await res.json()) as { results: QueueLookupItem[] };
        setResults(json.results ?? []);
      }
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
            تتبّع دورك في قاعة الانتظار
          </h1>
          <p className="text-base text-[#475569] max-w-xl mx-auto">
            أدخل رقم الهاتف أو رقم الدور الذي استلمته من السكرتيرة لمعرفة ترتيبك
            ووقت الانتظار التقديري مباشرة.
          </p>
        </motion.div>

        {/* Live Telemetry Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#0F172A] text-white rounded-3xl p-6 text-center shadow-md">
            <span className="text-sm text-slate-300 block">
              الرقم داخل غرفة الفحص
            </span>
            <strong className="font-heading text-4xl font-extrabold text-[#5EEAD4] tabular-nums block mt-2">
              {queueMetrics.currentExamQueueNumber
                ? `#${queueMetrics.currentExamQueueNumber}`
                : "متاح"}
            </strong>
          </div>
          <div className="glass-card-strong rounded-3xl p-6 text-center">
            <span className="text-sm text-[#475569] block">
              في قاعة الانتظار الآن
            </span>
            <strong className="font-heading text-4xl font-extrabold text-[#0F172A] tabular-nums block mt-2">
              {queueMetrics.waitingCount}
            </strong>
          </div>
          <div className="glass-card-strong rounded-3xl p-6 text-center">
            <span className="text-sm text-[#475569] block">
              الانتظار التقديري
            </span>
            <strong className="font-heading text-4xl font-extrabold text-[#0D9488] tabular-nums block mt-2">
              {queueMetrics.estimatedWaitMinutes} د
            </strong>
          </div>
        </div>

        {/* Lookup Form */}
        <form
          onSubmit={handleSearch}
          className="glass-card-strong rounded-3xl p-6 sm:p-8 space-y-4"
        >
          <label
            htmlFor="queue-lookup"
            className="block font-heading text-lg font-bold text-[#0F172A]"
          >
            ابحث برقم الهاتف أو رقم الدور
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="queue-lookup"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="مثال: 0550 44 12 88 أو 3"
              dir="ltr"
              className="flex-1 min-h-[54px] px-5 rounded-2xl border border-slate-300 bg-white text-lg font-bold text-[#0F172A] text-left tabular-nums"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[54px] px-8 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-base font-bold transition-colors cursor-pointer shrink-0"
            >
              {loading ? "جارٍ البحث..." : "استعلم عن دوري"}
            </button>
          </div>
        </form>

        {/* Results */}
        {results !== null && (
          <div className="space-y-4">
            {results.length === 0 ? (
              <div className="glass-card rounded-3xl p-8 text-center text-[#475569] font-bold">
                لم يتم العثور على تسجيل مطابق لهذا الرقم في طابور اليوم. يرجى
                التأكد من الرقم أو الاتصال بالعيادة.
              </div>
            ) : (
              results.map((item) => (
                <div
                  key={item.queueNumber}
                  className="glass-card-strong rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-r-4 border-[#0D9488]"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#0F172A] text-white font-heading text-sm font-bold tabular-nums">
                        دور #{item.queueNumber}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold">
                        {item.status}
                      </span>
                      {item.isUrgent && (
                        <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">
                          حالة مستعجلة
                        </span>
                      )}
                      {item.isControl && (
                        <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                          مراقبة
                        </span>
                      )}
                    </div>
                    <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                      {item.patientNameMasked} — {item.visitTypeName}
                    </h2>
                  </div>

                  {item.status === "في الانتظار" ? (
                    <div className="text-right sm:text-left bg-[#F8FAFC] border border-slate-200 rounded-2xl px-5 py-3">
                      <span className="text-xs text-[#475569] block">
                        المرضى قبلك
                      </span>
                      <strong className="font-heading text-2xl font-extrabold text-[#0D9488] tabular-nums">
                        {item.patientsAhead}{" "}
                        <span className="text-sm font-bold text-[#475569]">
                          (حوالي {item.estimatedWaitMinutes} د)
                        </span>
                      </strong>
                    </div>
                  ) : item.status === "داخل الفحص" ? (
                    <div className="px-5 py-3 rounded-2xl bg-[#0D9488] text-white font-heading text-lg font-bold">
                      حان دورك الآن! تفضّل إلى غرفة الفحص
                    </div>
                  ) : (
                    <div className="px-5 py-3 rounded-2xl bg-slate-100 text-[#475569] font-bold">
                      {item.status === "تم الفحص"
                        ? "تم الفحص بنجاح — بالشفاء العاجل"
                        : item.status}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        <div className="text-center pt-2">
          <Link
            href="/"
            className="text-sm font-bold text-[#0D9488] hover:underline"
          >
            ← العودة إلى الصفحة الرئيسية ومجسم الـ 3D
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
