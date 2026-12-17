"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { PatientNavbar } from "@/components/PatientNavbar";
import { LUXURY_EASE } from "@/components/MotionPrimitives";
import { useClinic } from "@/lib/clinic-store";
import { getTodayISO } from "@/lib/seed-data";
import { Appointment, Prescription } from "@/lib/types";

function MyAppointmentsContent() {
  const searchParams = useSearchParams();
  const {
    appointments,
    patients,
    prescriptions,
    clinicSettings,
    queueMetrics,
    getAvailableSlots,
    rescheduleAppointment,
    cancelAppointment,
    updateAppointmentReminders,
  } = useClinic();

  const [phoneInput, setPhoneInput] = useState("0551234567");
  const [queriedPhone, setQueriedPhone] = useState("0551234567");
  const [feedbackMsg, setFeedbackMsg] = useState<string>("");

  const rescheduleDialogRef = useRef<HTMLDialogElement | null>(null);
  const [editingApt, setEditingApt] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState<string>(getTodayISO());
  const [newTime, setNewTime] = useState<string>("");

  const rxDialogRef = useRef<HTMLDialogElement | null>(null);
  const [activeRx, setActiveRx] = useState<Prescription | null>(null);

  useEffect(() => {
    const qPhone = searchParams.get("phone");
    if (qPhone) {
      setPhoneInput(qPhone);
      setQueriedPhone(qPhone);
    }
  }, [searchParams]);

  const normalizedQuery = queriedPhone.replace(/\s+/g, "");

  const patientAppointments = useMemo(
    () =>
      appointments.filter(
        (a) => a.patientPhone.replace(/\s+/g, "") === normalizedQuery
      ),
    [appointments, normalizedQuery]
  );

  const activePatientRecord = useMemo(
    () =>
      patients.find((p) => p.phone.replace(/\s+/g, "") === normalizedQuery) ??
      null,
    [patients, normalizedQuery]
  );

  const patientPrescriptions = useMemo(
    () =>
      prescriptions.filter(
        (rx) =>
          rx.patientPhone.replace(/\s+/g, "") === normalizedQuery ||
          (activePatientRecord && rx.patientId === activePatientRecord.id)
      ),
    [activePatientRecord, normalizedQuery, prescriptions]
  );

  const activeTodayAppointment = useMemo(
    () =>
      patientAppointments.find(
        (a) => a.status !== "ملغى" && a.status !== "تم الفحص"
      ) ?? null,
    [patientAppointments]
  );

  const patientsAhead = useMemo(() => {
    if (!activeTodayAppointment) return 0;
    const currentNum = queueMetrics.currentExamQueueNumber ?? 13;
    return Math.max(0, activeTodayAppointment.queueNumber - currentNum - 1);
  }, [activeTodayAppointment, queueMetrics.currentExamQueueNumber]);

  const availableRescheduleSlots = useMemo(
    () => getAvailableSlots(newDate, editingApt?.id),
    [editingApt?.id, getAvailableSlots, newDate]
  );

  useEffect(() => {
    if (!availableRescheduleSlots.includes(newTime)) {
      setNewTime(availableRescheduleSlots[0] ?? "");
    }
  }, [availableRescheduleSlots, newTime]);

  const openRescheduleModal = (apt: Appointment) => {
    setEditingApt(apt);
    setNewDate(apt.date);
    setNewTime(apt.time);
    rescheduleDialogRef.current?.showModal();
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApt || !newTime) return;
    await rescheduleAppointment(editingApt.id, newDate, newTime);
    rescheduleDialogRef.current?.close();
    setFeedbackMsg(
      `تم تعديل الموعد (${editingApt.serialNumber}) إلى ${newDate} الساعة ${newTime} بنجاح.`
    );
  };

  const handleCancelAppointment = async (apt: Appointment) => {
    await cancelAppointment(apt.id);
    setFeedbackMsg(
      `تم إلغاء الموعد (${apt.serialNumber}) وإتاحة الساعة (${apt.time}) للمرضى الآخرين.`
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PatientNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: LUXURY_EASE }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold mb-2">
              <span
                className="w-2 h-2 rounded-full bg-[#0D9488] animate-ping"
                aria-hidden="true"
              />
              متابعة حية من غرفة الفحص
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A]">
              تتبع الطابور المباشر وملفي الصحي (مواعيدي)
            </h1>
          </div>
          <Link
            href="/#booking"
            className="inline-flex items-center justify-center bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm px-5 py-3 rounded-2xl transition-colors min-h-[46px] shrink-0 shadow-sm"
          >
            + حجز موعد جديد
          </Link>
        </motion.div>

        {/* 1. Live Queue Tracker Bento Grid */}
        <section
          aria-label="حالة الطابور المباشر"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: LUXURY_EASE }}
            className="lg:col-span-5 bg-gradient-to-br from-[#0F172A] to-[#1E293B] text-white rounded-3xl p-6 sm:p-8 flex flex-col justify-between elevated-shadow"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/10 text-[#5EEAD4]">
                غرفة الفحص الرئيسية
              </span>
              <span className="text-xs text-slate-300 tabular-nums">
                إجمالي المسجلين اليوم: {queueMetrics.todayTotalRegistered}
              </span>
            </div>

            <div className="my-6 text-center">
              <span className="text-sm text-slate-300 block mb-1">
                الرقم الحالي داخل غرفة الفحص
              </span>
              <strong className="font-heading text-5xl sm:text-6xl font-extrabold text-[#5EEAD4] tabular-nums block">
                {queueMetrics.currentExamQueueNumber
                  ? `#${queueMetrics.currentExamQueueNumber}`
                  : "متاح"}
              </strong>
              <span className="text-sm text-white/90 block mt-2">
                {clinicSettings.doctorName}
              </span>
            </div>

            <div className="pt-4 border-t border-white/15 flex items-center justify-between text-xs text-slate-300 tabular-nums">
              <span>في قاعة الانتظار: {queueMetrics.waitingCount} مرضى</span>
              <span>
                متوسط الانتظار العام: {queueMetrics.estimatedWaitMinutes} دقيقة
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: LUXURY_EASE }}
            className="lg:col-span-7 glass-card-strong rounded-3xl p-6 sm:p-8 flex flex-col justify-between"
          >
            {activeTodayAppointment ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200/80">
                  <div>
                    <span className="text-xs text-[#475569] block">
                      تذكرتك النشطة للمريض:{" "}
                      <strong className="text-[#0F172A]">
                        {activeTodayAppointment.patientName}
                      </strong>
                    </span>
                    <div className="flex items-center gap-3 mt-1">
                      <strong className="font-heading text-3xl font-extrabold text-[#0F172A] tabular-nums">
                        #{activeTodayAppointment.queueNumber}
                      </strong>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          activeTodayAppointment.status === "داخل الفحص"
                            ? "bg-[#0D9488] text-white"
                            : "bg-slate-100 text-[#0F172A]"
                        }`}
                      >
                        {activeTodayAppointment.status}
                      </span>
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className="text-xs font-bold px-3 py-1.5 rounded-xl bg-slate-100 text-[#0F172A] tabular-nums"
                  >
                    {activeTodayAppointment.serialNumber}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
                  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4">
                    <span className="text-xs text-[#475569] block">
                      المرضى المتبقون قبلك
                    </span>
                    <strong className="font-heading text-xl font-bold text-[#0F172A] tabular-nums mt-1 block">
                      {activeTodayAppointment.status === "داخل الفحص"
                        ? "أنت داخل غرفة الفحص الآن"
                        : `${patientsAhead} مرضى`}
                    </strong>
                  </div>

                  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4">
                    <span className="text-xs text-[#475569] block">
                      وقت الانتظار التقديري لدورك
                    </span>
                    <strong className="font-heading text-xl font-bold text-[#0D9488] tabular-nums mt-1 block">
                      {activeTodayAppointment.status === "داخل الفحص"
                        ? "حان دورك الآن"
                        : `حوالي ${Math.max(5, patientsAhead * 12)} دقيقة`}
                    </strong>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold mb-2">
                    <span className="text-[#0F172A]">مؤشر اقتراب دورك</span>
                    <span className="text-[#0D9488] tabular-nums">
                      {activeTodayAppointment.status === "داخل الفحص"
                        ? "100%"
                        : `${Math.max(15, 100 - patientsAhead * 20)}%`}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0D9488] rounded-full transition-all duration-500"
                      style={{
                        width:
                          activeTodayAppointment.status === "داخل الفحص"
                            ? "100%"
                            : `${Math.max(15, 100 - patientsAhead * 20)}%`,
                      }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="my-auto text-center py-8 space-y-3">
                <p className="font-heading text-lg font-bold text-[#0F172A]">
                  لا توجد تذكرة انتظار نشطة حالياً لهذا الرقم ({queriedPhone})
                </p>
                <p className="text-sm text-[#475569]">
                  أدخل رقم الهاتف الذي حجزت به أدناه لعرض دورك ووصفاتك الطبية،
                  أو احجز موعداً جديداً.
                </p>
              </div>
            )}
          </motion.div>
        </section>

        {/* 2. Phone Lookup & Appointment Management */}
        <section
          aria-labelledby="lookup-heading"
          className="glass-card-strong rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2
                id="lookup-heading"
                className="font-heading text-xl sm:text-2xl font-bold text-[#0F172A]"
              >
                إدارة المواعيد والتذكير التلقائي
              </h2>
              <p className="text-sm text-[#475569] mt-0.5">
                ابحث برقم جوالك لعرض مواعيدك القادمة أو تعديلها أو إلغائها
                بضغطة زر (جرّب: 0551234567 أو 0509876543)
              </p>
            </div>

            <search className="w-full md:w-auto">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setQueriedPhone(phoneInput.trim());
                  setFeedbackMsg("");
                }}
                className="flex items-center gap-2"
              >
                <label htmlFor="patient-phone-lookup" className="sr-only">
                  رقم هاتف المريض
                </label>
                <input
                  id="patient-phone-lookup"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  dir="ltr"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="0551234567"
                  className="flex-1 md:w-64 min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white text-[#0F172A] text-right tabular-nums"
                />
                <button
                  type="submit"
                  className="min-h-[48px] px-6 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  استعلام
                </button>
              </form>
            </search>
          </div>

          {feedbackMsg && (
            <div
              role="status"
              aria-live="polite"
              className="p-4 rounded-2xl bg-[#CCFBF1] border border-[#0D9488] text-[#0F766E] text-sm font-bold"
            >
              {feedbackMsg}
            </div>
          )}

          {patientAppointments.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-center space-y-2">
              <p className="font-bold text-[#0F172A]">
                لم يتم العثور على مواعيد مسجلة لرقم الجوال ({queriedPhone}).
              </p>
              <Link
                href="/#booking"
                className="inline-block text-sm font-bold text-[#0D9488] hover:underline"
              >
                انتقل لنموذج الحجز الذكي لحجز موعد جديد ←
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {patientAppointments.map((apt) => {
                const isCancelled = apt.status === "ملغى";
                return (
                  <div
                    key={apt.id}
                    className={`rounded-2xl border p-5 sm:p-6 flex flex-col lg:flex-row justify-between gap-6 ${
                      isCancelled
                        ? "bg-slate-100 border-slate-200 opacity-70"
                        : "bg-[#F8FAFC] border-slate-200/90"
                    }`}
                  >
                    <div className="space-y-3 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="px-3 py-1 rounded-full bg-[#0F172A] text-white text-xs font-bold tabular-nums">
                          الدور #{apt.queueNumber}
                        </span>
                        <span className="px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold">
                          {apt.visitType}
                        </span>
                        <span
                          dir="ltr"
                          className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#0F172A] tabular-nums"
                        >
                          {apt.serialNumber}
                        </span>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            isCancelled
                              ? "bg-[#FEF2F2] text-[#DC2626]"
                              : apt.status === "داخل الفحص"
                              ? "bg-[#0D9488] text-white"
                              : "bg-white border border-slate-200 text-[#0F172A]"
                          }`}
                        >
                          الحالة: {apt.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm pt-1">
                        <div>
                          <span className="text-xs text-[#475569] block">
                            المريض
                          </span>
                          <strong className="text-[#0F172A]">
                            {apt.patientName}
                          </strong>
                        </div>
                        <div>
                          <span className="text-xs text-[#475569] block">
                            التاريخ والساعة
                          </span>
                          <strong className="text-[#0D9488] tabular-nums">
                            {apt.date} • {apt.time}
                          </strong>
                        </div>
                        <div>
                          <span className="text-xs text-[#475569] block">
                            موضع الإصابة / الشكوى
                          </span>
                          <strong className="text-[#0F172A]">
                            {apt.injurySite}
                          </strong>
                        </div>
                      </div>

                      {!isCancelled && apt.status !== "تم الفحص" && (
                        <div className="flex flex-wrap items-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => openRescheduleModal(apt)}
                            className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0F172A] text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer"
                          >
                            تعديل موعد الحجز
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelAppointment(apt)}
                            className="px-4 py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer"
                          >
                            إلغاء الموعد
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="lg:w-80 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                        التذكير التلقائي (واتساب / رسالة نصية)
                      </h3>

                      <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                        <input
                          id={`rem24-${apt.id}`}
                          type="checkbox"
                          disabled={isCancelled}
                          checked={apt.reminder24h}
                          onChange={(e) => {
                            updateAppointmentReminders(
                              apt.id,
                              e.target.checked,
                              apt.reminder2h
                            );
                            setFeedbackMsg(
                              e.target.checked
                                ? "تم تفعيل التذكير التلقائي قبل الموعد بـ 24 ساعة."
                                : "تم إيقاف التذكير قبل 24 ساعة."
                            );
                          }}
                          className="w-5 h-5 accent-[#0D9488] cursor-pointer"
                        />
                        <label
                          htmlFor={`rem24-${apt.id}`}
                          className="text-xs sm:text-sm text-[#0F172A] flex-1 ms-2.5 cursor-pointer"
                        >
                          تذكير قبل الموعد بـ 24 ساعة
                        </label>
                      </div>

                      <div className="flex items-center justify-between py-1.5">
                        <input
                          id={`rem2-${apt.id}`}
                          type="checkbox"
                          disabled={isCancelled}
                          checked={apt.reminder2h}
                          onChange={(e) => {
                            updateAppointmentReminders(
                              apt.id,
                              apt.reminder24h,
                              e.target.checked
                            );
                            setFeedbackMsg(
                              e.target.checked
                                ? "تم تفعيل التذكير التلقائي قبل الموعد بساعتين."
                                : "تم إيقاف التذكير قبل ساعتين."
                            );
                          }}
                          className="w-5 h-5 accent-[#0D9488] cursor-pointer"
                        />
                        <label
                          htmlFor={`rem2-${apt.id}`}
                          className="text-xs sm:text-sm text-[#0F172A] flex-1 ms-2.5 cursor-pointer"
                        >
                          تذكير قبل الموعد بساعتين
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Prescriptions & Rehab Instructions */}
        <section
          aria-labelledby="health-record-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-6 glass-card-strong rounded-3xl p-6 space-y-4">
            <h2
              id="health-record-heading"
              className="font-heading text-xl font-bold text-[#0F172A]"
            >
              وصفاتي الطبية السابقة (Ordonnances)
            </h2>

            {patientPrescriptions.length === 0 ? (
              <p className="text-sm text-[#475569] bg-[#F8FAFC] p-4 rounded-2xl">
                لا توجد وصفات طبية مسجلة لهذا الرقم بعد. ستظهر هنا فور إصدارها
                من قبل طبيب العظام.
              </p>
            ) : (
              <div className="space-y-3">
                {patientPrescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <strong className="font-heading text-base font-bold text-[#0F172A] block">
                          {rx.diagnosis}
                        </strong>
                        <span className="text-xs text-[#475569] tabular-nums">
                          {rx.doctorName} • التاريخ: {rx.issuedAt}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRx(rx);
                          rxDialogRef.current?.showModal();
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        عرض وطباعة الوصفة
                      </button>
                    </div>
                    <ul className="text-xs text-[#334155] space-y-1 pt-1 border-t border-slate-200">
                      {rx.items.map((item) => (
                        <li key={item.id}>
                          • <strong>{item.medicationName}</strong> —{" "}
                          {item.dosage} ({item.duration})
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 glass-card-strong rounded-3xl p-6 space-y-4">
            <h2 className="font-heading text-xl font-bold text-[#0F172A]">
              تعليمات العلاج الطبيعي وتأهيل المفاصل
            </h2>

            {activePatientRecord ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#CCFBF1]/60 border border-[#0D9488]/30">
                  <span className="text-xs font-bold text-[#0F766E] block">
                    خطة التأهيل المخصصة لمنطقة:{" "}
                    {activePatientRecord.injurySite}
                  </span>
                  <p className="text-sm text-[#0F172A] mt-1">
                    {activePatientRecord.clinicalNotes}
                  </p>
                </div>

                <ul className="space-y-2.5">
                  {activePatientRecord.rehabInstructions.map((inst, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A]"
                    >
                      <span className="w-6 h-6 rounded-full bg-[#0D9488] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{inst}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#475569]">
                <strong className="text-[#0F172A] block mb-1">
                  إرشادات عامة للعناية بالجبس والمفاصل:
                </strong>
                <ul className="list-disc list-inside space-y-1">
                  <li>الحفاظ على جفاف الجبس تماماً ورفع الطرف المصاب لتقليل التورم.</li>
                  <li>تحريك الأصابع الحرة بانتظام لتنشيط التروية الدموية.</li>
                  <li>مراجعة الطوارئ فوراً في حال الشعور بتنميل أو ازرقاق بالأطراف.</li>
                </ul>
              </div>
            )}
          </div>
        </section>
      </main>

      <dialog
        ref={rescheduleDialogRef}
        aria-labelledby="reschedule-dialog-title"
        className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-[#0F172A] elevated-shadow"
      >
        <h1
          id="reschedule-dialog-title"
          className="font-heading text-xl font-bold text-[#0F172A] mb-2"
        >
          تعديل موعد الحجز ({editingApt?.serialNumber})
        </h1>
        <p className="text-sm text-[#475569] mb-5">
          اختر التاريخ والساعة المتاحة الجديدة (الساعات المحجوزة مخفية تلقائياً).
        </p>

        <form onSubmit={handleConfirmReschedule} className="space-y-4">
          <div>
            <label
              htmlFor="reschedule-date"
              className="block text-sm font-bold mb-1.5"
            >
              التاريخ الجديد
            </label>
            <input
              id="reschedule-date"
              type="date"
              required
              min={getTodayISO()}
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200"
            />
          </div>

          <div>
            <label
              htmlFor="reschedule-time"
              className="block text-sm font-bold mb-1.5"
            >
              الساعات المتاحة
            </label>
            <select
              id="reschedule-time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white"
            >
              {availableRescheduleSlots.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => rescheduleDialogRef.current?.close()}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold min-h-[44px] cursor-pointer"
            >
              تراجع
            </button>
            <button
              type="submit"
              disabled={!newTime}
              className="px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold min-h-[44px] cursor-pointer"
            >
              حفظ الموعد الجديد
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={rxDialogRef}
        aria-labelledby="rx-dialog-title"
        className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 text-[#0F172A] elevated-shadow"
      >
        {activeRx && (
          <div className="print-surface space-y-5">
            <div className="flex items-start justify-between border-b-2 border-[#0F172A] pb-4">
              <div>
                <h1
                  id="rx-dialog-title"
                  className="font-heading text-xl font-bold text-[#0F172A]"
                >
                  {activeRx.doctorName}
                </h1>
                <p className="text-xs text-[#475569]">
                  {clinicSettings.subspecialty}
                </p>
              </div>
              <div className="text-left text-xs">
                <strong className="text-[#0D9488] block">
                  وصفة طبية / Ordonnance
                </strong>
                <span className="tabular-nums">{activeRx.issuedAt}</span>
              </div>
            </div>

            <div className="bg-[#F8FAFC] rounded-2xl p-3.5 text-sm flex flex-wrap justify-between gap-2">
              <span>
                المريض: <strong>{activeRx.patientName}</strong>
              </span>
              <span>التشخيص: {activeRx.diagnosis}</span>
            </div>

            <ul className="space-y-3">
              {activeRx.items.map((it, i) => (
                <li
                  key={it.id}
                  className="p-3 rounded-2xl border border-slate-200"
                >
                  <strong className="block text-sm text-[#0F172A]">
                    {i + 1}. {it.medicationName}
                  </strong>
                  <span className="text-xs text-[#475569]">
                    الجرعة: {it.dosage} — المدة: {it.duration}
                  </span>
                </li>
              ))}
            </ul>

            {activeRx.notes && (
              <p className="text-xs text-[#475569] border-t border-slate-200 pt-3">
                تعليمات إضافية: {activeRx.notes}
              </p>
            )}

            <div className="no-print flex items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => rxDialogRef.current?.close()}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-bold cursor-pointer"
              >
                طباعة / حفظ PDF
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

export default function MyAppointmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-[#0F172A] font-bold">
          جارٍ تحميل الطابور المباشر وملف المريض...
        </div>
      }
    >
      <MyAppointmentsContent />
    </Suspense>
  );
}
