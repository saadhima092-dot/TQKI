"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import {
  getAvailablePreferredTimeSlots,
  getNowAlgiersDateAndMinutes,
} from "@/lib/seed-data";
import { LUXURY_EASE } from "./MotionPrimitives";

export function AppointmentRequestModal() {
  const router = useRouter();
  const {
    isRequestModalOpen,
    closeRequestModal,
    externalSubmittedRequestInfo,
    clearRequestModalConfirmation,
    submitAppointmentRequest,
    clinicSettings,
    serverDate,
  } = useClinic();

  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [localSubmittedInfo, setLocalSubmittedInfo] = useState<{
    patientName: string;
    phone: string;
    preferredDate: string;
    preferredTime: string;
  } | null>(null);

  const submittedInfo = localSubmittedInfo ?? externalSubmittedRequestInfo;

  const algiersAvailability = useMemo(() => {
    void nowTick;
    return getAvailablePreferredTimeSlots(preferredDate);
  }, [preferredDate, nowTick]);

  const minDate = useMemo(() => {
    void nowTick;
    if (typeof window !== "undefined") {
      return getNowAlgiersDateAndMinutes().dateISO;
    }
    return serverDate && /^\d{4}-\d{2}-\d{2}$/.test(serverDate)
      ? serverDate
      : undefined;
  }, [nowTick, serverDate]);

  const effectivePreferredTime = useMemo(() => {
    if (!preferredTime) return "";
    return algiersAvailability.slots.some((s) => s.value === preferredTime)
      ? preferredTime
      : "";
  }, [algiersAvailability.slots, preferredTime]);

  useEffect(() => {
    if (!isRequestModalOpen) return;
    const initTimer = window.setTimeout(() => {
      setNowTick(Date.now());
    }, 0);
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
    };
  }, [isRequestModalOpen]);

  useEffect(() => {
    if (!isRequestModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRequestModal();
    };
    window.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isRequestModalOpen, closeRequestModal]);

  const handleClose = () => {
    closeRequestModal();
    window.setTimeout(() => {
      setErrorMsg(null);
      setLocalSubmittedInfo(null);
      clearRequestModalConfirmation();
      setPatientName("");
      setPhone("");
      setPreferredDate("");
      setPreferredTime("");
      setNotes("");
    }, 220);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (patientName.trim().length < 2) {
      setErrorMsg("يرجى إدخال الاسم الكامل.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 6) {
      setErrorMsg("يرجى إدخال رقم هاتف صحيح.");
      return;
    }
    if (!preferredDate) {
      setErrorMsg("يرجى اختيار اليوم المفضل للموعد.");
      return;
    }
    const freshAvailability = getAvailablePreferredTimeSlots(preferredDate);
    if (freshAvailability.isPastDay) {
      setErrorMsg("لا يمكن اختيار يوم قد مضى، يرجى اختيار اليوم أو يوم قادم.");
      return;
    }
    if (freshAvailability.isToday && freshAvailability.dayEnded) {
      setErrorMsg("انتهت أوقات الحجز لهذا اليوم، يرجى اختيار يوم آخر.");
      return;
    }
    if (
      !effectivePreferredTime ||
      !freshAvailability.slots.some((s) => s.value === effectivePreferredTime)
    ) {
      setPreferredTime("");
      setErrorMsg(
        "الوقت المختار لم يعد متاحاً، يرجى اختيار وقت قادم من القائمة."
      );
      return;
    }

    setSubmitting(true);
    const res = await submitAppointmentRequest({
      patientName: patientName.trim(),
      phone: phone.trim(),
      preferredDate,
      preferredTime: effectivePreferredTime,
      notes: notes.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "تعذر إرسال طلب الموعد، يرجى المحاولة مجدداً.");
      return;
    }

    setLocalSubmittedInfo({
      patientName: patientName.trim(),
      phone: phone.trim(),
      preferredDate,
      preferredTime: effectivePreferredTime,
    });
  };

  return (
    <AnimatePresence>
      {isRequestModalOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rdv-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.25, ease: LUXURY_EASE }}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Header */}
            <div className="bg-[#0F172A] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="rdv-modal-title"
                  className="font-heading text-lg font-extrabold"
                >
                  طلب موعد (Demande de RDV)
                </h2>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {clinicSettings.doctorName} – متابعة وتأكيد الموعد عبر الموقع
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="إغلاق نافذة طلب الموعد"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white text-lg font-bold transition cursor-pointer shrink-0"
              >
                ×
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto">
              {submittedInfo ? (
                <div className="text-center space-y-4 py-3">
                  <div className="w-16 h-16 rounded-full bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center mx-auto">
                    <svg
                      className="w-8 h-8"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-xl font-extrabold text-[#0F172A]">
                      تم إرسال طلب الموعد بنجاح
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      شكراً لك{" "}
                      <strong>{submittedInfo.patientName}</strong>، تم استلام
                      طلبك ليوم{" "}
                      <strong dir="ltr" className="tabular-nums text-[#0F172A]">
                        {submittedInfo.preferredDate}
                      </strong>{" "}
                      على الساعة{" "}
                      <strong dir="ltr" className="tabular-nums text-[#0F172A]">
                        {submittedInfo.preferredTime}
                      </strong>{" "}
                      (توقيت تقديري). يمكنك متابعة حالة طلبك وتأكيد موعدك عبر
                      صفحة «تتبّع حالة موعدك» باستخدام رقم هاتفك{" "}
                      <strong dir="ltr" className="tabular-nums text-[#0F172A]">
                        {submittedInfo.phone}
                      </strong>
                      .
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs text-[#475569] leading-relaxed">
                    ملاحظة: التوقيت الذي اخترته تقديري وقد يتغيّر، ولا يُدرج
                    الموعد في الطابور اليومي المباشر إلا بعد تأكيد حضورك في
                    العيادة.
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        router.push("/my-appointments");
                      }}
                      className="flex-1 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading font-bold py-3 px-4 text-sm shadow-md shadow-[#0D9488]/20 transition cursor-pointer whitespace-nowrap"
                    >
                      تتبّع حالة موعدي
                    </button>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="sm:w-auto rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] border border-slate-200 font-heading font-bold py-3 px-5 text-sm transition cursor-pointer whitespace-nowrap"
                    >
                      حسناً، إغلاق
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="rdv-patient-name"
                      className="block text-xs font-bold text-[#334155] mb-1.5"
                    >
                      الاسم الكامل <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="rdv-patient-name"
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="مثال: محمد بن علي"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="rdv-phone"
                      className="block text-xs font-bold text-[#334155] mb-1.5"
                    >
                      رقم الهاتف <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="rdv-phone"
                      type="tel"
                      dir="ltr"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="05 / 06 / 07 XX XX XX XX"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] tabular-nums text-left focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="rdv-date"
                        className="block text-xs font-bold text-[#334155] mb-1.5"
                      >
                        اليوم المفضل للموعد{" "}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="rdv-date"
                        type="date"
                        required
                        min={minDate}
                        value={preferredDate}
                        onChange={(e) => {
                          const nextDate = e.target.value;
                          setPreferredDate(nextDate);
                          setNowTick(Date.now());
                          setErrorMsg(null);
                          const nextAvail =
                            getAvailablePreferredTimeSlots(nextDate);
                          if (
                            preferredTime &&
                            !nextAvail.slots.some(
                              (s) => s.value === preferredTime
                            )
                          ) {
                            setPreferredTime("");
                          }
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] tabular-nums focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="rdv-time"
                        className="block text-xs font-bold text-[#334155] mb-1.5"
                      >
                        الوقت المفضل للموعد{" "}
                        <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="rdv-time"
                        required
                        disabled={
                          algiersAvailability.isPastDay ||
                          algiersAvailability.dayEnded
                        }
                        value={effectivePreferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-[#0F172A] tabular-nums focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        <option value="">
                          {algiersAvailability.isPastDay
                            ? "يوم غير متاح"
                            : algiersAvailability.dayEnded
                              ? "لا توجد أوقات متبقية اليوم"
                              : "اختر الوقت المناسب"}
                        </option>
                        {algiersAvailability.slots.map((slot) => (
                          <option key={slot.value} value={slot.value}>
                            {slot.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {algiersAvailability.isPastDay && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700"
                    >
                      لا يمكن اختيار يوم قد مضى، يرجى اختيار اليوم أو يوم قادم.
                    </div>
                  )}

                  {algiersAvailability.isToday &&
                    algiersAvailability.dayEnded && (
                      <div
                        role="alert"
                        className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-amber-800"
                      >
                        انتهت أوقات الحجز لهذا اليوم، يرجى اختيار يوم آخر.
                      </div>
                    )}

                  <div>
                    <label
                      htmlFor="rdv-notes"
                      className="block text-xs font-bold text-[#334155] mb-1.5"
                    >
                      ملاحظة / سبب الزيارة{" "}
                      <span className="text-slate-400 font-normal">
                        (اختياري)
                      </span>
                    </label>
                    <textarea
                      id="rdv-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="مثال: ألم في الركبة اليمنى، مراقبة بعد الجبس، قراءة أشعة..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] resize-none focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
                    />
                  </div>

                  <p className="text-[11px] text-[#64748B] leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                    هذا الطلب مبدئي ولا يدخل في عداد الطابور المباشر إلا بعد
                    تأكيد موعدك وحضورك في العيادة.
                  </p>

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      algiersAvailability.isPastDay ||
                      algiersAvailability.dayEnded
                    }
                    className="w-full rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 disabled:cursor-not-allowed text-white font-heading font-bold py-3.5 text-sm shadow-lg shadow-[#0D9488]/25 transition cursor-pointer"
                  >
                    {submitting ? "جارٍ إرسال الطلب..." : "إرسال طلب الموعد"}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
