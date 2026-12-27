"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { LUXURY_EASE } from "./MotionPrimitives";

const PREFERRED_TIME_SLOTS: Array<{ value: string; label: string }> = [
  { value: "08:00", label: "08:00 صباحاً" },
  { value: "08:30", label: "08:30 صباحاً" },
  { value: "09:00", label: "09:00 صباحاً" },
  { value: "09:30", label: "09:30 صباحاً" },
  { value: "10:00", label: "10:00 صباحاً" },
  { value: "10:30", label: "10:30 صباحاً" },
  { value: "11:00", label: "11:00 صباحاً" },
  { value: "11:30", label: "11:30 صباحاً" },
  { value: "12:00", label: "12:00 ظهراً" },
  { value: "12:30", label: "12:30 ظهراً" },
  { value: "13:00", label: "13:00 مساءً" },
  { value: "13:30", label: "13:30 مساءً" },
  { value: "14:00", label: "14:00 مساءً" },
  { value: "14:30", label: "14:30 مساءً" },
  { value: "15:00", label: "15:00 مساءً" },
  { value: "15:30", label: "15:30 مساءً" },
  { value: "16:00", label: "16:00 مساءً" },
  { value: "16:30", label: "16:30 مساءً" },
  { value: "17:00", label: "17:00 مساءً" },
  { value: "17:30", label: "17:30 مساءً" },
  { value: "18:00", label: "18:00 مساءً" },
  { value: "18:30", label: "18:30 مساءً" },
  { value: "19:00", label: "19:00 مساءً" },
  { value: "19:30", label: "19:30 مساءً" },
  { value: "20:00", label: "20:00 مساءً" },
  { value: "20:30", label: "20:30 مساءً" },
];

export function AppointmentRequestModal() {
  const {
    isRequestModalOpen,
    closeRequestModal,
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
  const [submittedInfo, setSubmittedInfo] = useState<{
    patientName: string;
    phone: string;
    preferredDate: string;
    preferredTime: string;
  } | null>(null);

  const minDate =
    serverDate && /^\d{4}-\d{2}-\d{2}$/.test(serverDate)
      ? serverDate
      : undefined;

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
      setSubmittedInfo(null);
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
    if (!preferredTime) {
      setErrorMsg("يرجى اختيار الوقت المفضل للموعد.");
      return;
    }

    setSubmitting(true);
    const res = await submitAppointmentRequest({
      patientName: patientName.trim(),
      phone: phone.trim(),
      preferredDate,
      preferredTime,
      notes: notes.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "تعذر إرسال طلب الموعد، يرجى المحاولة مجدداً.");
      return;
    }

    setSubmittedInfo({
      patientName: patientName.trim(),
      phone: phone.trim(),
      preferredDate,
      preferredTime,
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
                  {clinicSettings.doctorName} — ستتصل بك السكرتيرة لتأكيد التوقيت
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
                      شكراً لك <strong>{submittedInfo.patientName}</strong>. تم
                      استلام طلبك ليوم{" "}
                      <strong dir="ltr" className="tabular-nums text-[#0F172A]">
                        {submittedInfo.preferredDate}
                      </strong>{" "}
                      الساعة{" "}
                      <strong dir="ltr" className="tabular-nums text-[#0F172A]">
                        {submittedInfo.preferredTime}
                      </strong>
                      ، وستتصل بك السكرتيرة على الرقم{" "}
                      <strong dir="ltr" className="tabular-nums text-[#0F172A]">
                        {submittedInfo.phone}
                      </strong>{" "}
                      قريباً لتأكيد الموعد.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs text-[#475569]">
                    ملاحظة: طلب الموعد لا يُدرج في الطابور اليومي المباشر إلا بعد
                    موافقة السكرتيرة وتأكيد حضورك للعيادة.
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-full rounded-2xl bg-[#0F172A] hover:bg-[#0D9488] text-white font-heading font-bold py-3 text-sm transition cursor-pointer"
                  >
                    حسناً، إغلاق
                  </button>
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
                        onChange={(e) => setPreferredDate(e.target.value)}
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
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-[#0F172A] tabular-nums focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer"
                      >
                        <option value="">اختر الوقت المناسب</option>
                        {PREFERRED_TIME_SLOTS.map((slot) => (
                          <option key={slot.value} value={slot.value}>
                            {slot.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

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
                    اتصال السكرتيرة وتأكيد موعدك.
                  </p>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white font-heading font-bold py-3.5 text-sm shadow-lg shadow-[#0D9488]/25 transition cursor-pointer"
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
