"use client";

import React, { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { PatientNavbar } from "@/components/PatientNavbar";
import { SpecialtySvg } from "@/components/OrthoIcons";
import {
  FadeSlideCard,
  LUXURY_EASE,
  StaggerContainer,
} from "@/components/MotionPrimitives";
import { useClinic } from "@/lib/clinic-store";
import {
  formatEstimatedWaitAR,
  formatLastUpdatedTimeDZ,
  getClinicStatusMeta,
  SPECIALTIES,
} from "@/lib/seed-data";

const Ortho3DStage = dynamic(
  () => import("@/components/Ortho3DStage").then((m) => m.Ortho3DStage),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full h-[460px] sm:h-[540px] md:h-[580px] rounded-[28px] glass-card border border-slate-200/80 flex flex-col items-center justify-center gap-3 text-center p-6"
        aria-busy="true"
        aria-label="جارٍ تحميل النموذج التشريحي ثلاثي الأبعاد"
      >
        <div className="w-12 h-12 rounded-full border-4 border-[#CCFBF1] border-t-[#0D9488] animate-spin" />
        <p className="font-heading text-sm font-bold text-[#0F172A]">
          جارٍ تجهيز النموذج التشريحي ثلاثي الأبعاد...
        </p>
        <span className="text-xs text-[#64748B]">
          مفصل الركبة 3D • العمود الفقري L1–L5
        </span>
      </div>
    ),
  }
);

