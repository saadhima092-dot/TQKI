"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import {
  getTodayISO,
  getVisitPriceFromSettings,
  SSR_STATIC_DATE,
  VISIT_TYPES,
} from "@/lib/seed-data";
import { uploadRadiographFile } from "@/lib/storage-upload";
import {
  AnatomicalSite,
  Appointment,
  UploadedRadiograph,
  VisitType,
} from "@/lib/types";
import { TicketPreviewCard } from "./TicketPreviewCard";
import { LUXURY_EASE } from "./MotionPrimitives";

const ANATOMICAL_SITES: AnatomicalSite[] = [
  "مفصل الركبة والأربطة",
  "العمود الفقري القطني",
  "الساعد والرسغ",
  "الكتف والترقوة",
  "الكاحل والقدم",
  "مفصل الورك والحوض",
  "الفقرات العنقية",
];

const ARABIC_DAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

const ARABIC_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

function buildUpcomingDays(count = 7, startIso = SSR_STATIC_DATE) {
  const [y0, m0, d0] = startIso.split("-").map(Number);
  const base = new Date(Date.UTC(y0, (m0 || 1) - 1, d0 || 1, 12, 0, 0));
  return Array.from({ length: count }, (_, idx) => {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + idx);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dayNum = String(d.getUTCDate()).padStart(2, "0");
    const iso = `${y}-${m}-${dayNum}`;
    const dow = d.getUTCDay();
    const monthIdx = d.getUTCMonth();
    const dateNumber = d.getUTCDate();
    const isFriday = dow === 5;
    const dayName = idx === 0 ? "اليوم" : ARABIC_DAYS[dow];
    const fullLabel = `${ARABIC_DAYS[dow]} ${dateNumber} ${ARABIC_MONTHS[monthIdx]}`;
    return {
      iso,
      dayName,
      dayNumber: dateNumber,
      monthName: ARABIC_MONTHS[monthIdx],
      fullLabel,
      isFriday,
    };
  });
}

interface SmartBookingProps {
  preselectedVisitType?: VisitType;
  preselectedSite?: AnatomicalSite;
}

