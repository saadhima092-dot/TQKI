"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { PatientNavbar } from "@/components/PatientNavbar";
import { SmartBookingSection } from "@/components/SmartBookingSection";
import { SpecialtySvg } from "@/components/OrthoIcons";
import { Ortho3DStage } from "@/components/Ortho3DStage";
import {
  FadeSlideCard,
  LUXURY_EASE,
  StaggerContainer,
} from "@/components/MotionPrimitives";
import { useClinic } from "@/lib/clinic-store";
import { SPECIALTIES } from "@/lib/seed-data";
import { AnatomicalSite, VisitType } from "@/lib/types";

export default function PatientPortalHomePage() {
  const { queueMetrics, clinicSettings } = useClinic();
  const [activeSpecialtyId, setActiveSpecialtyId] = useState<string>(
    SPECIALTIES[0].id
  );
  const [preselectedVisitType, setPreselectedVisitType] =
    useState<VisitType | undefined>(undefined);
  const [preselectedSite, setPreselectedSite] =
    useState<AnatomicalSite | undefined>(undefined);

  const activeSpecialty =
    SPECIALTIES.find((s) => s.id === activeSpecialtyId) ?? SPECIALTIES[0];

  return (
    <div className="min-h-screen flex flex-col">
      <PatientNavbar />

      <main className="flex-1">
        {/* 1. Luxury Hero Section with Interactive Three.js 3D Orthopedic Model */}
        <section id="hero" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Right side (RTL Start): Editorial Typography + CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: LUXURY_EASE }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full glass-card text-[#0F766E] text-xs sm:text-sm font-bold">
                <span
                  className="w-2.5 h-2.5 rounded-full bg-[#0D9488] animate-pulse"
                  aria-hidden="true"
                />
                <span>العيادة تستقبل المراجعين الآن • تشخيص رقمي متقدّم</span>
              </div>

              <div className="space-y-3">
                <h1 className="font-heading text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-[#0F172A] leading-[1.18]">
                  {clinicSettings.doctorName}
                </h1>
                <p className="font-heading text-lg sm:text-2xl font-semibold text-[#0D9488]">
                  {clinicSettings.subspecialty}
                </p>
              </div>

              <p className="text-base sm:text-lg text-[#475569] max-w-xl leading-relaxed">
                رعاية تخصصية فائقة الدقة لعلاج الكسور الحادة، آلام العمود الفقري
                والانزلاق الغضروفي، خشونة الركبة والمفاصل، وإصابات الملاعب، مع
                متابعة لحظية لدور الفحص تجنّبك مشقّة الانتظار.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <motion.a
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  href="#booking"
                  className="inline-flex items-center justify-center gap-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-base font-bold px-7 py-4 rounded-2xl transition-colors min-h-[52px] shadow-[0_12px_24px_-8px_rgba(13,148,136,0.45)]"
                >
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span>احجز موعدك الآن</span>
                </motion.a>

                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    href="/my-appointments"
                    className="inline-flex items-center justify-center gap-2 glass-card hover:bg-white text-[#0F172A] font-heading text-base font-bold px-6 py-4 rounded-2xl transition-colors min-h-[52px]"
                  >
                    <span>تتبع دورك وملفك الصحي</span>
                  </Link>
                </motion.div>
              </div>

              {/* Compact Trust & Telemetry Strip */}
              <div className="grid grid-cols-3 gap-3 pt-2 max-w-xl">
                <div className="glass-card rounded-2xl p-3.5">
                  <span className="text-[11px] text-[#475569] block">
                    غرفة الفحص الآن
                  </span>
                  <strong className="font-heading text-xl font-extrabold text-[#0D9488] tabular-nums">
                    {queueMetrics.currentExamQueueNumber
                      ? `#${queueMetrics.currentExamQueueNumber}`
                      : "متاح"}
                  </strong>
                </div>
                <div className="glass-card rounded-2xl p-3.5">
                  <span className="text-[11px] text-[#475569] block">
                    المسجلون اليوم
                  </span>
                  <strong className="font-heading text-xl font-extrabold text-[#0F172A] tabular-nums">
                    {queueMetrics.todayTotalRegistered}
                  </strong>
                </div>
                <div className="glass-card rounded-2xl p-3.5">
                  <span className="text-[11px] text-[#475569] block">
                    الانتظار التقديري
                  </span>
                  <strong className="font-heading text-xl font-extrabold text-[#0F172A] tabular-nums">
                    {queueMetrics.estimatedWaitMinutes} د
                  </strong>
                </div>
              </div>
            </motion.div>

            {/* Left side (RTL End): Dora AI Style Interactive 3D Orthopedic Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.1, ease: LUXURY_EASE }}
              className="lg:col-span-6"
            >
              <Ortho3DStage />
            </motion.div>
          </div>
        </section>

        {/* 2. Luxury Bento Grid: Live Queue Tracker + Orthopedic Specialties */}
        <section
          id="specialties"
          aria-labelledby="specialties-heading"
          className="py-12 lg:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: LUXURY_EASE }}
              className="flex flex-col md:flex-row md:items-end justify-between gap-4"
            >
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold mb-2">
                  التخصصات الدقيقة ومتابعة القاعة
                </span>
                <h2
                  id="specialties-heading"
                  className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A]"
                >
                  بوابة العظام بتنظيم Bento ذكي
                </h2>
              </div>
              <p className="text-sm sm:text-base text-[#475569] max-w-md">
                انقر على أي تخصص لاستعراض البروتوكول العلاجي وبدء الحجز المخصص
                له مع متابعة فورية لحالة قاعة الانتظار.
              </p>
            </motion.div>

            {/* Bento Grid Row 1: Live Queue Bento Card + 5 Specialty Tiles */}
            <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Live Queue Bento Tile (5 cols) */}
              <FadeSlideCard
                id="live-queue"
                className="lg:col-span-5 glass-card-strong rounded-3xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
                  <div>
                    <h3 className="font-heading text-lg sm:text-xl font-bold text-[#0F172A]">
                      عداد الزبائن المباشر
                    </h3>
                    <p className="text-xs text-[#475569]">
                      متزامن لحظياً مع غرفة الفحص
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold shrink-0">
                    <span
                      className="w-2 h-2 rounded-full bg-[#0D9488] animate-ping"
                      aria-hidden="true"
                    />
                    مباشر الآن
                  </span>
                </div>

                {/* Primary Focal Point: Current Number in Exam Room */}
                <div className="bg-gradient-to-l from-[#0F172A] to-[#1E293B] text-white rounded-2xl p-5 flex items-center justify-between gap-4 shadow-md">
                  <div>
                    <span className="text-xs text-slate-300 block">
                      الرقم الحالي داخل غرفة الفحص
                    </span>
                    <strong className="font-heading text-4xl font-extrabold text-[#5EEAD4] tabular-nums block mt-1">
                      {queueMetrics.currentExamQueueNumber
                        ? `#${queueMetrics.currentExamQueueNumber}`
                        : "متاح فوراً"}
                    </strong>
                  </div>
                  <div className="text-left">
                    <span className="inline-block px-3 py-1 rounded-xl bg-white/10 text-xs text-white">
                      غرفة الفحص (1)
                    </span>
                    <span className="block text-xs text-slate-300 mt-1.5 tabular-nums">
                      في الانتظار: {queueMetrics.waitingCount}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4">
                    <span className="text-xs text-[#475569] block">
                      إجمالي المسجلين اليوم
                    </span>
                    <strong className="font-heading text-2xl font-extrabold text-[#0F172A] tabular-nums block mt-1">
                      {queueMetrics.todayTotalRegistered}{" "}
                      <span className="text-sm font-normal text-[#475569]">
                        مريضاً
                      </span>
                    </strong>
                  </div>

                  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4">
                    <span className="text-xs text-[#475569] block">
                      وقت الانتظار التقديري
                    </span>
                    <strong className="font-heading text-2xl font-extrabold text-[#0D9488] tabular-nums block mt-1">
                      {queueMetrics.estimatedWaitMinutes}{" "}
                      <span className="text-sm font-normal text-[#475569]">
                        دقيقة
                      </span>
                    </strong>
                  </div>
                </div>

                <Link
                  href="/my-appointments"
                  className="w-full inline-flex items-center justify-between px-4 py-3 rounded-2xl bg-[#F8FAFC] hover:bg-white border border-slate-200 text-sm font-bold text-[#0F172A] transition-colors"
                >
                  <span>هل لديك حجز اليوم؟ استعلم برقم جوالك</span>
                  <span aria-hidden="true">←</span>
                </Link>
              </FadeSlideCard>

              {/* Specialties Bento Matrix (7 cols) */}
              <FadeSlideCard className="lg:col-span-7 flex flex-col justify-between gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {SPECIALTIES.map((spec) => {
                    const isSelected = spec.id === activeSpecialtyId;
                    return (
                      <motion.button
                        key={spec.id}
                        type="button"
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setActiveSpecialtyId(spec.id)}
                        aria-pressed={isSelected}
                        className={`text-right rounded-3xl p-5 border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? "bg-[#0F172A] text-white border-[#0F172A] shadow-lg"
                            : "glass-card text-[#0F172A] hover:border-[#0D9488]"
                        }`}
                      >
                        <span
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                            isSelected
                              ? "bg-[#0D9488] text-white"
                              : "bg-slate-100 text-[#0F172A]"
                          }`}
                        >
                          <SpecialtySvg icon={spec.icon} className="w-5 h-5" />
                        </span>
                        <div>
                          <h3 className="font-heading text-base font-bold mb-1">
                            {spec.title}
                          </h3>
                          <p
                            className={`text-xs leading-relaxed ${
                              isSelected ? "text-slate-300" : "text-[#475569]"
                            }`}
                          >
                            {spec.summary}
                          </p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Selected Specialty Protocol Bento Strip */}
                <div className="glass-card-strong rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E]">
                      البروتوكول السريري المعتمد
                    </span>
                    <h3 className="font-heading text-lg font-bold text-[#0F172A]">
                      {activeSpecialty.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                      {activeSpecialty.details}
                    </p>
                  </div>
                  <a
                    href="#booking"
                    onClick={() => {
                      setPreselectedVisitType(activeSpecialty.visitType);
                      setPreselectedSite(activeSpecialty.injurySite);
                    }}
                    className="inline-flex items-center justify-center gap-2 bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-sm font-bold px-5 py-3.5 rounded-2xl transition-colors shrink-0 min-h-[46px]"
                  >
                    <span>حجز لهذا التخصص</span>
                    <span aria-hidden="true">←</span>
                  </a>
                </div>
              </FadeSlideCard>
            </StaggerContainer>
          </div>
        </section>

        {/* 3. Smart Orthopedic Booking */}
        <SmartBookingSection
          preselectedVisitType={preselectedVisitType}
          preselectedSite={preselectedSite}
        />

        {/* 4. Working Hours, Location Map & Emergency Bento Section */}
        <section
          id="location-emergency"
          aria-labelledby="clinic-info-heading"
          className="py-12 lg:py-18"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <h2
              id="clinic-info-heading"
              className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] mb-8"
            >
              أوقات العمل، موقع العيادة، وطوارئ الكسور
            </h2>

            <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <FadeSlideCard className="lg:col-span-5 flex flex-col gap-6">
                <div className="glass-card-strong rounded-3xl p-6 space-y-4">
                  <h3 className="font-heading text-xl font-bold text-[#0F172A]">
                    أوقات الدوام الرسمي
                  </h3>
                  <dl className="divide-y divide-slate-200/80 text-sm sm:text-base">
                    <div className="py-3 flex items-center justify-between gap-2">
                      <dt className="text-[#475569]">أيام الدوام</dt>
                      <dd className="font-bold text-[#0F172A] tabular-nums">
                        {clinicSettings.workingHoursWeekdays}
                      </dd>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-2">
                      <dt className="text-[#475569]">العطلة والطوارئ</dt>
                      <dd className="font-bold text-[#DC2626]">
                        {clinicSettings.workingHoursFriday}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-3xl p-6 space-y-3">
                  <span className="inline-block px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-bold">
                    خط طوارئ الكسور والخلع 24/7
                  </span>
                  <h3 className="font-heading text-xl font-bold text-[#7F1D1D]">
                    حالات الكسور الحادة وإصابات الحوادث
                  </h3>
                  <p className="text-sm text-[#991B1B] leading-relaxed">
                    في حال الاشتباه بكسر أو خلع مفصلي حاد، ثبّت الطرف المصاب
                    دون تحريكه وتواصل فوراً مع خط المناوبة لتجهيز غرفة الأشعة
                    والتجبير قبل وصولك.
                  </p>
                  <a
                    href={`tel:${clinicSettings.emergencyPhone}`}
                    dir="ltr"
                    className="inline-flex items-center justify-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-heading text-xl font-extrabold px-5 py-3 rounded-2xl tabular-nums transition-colors"
                  >
                    {clinicSettings.emergencyPhone}
                  </a>
                </div>
              </FadeSlideCard>

              <FadeSlideCard className="lg:col-span-7 glass-card-strong rounded-3xl overflow-hidden flex flex-col">
                <div className="p-5 sm:p-6 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading text-xl font-bold text-[#0F172A]">
                      عنوان العيادة والخريطة التفاعلية
                    </h3>
                    <p className="text-sm text-[#475569] mt-0.5">
                      {clinicSettings.address}
                    </p>
                  </div>
                  <a
                    href="https://www.openstreetmap.org/?mlat=24.7136&mlon=46.6753#map=15/24.7136/46.6753"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-bold text-[#0D9488] hover:underline shrink-0"
                  >
                    فتح الاتجاهات في الخريطة ↗
                  </a>
                </div>
                <div className="flex-1 min-h-[290px] bg-slate-100">
                  <iframe
                    title="خريطة موقع عيادة د. طارق المنصور لطب العظام"
                    src="https://www.openstreetmap.org/export/embed.html?bbox=46.662%2C24.705%2C46.688%2C24.722&layer=mapnik&marker=24.7136%2C46.6753"
                    className="w-full h-full min-h-[290px] border-0"
                    loading="lazy"
                  />
                </div>
              </FadeSlideCard>
            </StaggerContainer>
          </div>
        </section>
      </main>

      <footer className="no-print bg-[#0F172A] text-white border-t border-white/10 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-300">
          <div>
            <strong className="text-white font-heading font-bold">
              {clinicSettings.clinicName}
            </strong>{" "}
            — {clinicSettings.licenseNumber}
          </div>
          <div className="flex items-center gap-5">
            <Link href="/my-appointments" className="hover:text-[#5EEAD4]">
              مواعيدي
            </Link>
            <Link href="/dashboard" className="hover:text-[#5EEAD4]">
              بوابة الطبيب والسكرتير
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