export default function PatientPortalHomePage() {
  const { queueMetrics, clinicSettings, openRequestModal } = useClinic();
  const [activeSpecialtyId, setActiveSpecialtyId] = useState<string>(
    SPECIALTIES[0].id
  );

  const activeSpecialty =
    SPECIALTIES.find((s) => s.id === activeSpecialtyId) ?? SPECIALTIES[0];

  const statusMeta = getClinicStatusMeta(queueMetrics.clinicStatus);
  const lastUpdatedLabel = formatLastUpdatedTimeDZ(queueMetrics.lastUpdatedAt);
  const estimatedWaitText = formatEstimatedWaitAR(
    queueMetrics.estimatedWaitMinutes,
    queueMetrics.waitingCount
  );
  const telHref = `tel:${clinicSettings.phone.replace(/\s+/g, "")}`;
  const landlineHref = `tel:${clinicSettings.landline.replace(/\s+/g, "")}`;
  const whatsappClean = clinicSettings.whatsappNumber.replace(/[^\d]/g, "");
  const whatsappHref = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    `السلام عليكم، أود الاستفسار بخصوص ${clinicSettings.clinicName}`
  )}`;

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-0">
      <PatientNavbar />

      <main className="flex-1">
        {/* 1. Luxury Hero Section with Interactive Three.js 3D Orthopedic Model (KEPT INTACT) */}
        <section id="hero" className="pt-8 pb-14 sm:pt-12 sm:pb-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Right side (RTL Start): Clinic Status + Editorial Typography + Direct Contact CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: LUXURY_EASE }}
              className="lg:col-span-6 space-y-6"
            >
              {/* Dynamic Live Clinic Status Badge */}
              <div
                className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full border text-xs sm:text-sm font-bold shadow-xs ${statusMeta.badgeClass}`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${statusMeta.dotClass}`}
                  aria-hidden="true"
                />
                <span>حالة العيادة الآن: {statusMeta.label}</span>
              </div>

              <div className="space-y-2.5">
                <h1 className="font-heading text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-[#0F172A] leading-[1.18] flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span>{clinicSettings.doctorName}</span>
                  <span
                    dir="ltr"
                    className="text-xl sm:text-2xl font-bold text-[#475569] tracking-tight"
                  >
                    Dr. Fellah Amar
                  </span>
                </h1>
                <p className="font-heading text-lg sm:text-2xl font-semibold text-[#0D9488] flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span>{clinicSettings.subspecialty}</span>
                  <span
                    dir="ltr"
                    className="text-sm sm:text-base font-medium text-[#0F766E]/80"
                  >
                    (Chirurgie orthopédique)
                  </span>
                </p>
              </div>

              <p className="text-base sm:text-lg text-[#475569] max-w-xl leading-relaxed">
                تكفّل طبي وجراحي متكامل يشمل الجراحة بالمنظار، استبدال المفاصل،
                استعجالات الكسور، طب وجراحة العمود الفقري، جراحة اليد والأعصاب
                بالمجهر، علاج الروماتيزم، العلاج بالبلازما (PRP)، والإصابات
                الرياضية وعلاج القدم السكري — مع متابعة مباشرة لدور الفحص.
              </p>

              {/* Appointment Request + WhatsApp + Live Queue Tracker CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1 max-w-2xl">
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={openRequestModal}
                  className="inline-flex items-center justify-center gap-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-base font-bold px-6 py-4 rounded-2xl transition-colors min-h-[54px] shadow-[0_12px_24px_-8px_rgba(13,148,136,0.42)] cursor-pointer"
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
                </motion.button>

                <motion.a
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white font-heading text-base font-bold px-6 py-4 rounded-2xl transition-colors min-h-[54px] shadow-[0_12px_24px_-8px_rgba(22,163,74,0.38)]"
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
                </motion.a>

                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    href="/my-appointments"
                    className="inline-flex items-center justify-center gap-2 glass-card hover:bg-white text-[#0F172A] font-heading text-base font-bold px-6 py-4 rounded-2xl transition-colors min-h-[54px] whitespace-nowrap"
                  >
                    <span>تتبع حالة الموعد</span>
                  </Link>
                </motion.div>
              </div>

              {/* Live Queue Telemetry Strip (3 equal cards — No Exam Room, No Completed Count) */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-2 max-w-2xl">
                <div className="glass-card rounded-2xl p-3 sm:p-3.5 text-center sm:text-right flex flex-col justify-between">
                  <span className="text-[11px] sm:text-xs font-semibold text-[#475569] block">
                    في الانتظار
                  </span>
                  <strong className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0D9488] tabular-nums block mt-0.5">
                    {queueMetrics.waitingCount}
                  </strong>
                  <span className="text-[10px] sm:text-[11px] text-[#64748B] block mt-0.5">
                    {queueMetrics.waitingCount === 0
                      ? "لا يوجد انتظار"
                      : "مريض منتظر"}
                  </span>
                </div>

                <div className="glass-card rounded-2xl p-3 sm:p-3.5 text-center sm:text-right flex flex-col justify-between">
                  <span className="text-[11px] sm:text-xs font-semibold text-[#475569] block">
                    حالة العيادة
                  </span>
                  <strong className="font-heading text-sm sm:text-lg font-extrabold text-[#0F172A] flex items-center justify-center sm:justify-start gap-1.5 mt-1 leading-tight">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${statusMeta.dotClass}`}
                      aria-hidden="true"
                    />
                    <span>{statusMeta.label}</span>
                  </strong>
                  <span className="text-[10px] sm:text-[11px] text-[#64748B] block mt-1 tabular-nums">
                    {lastUpdatedLabel
                      ? `آخر تحديث: ${lastUpdatedLabel}`
                      : "تحديث مباشر"}
                  </span>
                </div>

                <div className="glass-card rounded-2xl p-3 sm:p-3.5 text-center sm:text-right flex flex-col justify-between">
                  <span className="text-[11px] sm:text-xs font-semibold text-[#475569] block">
                    الانتظار التقديري
                  </span>
                  <strong
                    className={`font-heading font-extrabold text-[#0F172A] tabular-nums block mt-0.5 leading-tight ${
                      queueMetrics.waitingCount === 0 ||
                      queueMetrics.estimatedWaitMinutes <= 0
                        ? "text-base sm:text-xl text-[#0D9488]"
                        : "text-xl sm:text-2xl"
                    }`}
                  >
                    {estimatedWaitText}
                  </strong>
                  <span className="text-[10px] sm:text-[11px] text-[#64748B] block mt-0.5">
                    {queueMetrics.waitingCount === 0
                      ? "متاح الآن"
                      : `لـ ${queueMetrics.waitingCount} منتظر`}
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Left side (RTL End): Interactive 3D Knee & Spine Stage — UNTOUCHED */}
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

        {/* 2. Luxury Bento Grid: Live Queue Tracker + Informational Specialties (no booking buttons) */}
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
                  خدمات العيادة ومتابعة الطابور
                </span>
                <h2
                  id="specialties-heading"
                  className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A]"
                >
                  متابعة الدور المباشر وتخصصات العيادة
                </h2>
              </div>
              <p className="text-sm sm:text-base text-[#475569] max-w-md">
                يتم التسجيل مباشرة عند الاستقبال في العيادة، مع إمكانية متابعة
                رقم الدور الحالي من هنا قبل التوجه إلى العيادة.
              </p>
            </motion.div>

            <StaggerContainer className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Live Queue Bento Tile (4 cols) */}
              <FadeSlideCard
                id="live-queue"
                className="lg:col-span-4 glass-card-strong rounded-3xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
                  <div>
                    <h3 className="font-heading text-lg sm:text-xl font-bold text-[#0F172A]">
                      عداد الدور المباشر
                    </h3>
                    <p className="text-xs text-[#475569]">
                      محدّث تلقائياً حسب طابور اليوم
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold shrink-0 ${statusMeta.badgeClass}`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`}
                      aria-hidden="true"
                    />
                    {statusMeta.shortLabel}
                  </span>
                </div>

                {/* Two Balanced Queue Tracker Cards (No Exam Room) */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4 sm:p-5 text-center">
                    <span className="text-xs font-semibold text-[#475569] block">
                      في قاعة الانتظار الآن
                    </span>
                    <strong className="font-heading text-3xl font-extrabold text-[#0F172A] tabular-nums block mt-2">
                      {queueMetrics.waitingCount}
                    </strong>
                    <span className="text-[11px] text-[#64748B] block mt-1">
                      {queueMetrics.waitingCount === 0
                        ? "لا يوجد انتظار"
                        : "مريض في الانتظار"}
                    </span>
                  </div>

                  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4 sm:p-5 text-center">
                    <span className="text-xs font-semibold text-[#475569] block">
                      الانتظار التقديري
                    </span>
                    <strong
                      className={`font-heading font-extrabold text-[#0D9488] tabular-nums block mt-2 leading-tight ${
                        queueMetrics.waitingCount === 0 ||
                        queueMetrics.estimatedWaitMinutes <= 0
                          ? "text-xl sm:text-2xl"
                          : "text-2xl sm:text-3xl"
                      }`}
                    >
                      {estimatedWaitText}
                    </strong>
                    <span className="text-[11px] text-[#64748B] block mt-1">
                      {queueMetrics.waitingCount === 0
                        ? "متاح الآن"
                        : "تقدير تقريبي"}
                    </span>
                  </div>
                </div>

                {lastUpdatedLabel && (
                  <p className="text-[11px] font-semibold text-[#64748B] text-center tabular-nums">
                    آخر تحديث للأرقام: {lastUpdatedLabel}
                  </p>
                )}

                <Link
                  href="/my-appointments"
                  className="w-full inline-flex items-center justify-between px-4 py-3.5 rounded-2xl bg-[#F8FAFC] hover:bg-white border border-slate-200 text-sm font-bold text-[#0F172A] transition-colors"
                >
                  <span>حجزت موعداً؟ تحقّق من حالة موعدك برقم الهاتف</span>
                  <span aria-hidden="true">←</span>
                </Link>
              </FadeSlideCard>

              {/* Specialties Bento Matrix (8 cols) — 8 balanced bilingual cards (4x2) */}
              <FadeSlideCard className="lg:col-span-8 flex flex-col justify-between gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        className={`text-right rounded-3xl p-5 border transition-all flex items-start gap-4 cursor-pointer h-full ${
                          isSelected
                            ? "bg-[#0F172A] text-white border-[#0F172A] shadow-lg"
                            : "glass-card text-[#0F172A] hover:border-[#0D9488]"
                        }`}
                      >
                        <span
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? "bg-[#0D9488] text-white"
                              : "bg-slate-100 text-[#0F172A]"
                          }`}
                        >
                          <SpecialtySvg icon={spec.icon} className="w-5 h-5" />
                        </span>
                        <div className="space-y-1.5 min-w-0">
                          <h3 className="font-heading text-sm sm:text-base font-bold leading-snug">
                            {spec.title}
                          </h3>
                          <p
                            dir="ltr"
                            className={`text-[11px] sm:text-xs font-medium leading-relaxed text-right ${
                              isSelected ? "text-[#99F6E4]" : "text-[#0F766E]"
                            }`}
                          >
                            {spec.titleFr}
                          </p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Selected Specialty Description Strip (no booking button) */}
                <div className="glass-card-strong rounded-3xl p-5 sm:p-6 space-y-1.5">
                  <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E]">
                    نبذة عن التخصص
                  </span>
                  <h3 className="font-heading text-lg font-bold text-[#0F172A]">
                    {activeSpecialty.title}
                  </h3>
                  <p
                    dir="ltr"
                    className="text-xs font-semibold text-[#0F766E] text-right"
                  >
                    {activeSpecialty.titleFr}
                  </p>
                  <p className="text-sm text-[#475569] leading-relaxed pt-1">
                    {activeSpecialty.details}
                  </p>
                </div>
              </FadeSlideCard>
            </StaggerContainer>

            {/* What to Bring Strip */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: LUXURY_EASE }}
              className="glass-card-strong rounded-3xl p-5 sm:p-6 border border-slate-200/80"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <h3 className="font-heading text-lg sm:text-xl font-extrabold text-[#0F172A]">
                  ماذا تحضر معك يوم الفحص؟
                </h3>
                <span className="text-xs font-semibold text-[#475569]">
                  لضمان تشخيص دقيق وأسرع أثناء المعاينة
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="flex items-start gap-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-4">
                  <span className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <path d="M9 12h6M12 9v6" strokeLinecap="round" />
                    </svg>
                  </span>
                  <div>
                    <strong className="font-heading text-sm font-bold text-[#0F172A] block">
                      صور الأشعة والتحاليل السابقة
                    </strong>
                    <span className="text-xs text-[#64748B]">
                      أشعة سينية (X-Ray)، رنين (IRM)، أو تحاليل حديثة
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-4">
                  <span className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
                      <path d="m8.5 8.5 7 7" />
                    </svg>
                  </span>
                  <div>
                    <strong className="font-heading text-sm font-bold text-[#0F172A] block">
                      قائمة الأدوية الحالية
                    </strong>
                    <span className="text-xs text-[#64748B]">
                      أسماء الأدوية أو العلاجات المزمنة التي تتناولها حالياً
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-4">
                  <span className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" strokeLinecap="round" />
                    </svg>
                  </span>
                  <div>
                    <strong className="font-heading text-sm font-bold text-[#0F172A] block">
                      أي تقارير طبية أو وصفات سابقة
                    </strong>
                    <span className="text-xs text-[#64748B]">
                      تقارير العمليات الجراحية أو المتابعة السابقة إن وُجدت
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 3. Large, Senior-Friendly Contact, Hours, Specialties & Google Maps Card */}
        <section
          id="contact"
          aria-labelledby="contact-heading"
          className="py-12 lg:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="glass-card-strong rounded-[32px] p-6 sm:p-10 space-y-8 border border-slate-200/90">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
                <div>
                  <span className="inline-block px-3.5 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs sm:text-sm font-bold mb-2">
                    معلومات العيادة والتواصل المباشر
                  </span>
                  <h2
                    id="contact-heading"
                    className="font-heading text-2xl sm:text-4xl font-extrabold text-[#0F172A]"
                  >
                    أوقات العمل والتواصل والموقع
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-bold w-fit ${statusMeta.badgeClass}`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${statusMeta.dotClass}`}
                  />
                  {statusMeta.label}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Large Font Info Column (5 cols) */}
                <div className="lg:col-span-5 space-y-6">
                  {/* Direct Contact Buttons (Large, easy to tap for seniors) */}
                  <div className="space-y-3">
                    <h3 className="font-heading text-xl font-bold text-[#0F172A]">
                      أرقام الهاتف والتواصل السريع
                    </h3>
                    <a
                      href={telHref}
                      className="w-full flex items-center justify-between gap-3 bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-lg sm:text-xl font-extrabold px-6 py-4 rounded-2xl transition-colors shadow-md"
                    >
                      <span>اتصل الآن</span>
                      <span dir="ltr" className="tabular-nums whitespace-nowrap shrink-0">
                        {clinicSettings.phone}
                      </span>
                    </a>

                    {clinicSettings.landline &&
                      clinicSettings.landline !== clinicSettings.phone && (
                        <a
                          href={landlineHref}
                          className="w-full flex items-center justify-between gap-3 bg-[#0F172A] hover:bg-[#1E293B] text-white font-heading text-lg font-bold px-6 py-4 rounded-2xl transition-colors"
                        >
                          <span>الهاتف الثابت</span>
                          <span dir="ltr" className="tabular-nums whitespace-nowrap shrink-0">
                            {clinicSettings.landline}
                          </span>
                        </a>
                      )}

                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-between gap-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white font-heading text-base sm:text-lg font-extrabold px-5 sm:px-6 py-4 rounded-2xl transition-colors shadow-sm"
                    >
                      <span className="whitespace-nowrap">راسلنا عبر واتساب</span>
                      <span dir="ltr" className="tabular-nums text-sm sm:text-base whitespace-nowrap shrink-0">
                        {clinicSettings.phone}
                      </span>
                    </a>
                  </div>

                  {/* Working Hours (Large Clear Typography) */}
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-5 space-y-3">
                    <h3 className="font-heading text-xl font-bold text-[#0F172A]">
                      أوقات العمل الرسمية
                    </h3>
                    <p className="text-base sm:text-lg font-bold text-[#0F172A] leading-relaxed">
                      {clinicSettings.workingHoursWeekdays}
                    </p>
                    <p className="text-base font-bold text-[#DC2626] leading-relaxed">
                      {clinicSettings.workingHoursFriday}
                    </p>
                  </div>

                  {/* Clinic Address Card + Google Maps CTA (replaces duplicate specialties list) */}
                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <span className="w-11 h-11 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
                        <svg
                          className="w-5 h-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          aria-hidden="true"
                        >
                          <path
                            d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                      </span>
                      <div>
                        <h3 className="font-heading text-xl font-bold text-[#0F172A]">
                          عنوان العيادة
                        </h3>
                        <p className="text-base font-bold text-[#334155] leading-relaxed mt-1">
                          {clinicSettings.address}
                        </p>
                      </div>
                    </div>
                    <a
                      href={clinicSettings.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 bg-[#0F172A] hover:bg-[#0D9488] text-white font-heading text-sm sm:text-base font-bold px-5 py-3.5 rounded-2xl transition-colors shadow-sm"
                    >
                      <span>فتح الاتجاهات في Google Maps ↗</span>
                    </a>
                  </div>
                </div>

                {/* Location & Google Maps Column (7 cols) */}
                <div className="lg:col-span-7 flex flex-col rounded-3xl overflow-hidden border border-slate-200 bg-white">
                  <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#0F172A]">
                        موقع العيادة على الخريطة
                      </h3>
                      <p className="text-base sm:text-lg font-medium text-[#475569] mt-1">
                        {clinicSettings.address}
                      </p>
                    </div>
                    <a
                      href={clinicSettings.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-[#0F172A] hover:bg-[#0D9488] text-white font-heading text-sm sm:text-base font-bold px-5 py-3.5 rounded-2xl transition-colors shrink-0"
                    >
                      <span>فتح في خرائط غوغل ↗</span>
                    </a>
                  </div>
                  <div className="flex-1 min-h-[360px] bg-slate-100">
                    <iframe
                      title={`خريطة موقع ${clinicSettings.clinicName}`}
                      src={clinicSettings.googleMapsEmbedUrl}
                      className="w-full h-full min-h-[360px] border-0"
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="no-print bg-[#0F172A] text-white border-t border-white/10 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6 text-xs sm:text-sm text-slate-300">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-right">
            <Link
              href="/"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="bg-white rounded-2xl p-2.5 shadow-sm inline-flex items-center justify-center shrink-0"
              aria-label="العودة إلى أعلى الصفحة"
            >
              <img
                src="/images/logo.webp"
                alt="Dr. Fellah Amar — Chirurgie orthopédique"
                width={420}
                height={195}
                loading="lazy"
                decoding="async"
                className="block h-14 w-auto max-w-[180px] object-contain"
              />
            </Link>
            <div className="space-y-1">
              <strong className="text-white font-heading text-sm sm:text-base font-bold block">
                {clinicSettings.clinicName}
              </strong>
              <a
                href={clinicSettings.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-slate-300 hover:text-[#5EEAD4] transition-colors block"
              >
                {clinicSettings.address} ↗
              </a>
              <p className="text-[11px] text-slate-400">
                {clinicSettings.workingHoursWeekdays} •{" "}
                {clinicSettings.workingHoursFriday}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 pt-0.5">
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5EEAD4] hover:underline"
                >
                  <span>المحمول:</span>
                  <span dir="ltr" className="tabular-nums">
                    {clinicSettings.phone}
                  </span>
                </a>
                {clinicSettings.landline &&
                  clinicSettings.landline !== clinicSettings.phone && (
                    <a
                      href={landlineHref}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 hover:text-[#5EEAD4] hover:underline"
                    >
                      <span>الثابت:</span>
                      <span dir="ltr" className="tabular-nums">
                        {clinicSettings.landline}
                      </span>
                    </a>
                  )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6 shrink-0">
            <Link href="/my-appointments" className="hover:text-[#5EEAD4]">
              تتبع حالة الموعد
            </Link>
            <Link
              href="/dashboard"
              className="text-slate-400 hover:text-[#5EEAD4] text-xs font-semibold transition-colors"
            >
              دخول الإدارة
            </Link>
          </div>
        </div>
      </footer>

      {/* Sticky Bottom Action Bar (Mobile Only) */}
      <nav
        aria-label="إجراءات سريعة للهاتف"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 shadow-[0_-8px_28px_-12px_rgba(15,23,42,0.18)] px-3 py-2.5"
      >
        <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
          <button
            type="button"
            onClick={openRequestModal}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-[#0F172A] text-white py-2 px-2 text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
          >
            <svg
              className="w-4 h-4 text-[#5EEAD4]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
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
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-[#16A34A] text-white py-2 px-2 text-xs font-extrabold active:scale-95 transition-transform"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path
                d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>واتساب</span>
          </a>

          <a
            href={telHref}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-[#0D9488] text-white py-2 px-2 text-xs font-extrabold active:scale-95 transition-transform"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path
                d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>اتصال</span>
          </a>
        </div>
      </nav>
    </div>
  );
}