export function SmartBookingSection({
  preselectedVisitType,
  preselectedSite,
}: SmartBookingProps) {
  const {
    hydrated,
    appointments,
    clinicSettings,
    getAvailableSlots,
    bookAppointment,
  } = useClinic();
  const baseIso = hydrated ? getTodayISO() : SSR_STATIC_DATE;
  const upcomingDays = useMemo(
    () => buildUpcomingDays(7, baseIso),
    [baseIso]
  );

  const firstOpenDay = useMemo(
    () => upcomingDays.find((d) => !d.isFriday)?.iso ?? baseIso,
    [baseIso, upcomingDays]
  );

  const [visitType, setVisitType] = useState<VisitType>("كشف جديد");
  const [injurySite, setInjurySite] = useState<AnatomicalSite>(
    "مفصل الركبة والأربطة"
  );
  const [selectedDate, setSelectedDate] = useState<string>(firstOpenDay);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [patientName, setPatientName] = useState<string>("");
  const [patientPhone, setPatientPhone] = useState<string>("");
  const [complaint, setComplaint] = useState<string>("");
  const [attachments, setAttachments] = useState<UploadedRadiograph[]>([]);
  const [formError, setFormError] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [confirmedTicket, setConfirmedTicket] = useState<Appointment | null>(
    null
  );

  useEffect(() => {
    if (
      hydrated &&
      !upcomingDays.some((d) => d.iso === selectedDate && !d.isFriday)
    ) {
      setSelectedDate(firstOpenDay);
    }
  }, [firstOpenDay, hydrated, selectedDate, upcomingDays]);

  useEffect(() => {
    if (preselectedVisitType) setVisitType(preselectedVisitType);
  }, [preselectedVisitType]);

  useEffect(() => {
    if (preselectedSite) setInjurySite(preselectedSite);
  }, [preselectedSite]);

  const availableSlots = useMemo(
    () => getAvailableSlots(selectedDate),
    [getAvailableSlots, selectedDate]
  );

  useEffect(() => {
    if (!availableSlots.includes(selectedTime)) {
      setSelectedTime(availableSlots[0] ?? "");
    }
  }, [availableSlots, selectedTime]);

  const selectedVisitFee = useMemo(
    () => getVisitPriceFromSettings(visitType, clinicSettings),
    [clinicSettings, visitType]
  );

  const selectedDayObj = useMemo(
    () =>
      upcomingDays.find((d) => d.iso === selectedDate) ?? upcomingDays[0],
    [selectedDate, upcomingDays]
  );

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    for (const file of files) {
      if (file.size > 15 * 1024 * 1024) {
        setFormError("حجم الملف يتجاوز الحد المسموح (15 ميغابايت).");
        continue;
      }
      const uploaded = await uploadRadiographFile(file, "مرفق الحجز");
      setAttachments((prev) => [...prev, uploaded]);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    if (patientName.trim().length < 3) {
      setFormError("يرجى كتابة الاسم الثلاثي للمريض لإصدار التذكرة الطبية.");
      return;
    }
    if (patientPhone.replace(/\D/g, "").length < 8) {
      setFormError("يرجى إدخال رقم هاتف صحيح مكون من 8 أرقام على الأقل.");
      return;
    }
    if (!selectedTime) {
      setFormError(
        "جميع ساعات هذا اليوم محجوزة؛ يرجى اختيار تاريخ آخر من التقويم."
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await bookAppointment({
        patientName,
        patientPhone,
        visitType,
        date: selectedDate,
        time: selectedTime,
        complaint,
        injurySite,
        attachments,
      });
      setConfirmedTicket(created);
    } finally {
      setSubmitting(false);
    }
  };

  const previewQueueNumber = confirmedTicket
    ? confirmedTicket.queueNumber
    : 13 + appointments.length + 1;
  const previewSerialNumber = confirmedTicket
    ? confirmedTicket.serialNumber
    : `ORTHO-2026-0${813 + appointments.length + 1}`;

  return (
    <section
      id="booking"
      aria-labelledby="smart-booking-heading"
      className="py-16 lg:py-22"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: LUXURY_EASE }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10"
        >
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold mb-2">
              نظام الحجز الذكي لطب العظام
            </span>
            <h2
              id="smart-booking-heading"
              className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0F172A]"
            >
              احجز موعدك وأرفق صور الأشعة مسبقاً
            </h2>
          </div>
          <p className="text-sm sm:text-base text-[#475569] max-w-md">
            يُخفي النظام الساعات المحجوزة تلقائياً لمنع التضارب، ويُصدر تذكرة
            رقمية فورية برقم الدور.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Booking Form Glass Bento Card (7 cols) */}
          <motion.form
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.55, ease: LUXURY_EASE }}
            onSubmit={handleSubmit}
            aria-labelledby="smart-booking-heading"
            className="lg:col-span-7 glass-card-strong rounded-3xl p-5 sm:p-8 space-y-7"
          >
            {confirmedTicket && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                role="status"
                aria-live="polite"
                className="bg-[#CCFBF1] border border-[#0D9488] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <strong className="font-heading text-base font-bold text-[#0F766E] block">
                    تم تأكيد حجزك بنجاح برقم الدور #{confirmedTicket.queueNumber}
                  </strong>
                  <p className="text-xs sm:text-sm text-[#0F766E] mt-0.5">
                    اختفت الساعة ({confirmedTicket.time}) من المواعيد المتاحة
                    لمنع التضارب، ويمكنك متابعة دورك مباشرة.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/my-appointments?phone=${encodeURIComponent(
                      confirmedTicket.patientPhone
                    )}`}
                    className="px-3.5 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold hover:bg-[#1E293B]"
                  >
                    إدارة موعدي
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedTicket(null);
                      setComplaint("");
                      setAttachments([]);
                    }}
                    className="px-3 py-2 rounded-xl bg-white text-[#0F172A] border border-[#0D9488] text-xs font-bold cursor-pointer"
                  >
                    حجز آخر
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 1: Visit Type */}
            <fieldset className="space-y-3">
              <legend className="font-heading text-lg font-bold text-[#0F172A] mb-2">
                1. اختر نوع الزيارة الطبية
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VISIT_TYPES.map((v) => {
                  const active = visitType === v.type;
                  const dynamicFee = getVisitPriceFromSettings(
                    v.type,
                    clinicSettings
                  );
                  return (
                    <label
                      key={v.type}
                      className={`relative flex flex-col justify-between p-4 rounded-2xl border cursor-pointer transition-all min-h-[80px] ${
                        active
                          ? "bg-[#0F172A] text-white border-[#0F172A] shadow-md"
                          : "bg-white/80 text-[#0F172A] border-slate-200 hover:border-[#0D9488]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="visitType"
                        value={v.type}
                        checked={active}
                        onChange={() => {
                          setVisitType(v.type);
                          setConfirmedTicket(null);
                        }}
                        className="sr-only"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-sm sm:text-base font-bold">
                          {v.type}
                        </span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                            active
                              ? "bg-[#0D9488] text-white"
                              : "bg-slate-100 text-[#0F172A]"
                          }`}
                        >
                          {dynamicFee} {clinicSettings.currency}
                        </span>
                      </div>
                      <span
                        className={`text-xs mt-1.5 ${
                          active ? "text-slate-300" : "text-[#475569]"
                        }`}
                      >
                        {v.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Step 2: Date Picker */}
            <fieldset className="space-y-3">
              <legend className="font-heading text-lg font-bold text-[#0F172A] mb-2">
                2. اختر التاريخ المتاح
              </legend>
              <div className="grid grid-cols-3 sm:grid-cols-7 gap-2.5">
                {upcomingDays.map((day) => {
                  const active = selectedDate === day.iso;
                  return (
                    <motion.button
                      key={day.iso}
                      type="button"
                      whileTap={day.isFriday ? undefined : { scale: 0.96 }}
                      disabled={day.isFriday}
                      onClick={() => {
                        setSelectedDate(day.iso);
                        setConfirmedTicket(null);
                      }}
                      className={`rounded-2xl p-3 flex flex-col items-center justify-center gap-0.5 border transition-all min-h-[74px] ${
                        day.isFriday
                          ? "bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed"
                          : active
                          ? "bg-[#0D9488] text-white border-[#0D9488] shadow-md cursor-pointer"
                          : "bg-white/85 text-[#0F172A] border-slate-200 hover:border-[#0D9488] cursor-pointer"
                      }`}
                    >
                      <span
                        className={`text-xs font-bold ${
                          active ? "text-white" : "text-[#475569]"
                        }`}
                      >
                        {day.dayName}
                      </span>
                      <strong className="font-heading text-lg font-extrabold tabular-nums">
                        {day.dayNumber}
                      </strong>
                      <span
                        className={`text-[11px] ${
                          active ? "text-white/90" : "text-[#475569]"
                        }`}
                      >
                        {day.isFriday ? "مغلق" : day.monthName}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </fieldset>

            {/* Step 3: Available Hours Only */}
            <fieldset className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <legend className="font-heading text-lg font-bold text-[#0F172A]">
                  3. الساعات المتاحة فقط ({availableSlots.length} موعد متاح)
                </legend>
                <span className="text-xs font-bold text-[#0F766E] bg-[#CCFBF1] px-3 py-1 rounded-full">
                  إخفاء المحجوز تلقائياً
                </span>
              </div>

              {availableSlots.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-sm font-bold">
                  اكتملت جميع مواعيد هذا اليوم. يرجى اختيار يوم آخر من التقويم
                  أعلاه.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {availableSlots.map((slot) => {
                    const active = selectedTime === slot;
                    return (
                      <motion.button
                        key={slot}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setSelectedTime(slot);
                          setConfirmedTicket(null);
                        }}
                        className={`py-3 px-3 rounded-2xl border text-sm font-bold tabular-nums transition-all min-h-[48px] cursor-pointer ${
                          active
                            ? "bg-[#0D9488] text-white border-[#0D9488] shadow-sm"
                            : "bg-white/90 text-[#0F172A] border-slate-200 hover:border-[#0D9488]"
                        }`}
                      >
                        {slot}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </fieldset>

            {/* Step 4: Patient Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="booking-patient-name"
                  className="block text-sm font-bold text-[#0F172A] mb-1.5"
                >
                  الاسم الكامل للمريض <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="booking-patient-name"
                  name="patientName"
                  type="text"
                  required
                  autoComplete="name"
                  value={patientName}
                  onChange={(e) => {
                    setPatientName(e.target.value);
                    setFormError("");
                  }}
                  placeholder="مثال: محمد عبد الله القحطاني"
                  className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white text-[#0F172A] text-base focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label
                  htmlFor="booking-patient-phone"
                  className="block text-sm font-bold text-[#0F172A] mb-1.5"
                >
                  رقم الجوال (للتذكير عبر واتساب){" "}
                  <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="booking-patient-phone"
                  name="patientPhone"
                  type="tel"
                  required
                  inputMode="numeric"
                  autoComplete="tel"
                  dir="ltr"
                  value={patientPhone}
                  onChange={(e) => {
                    setPatientPhone(e.target.value);
                    setFormError("");
                  }}
                  placeholder="0551234567"
                  className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white text-[#0F172A] text-base text-right tabular-nums focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label
                  htmlFor="booking-injury-site"
                  className="block text-sm font-bold text-[#0F172A] mb-1.5"
                >
                  موضع الألم أو الإصابة
                </label>
                <select
                  id="booking-injury-site"
                  name="injurySite"
                  value={injurySite}
                  onChange={(e) =>
                    setInjurySite(e.target.value as AnatomicalSite)
                  }
                  className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white text-[#0F172A] text-base focus:border-[#0D9488]"
                >
                  {ANATOMICAL_SITES.map((site) => (
                    <option key={site} value={site}>
                      {site}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="booking-complaint"
                  className="block text-sm font-bold text-[#0F172A] mb-1.5"
                >
                  وصف مختصر للشكوى (اختياري)
                </label>
                <input
                  id="booking-complaint"
                  name="complaint"
                  type="text"
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder="مثال: ألم بالركبة عند صعود الدرج"
                  className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white text-[#0F172A] text-base focus:border-[#0D9488]"
                />
              </div>
            </div>

            {/* Step 5: X-Ray / MRI / PDF Upload */}
            <div>
              <label
                htmlFor="xray-file-input"
                className="block font-heading text-base font-bold text-[#0F172A] mb-2"
              >
                4. رفع صور الأشعة (X-Ray / MRI) أو التحاليل قبل الموعد (اختياري)
              </label>
              <label
                htmlFor="xray-file-input"
                className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#0D9488] bg-white/80 rounded-2xl p-6 cursor-pointer transition-colors text-center"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center">
                  <svg
                    className="w-6 h-6"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path
                      d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="font-bold text-sm text-[#0F172A]">
                  انقر لاختيار صور الأشعة أو اسحب الملفات وأفلتها هنا
                </span>
                <span className="text-xs text-[#475569]">
                  يدعم صور الأشعة (JPG, PNG, WebP) وتقارير التحاليل (PDF) حتى
                  15MB ليطّلع عليها الطبيب مسبقاً
                </span>
                <input
                  id="xray-file-input"
                  name="radiographs"
                  type="file"
                  accept="image/*,.pdf"
                  multiple
                  onChange={handleFilesChange}
                  className="sr-only"
                />
              </label>

              {attachments.length > 0 && (
                <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {attachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-[#0F172A] truncate">
                        📎 {att.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((x) => x.id !== att.id)
                          )
                        }
                        className="text-[#DC2626] font-bold hover:underline shrink-0 cursor-pointer"
                      >
                        حذف
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-sm font-bold"
              >
                {formError}
              </div>
            )}

            <motion.button
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.985 }}
              type="submit"
              disabled={submitting || availableSlots.length === 0}
              className="w-full bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white font-heading text-base sm:text-lg font-bold py-4 px-6 rounded-2xl transition-colors min-h-[54px] shadow-md cursor-pointer"
            >
              {submitting
                ? "جارٍ إصدار تذكرة الحجز..."
                : "تأكيد الحجز وإصدار التذكرة الإلكترونية"}
            </motion.button>
          </motion.form>

          {/* Electronic Ticket Preview Column (5 cols) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <TicketPreviewCard
              serialNumber={previewSerialNumber}
              queueNumber={previewQueueNumber}
              patientName={
                confirmedTicket ? confirmedTicket.patientName : patientName
              }
              patientPhone={
                confirmedTicket ? confirmedTicket.patientPhone : patientPhone
              }
              visitType={
                confirmedTicket ? confirmedTicket.visitType : visitType
              }
              dateLabel={
                confirmedTicket
                  ? upcomingDays.find((d) => d.iso === confirmedTicket.date)
                      ?.fullLabel ?? confirmedTicket.date
                  : selectedDayObj.fullLabel
              }
              time={confirmedTicket ? confirmedTicket.time : selectedTime}
              fee={confirmedTicket ? confirmedTicket.fee : selectedVisitFee}
              isConfirmed={Boolean(confirmedTicket)}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
