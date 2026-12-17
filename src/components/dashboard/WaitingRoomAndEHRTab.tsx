"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { getTodayISO } from "@/lib/seed-data";
import { uploadRadiographFile } from "@/lib/storage-upload";
import {
  AnatomicalSite,
  PatientEHR,
  QueueStatus,
  StaffRole,
} from "@/lib/types";
import { LUXURY_EASE } from "../MotionPrimitives";

const ANATOMICAL_SITES: AnatomicalSite[] = [
  "الكتف والترقوة",
  "الساعد والرسغ",
  "الفقرات العنقية",
  "العمود الفقري القطني",
  "مفصل الورك والحوض",
  "مفصل الركبة والأربطة",
  "الكاحل والقدم",
];

const QUEUE_STATUS_ACTIONS: { label: string; status: QueueStatus }[] = [
  { label: "انتظار", status: "في الانتظار" },
  { label: "داخل الفحص", status: "داخل الفحص" },
  { label: "تم الفحص", status: "تم الفحص" },
  { label: "غائب", status: "غائب" },
];

export function WaitingRoomAndEHRTab({ role }: { role: StaffRole }) {
  const {
    appointments,
    patients,
    clinicSettings,
    updateAppointmentStatus,
    toggleAppointmentPaid,
    bookAppointment,
    updatePatientEHR,
  } = useClinic();

  const today = getTodayISO();
  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.date === today && a.status !== "ملغى")
        .sort((a, b) => a.queueNumber - b.queueNumber),
    [appointments, today]
  );

  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    patients[0]?.id ?? ""
  );
  const [ehrToast, setEhrToast] = useState<string>("");

  const activePatient = useMemo(
    () =>
      patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null,
    [patients, selectedPatientId]
  );

  const [draftNotes, setDraftNotes] = useState<string>("");
  const [draftAllergies, setDraftAllergies] = useState<string>("");
  const [draftChronic, setDraftChronic] = useState<string>("");
  const [draftSite, setDraftSite] = useState<AnatomicalSite>("الساعد والرسغ");
  const [syncedId, setSyncedId] = useState<string>("");

  if (activePatient && activePatient.id !== syncedId) {
    setSyncedId(activePatient.id);
    setDraftNotes(activePatient.clinicalNotes);
    setDraftAllergies(activePatient.drugAllergies.join("، "));
    setDraftChronic(activePatient.chronicDiseases.join("، "));
    setDraftSite(activePatient.injurySite);
  }

  const emergencyDialogRef = useRef<HTMLDialogElement | null>(null);
  const [emName, setEmName] = useState("");
  const [emPhone, setEmPhone] = useState("");
  const [emSite, setEmSite] = useState<AnatomicalSite>("الساعد والرسغ");
  const [emComplaint, setEmComplaint] = useState(
    "اشتباه كسر حاد يتطلب تثبيتاً وأشعة فورية"
  );
  const [emPaid, setEmPaid] = useState(true);

  const handleAddEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emName.trim()) return;
    const nowTime = new Date().toLocaleTimeString("ar-SA", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const created = await bookAppointment({
      patientName: emName,
      patientPhone: emPhone || "0500000999",
      visitType: "حالة كسر طارئة",
      date: today,
      time: `طوارئ ${nowTime}`,
      complaint: emComplaint,
      injurySite: emSite,
      attachments: [],
      isEmergency: true,
      paid: emPaid,
    });
    setSelectedPatientId(created.patientId);
    setEmName("");
    setEmPhone("");
    emergencyDialogRef.current?.close();
    setEhrToast(
      `تم إدراج حالة الكسر الطارئة (${created.patientName}) في جدول اليوم برقم #${created.queueNumber}.`
    );
  };

  const handleSaveEHR = async () => {
    if (!activePatient) return;
    const updated: PatientEHR = {
      ...activePatient,
      injurySite: draftSite,
      clinicalNotes: draftNotes,
      drugAllergies: draftAllergies
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
      chronicDiseases: draftChronic
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };
    await updatePatientEHR(updated);
    setEhrToast(`تم حفظ الملف الطبي الإلكتروني للمريض (${updated.fullName}).`);
  };

  const handleRadiographReplace = async (
    stage: "before" | "after",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activePatient) return;
    const uploaded = await uploadRadiographFile(
      file,
      stage === "before" ? "قبل العلاج" : "بعد العلاج"
    );
    await updatePatientEHR({
      ...activePatient,
      ...(stage === "before"
        ? { xrayBeforeUrl: uploaded.url, xrayBeforeDate: today }
        : { xrayAfterUrl: uploaded.url, xrayAfterDate: today }),
    });
    setEhrToast("تم رفع وتحديث صورة الأشعة في السجل الطبي بنجاح.");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: LUXURY_EASE }}
      className="space-y-6"
    >
      {/* Top SaaS Command Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-card-strong rounded-3xl p-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D9488] block mb-0.5">
            مزامنة قاعة الانتظار المباشرة • {today}
          </span>
          <h2 className="font-heading text-xl font-bold text-[#0F172A]">
            إدارة جدول اليوم والملف الطبي للعظام
          </h2>
        </div>

        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={() => emergencyDialogRef.current?.showModal()}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-heading text-sm font-bold transition-colors min-h-[46px] shrink-0 shadow-sm cursor-pointer"
        >
          <span>+ إضافة كشف مستعجل / حالة كسر طارئة</span>
        </motion.button>
      </div>

      {ehrToast && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-[#CCFBF1] border border-[#0D9488] text-[#0F766E] text-sm font-bold"
        >
          {ehrToast}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* A. Linear-style Today's Queue Table (7 cols) */}
        <section
          aria-labelledby="today-queue-caption"
          className="xl:col-span-7 glass-card-strong rounded-3xl overflow-hidden"
        >
          <div className="p-5 border-b border-slate-200/80 flex items-center justify-between">
            <h3
              id="today-queue-caption"
              className="font-heading text-lg font-bold text-[#0F172A]"
            >
              قائمة مرضى اليوم ({todayAppointments.length})
            </h3>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold">
              <span
                className="w-2 h-2 rounded-full bg-[#0D9488] animate-pulse"
                aria-hidden="true"
              />
              متزامن مع شاشة الانتظار
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="today-queue-caption"
            className="ortho-table-region"
          >
            <table className="ortho-responsive-table text-right text-sm">
              <thead>
                <tr className="bg-slate-50/90 text-[#475569] text-xs font-bold border-b border-slate-200">
                  <th className="py-3.5 px-3">الدور</th>
                  <th className="py-3.5 px-3">المريض</th>
                  <th className="py-3.5 px-3">الزيارة والموعد</th>
                  <th className="py-3.5 px-3">الكشفية</th>
                  <th className="py-3.5 px-3">تغيير الحالة بنقرة واحدة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {todayAppointments.map((apt) => {
                  const isSelected = apt.patientId === activePatient?.id;
                  const isInExam = apt.status === "داخل الفحص";
                  return (
                    <tr
                      key={apt.id}
                      onClick={() => setSelectedPatientId(apt.patientId)}
                      className={`cursor-pointer transition-colors ${
                        isInExam
                          ? "bg-[#CCFBF1]/45"
                          : isSelected
                          ? "bg-slate-50"
                          : "hover:bg-slate-50/80"
                      }`}
                    >
                      <td
                        data-label="رقم الدور"
                        className="py-3.5 px-3 font-heading font-extrabold text-base text-[#0F172A] tabular-nums"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>#{apt.queueNumber}</span>
                          {apt.isEmergency && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#DC2626] text-white text-[10px]">
                              طوارئ
                            </span>
                          )}
                        </div>
                      </td>

                      <td data-label="المريض" className="py-3.5 px-3">
                        <div className="font-bold text-[#0F172A]">
                          {apt.patientName}
                        </div>
                        <div className="text-xs text-[#475569]">
                          {apt.status}
                        </div>
                      </td>

                      <td data-label="الزيارة" className="py-3.5 px-3">
                        <div className="font-medium text-[#0F172A] text-xs">
                          {apt.visitType}
                        </div>
                        <div className="text-xs text-[#475569] tabular-nums">
                          {apt.time}
                        </div>
                      </td>

                      <td data-label="الكشفية" className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleAppointmentPaid(apt.id);
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums cursor-pointer ${
                            apt.paid
                              ? "bg-[#CCFBF1] text-[#0F766E]"
                              : "bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]"
                          }`}
                        >
                          {apt.paid
                            ? `مدفوع (${apt.fee})`
                            : `تحصيل (${apt.fee})`}
                        </button>
                      </td>

                      <td data-label="الحالة" className="py-3.5 px-3">
                        <div
                          className="flex flex-wrap gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {QUEUE_STATUS_ACTIONS.map((act) => {
                            const active = apt.status === act.status;
                            return (
                              <button
                                key={act.status}
                                type="button"
                                onClick={() =>
                                  updateAppointmentStatus(apt.id, act.status)
                                }
                                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                  active
                                    ? act.status === "غائب"
                                      ? "bg-[#DC2626] text-white"
                                      : "bg-[#0D9488] text-white shadow-xs"
                                    : "bg-slate-100 hover:bg-slate-200 text-[#0F172A]"
                                }`}
                              >
                                {act.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* B. Orthopedic EHR Panel (5 cols) */}
        <section
          aria-labelledby="ehr-heading"
          className="xl:col-span-5 glass-card-strong rounded-3xl p-6 space-y-5"
        >
          {!activePatient ? (
            <p className="text-sm text-[#475569]">
              اختر مريضاً من الجدول لعرض ملفه الطبي.
            </p>
          ) : role === "secretary" ? (
            <div className="space-y-4">
              <div className="pb-4 border-b border-slate-200">
                <span className="text-xs font-bold text-[#0D9488]">
                  بطاقة استقبال المريض
                </span>
                <h3
                  id="ehr-heading"
                  className="font-heading text-xl font-bold text-[#0F172A] mt-1"
                >
                  {activePatient.fullName}
                </h3>
                <p className="text-sm text-[#475569] tabular-nums mt-1">
                  الهاتف: {activePatient.phone} • العمر: {activePatient.age} سنة
                  • الفصيلة: {activePatient.bloodType}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#475569] space-y-2">
                <strong className="text-[#0F172A] block">
                  🔒 السجل السريري وصور الأشعة مخصصة لصلاحية الطبيب
                </strong>
                <p className="text-xs leading-relaxed">
                  بصفتك سكرتير الاستقبال، يمكنك إدارة المواعيد، تسجيل حضور
                  المرضى، إضافة الحالات الطارئة، وتحصيل الكشفيات، بينما تظل
                  التفاصيل التشخيصية وصور الأشعة محمية بصلاحية طبيب العظام.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200/80">
                <div>
                  <span className="text-xs font-bold text-[#0D9488]">
                    الملف الطبي الإلكتروني لطب العظام (EHR)
                  </span>
                  <h3
                    id="ehr-heading"
                    className="font-heading text-xl font-bold text-[#0F172A] mt-0.5"
                  >
                    {activePatient.fullName}
                  </h3>
                  <div className="flex flex-wrap gap-3 text-xs text-[#475569] mt-1 tabular-nums">
                    <span>العمر: {activePatient.age} سنة</span>
                    <span>
                      فصيلة الدم:{" "}
                      <strong className="text-[#DC2626]">
                        {activePatient.bloodType}
                      </strong>
                    </span>
                    <span dir="ltr">{activePatient.phone}</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-3.5 space-y-2">
                <strong className="text-xs font-bold text-[#991B1B] block">
                  ⚠️ الحساسية الدوائية والأمراض المزمنة
                </strong>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="ehr-allergies"
                      className="block text-[11px] font-bold text-[#7F1D1D] mb-0.5"
                    >
                      الحساسية الدوائية
                    </label>
                    <input
                      id="ehr-allergies"
                      type="text"
                      value={draftAllergies}
                      onChange={(e) => setDraftAllergies(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#FECACA] text-xs font-bold text-[#DC2626]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ehr-chronic"
                      className="block text-[11px] font-bold text-[#7F1D1D] mb-0.5"
                    >
                      الأمراض المزمنة
                    </label>
                    <input
                      id="ehr-chronic"
                      type="text"
                      value={draftChronic}
                      onChange={(e) => setDraftChronic(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#FECACA] text-xs text-[#0F172A]"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">
                    موضع الإصابة التشريحي
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#0F172A] text-white text-xs font-bold">
                    {draftSite}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ANATOMICAL_SITES.map((site) => (
                    <button
                      key={site}
                      type="button"
                      onClick={() => setDraftSite(site)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        draftSite === site
                          ? "bg-[#0D9488] text-white"
                          : "bg-white border border-slate-200 text-[#0F172A] hover:border-[#0D9488]"
                      }`}
                    >
                      {site}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-[#0F172A] block">
                  مقارنة صور الأشعة التشخيصية (قبل / بعد العلاج)
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#0F172A] rounded-2xl p-2 text-white space-y-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activePatient.xrayBeforeUrl}
                      alt={`صورة أشعة قبل العلاج للمريض ${activePatient.fullName}`}
                      className="w-full h-32 object-contain rounded-xl"
                    />
                    <div className="flex items-center justify-between text-[11px] px-1">
                      <span className="text-rose-300 font-bold">
                        قبل العلاج
                      </span>
                      <label className="text-[#5EEAD4] underline cursor-pointer">
                        تحديث
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleRadiographReplace("before", e)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="bg-[#0F172A] rounded-2xl p-2 text-white space-y-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activePatient.xrayAfterUrl}
                      alt={`صورة أشعة بعد العلاج للمريض ${activePatient.fullName}`}
                      className="w-full h-32 object-contain rounded-xl"
                    />
                    <div className="flex items-center justify-between text-[11px] px-1">
                      <span className="text-[#5EEAD4] font-bold">
                        بعد العلاج
                      </span>
                      <label className="text-[#5EEAD4] underline cursor-pointer">
                        تحديث
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleRadiographReplace("after", e)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label
                  htmlFor="ehr-clinical-notes"
                  className="block text-xs font-bold text-[#0F172A]"
                >
                  ملاحظات الفحص السريري وخطة العلاج
                </label>
                <textarea
                  id="ehr-clinical-notes"
                  rows={3}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 p-3 text-xs sm:text-sm text-[#0F172A] bg-white"
                />
                <button
                  type="button"
                  onClick={handleSaveEHR}
                  className="w-full py-2.5 px-4 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm transition-colors min-h-[44px] cursor-pointer"
                >
                  حفظ تحديثات الملف الطبي
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      <dialog
        ref={emergencyDialogRef}
        aria-labelledby="emergency-modal-title"
        className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-[#0F172A] elevated-shadow"
      >
        <h1
          id="emergency-modal-title"
          className="font-heading text-xl font-bold text-[#DC2626] mb-1"
        >
          إدراج كشف مستعجل / حالة كسر طارئة
        </h1>
        <p className="text-xs sm:text-sm text-[#475569] mb-4">
          يُدرج المريض فوراً في جدول اليوم بأولوية طوارئ الكسور (
          {clinicSettings.visitPrices.emergency} {clinicSettings.currency}).
        </p>

        <form onSubmit={handleAddEmergency} className="space-y-4">
          <div>
            <label
              htmlFor="em-patient-name"
              className="block text-sm font-bold mb-1"
            >
              اسم المصاب <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="em-patient-name"
              type="text"
              required
              autoFocus
              value={emName}
              onChange={(e) => setEmName(e.target.value)}
              placeholder="مثال: فهد ناصر الدوسري"
              className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="em-patient-phone"
                className="block text-sm font-bold mb-1"
              >
                رقم الهاتف
              </label>
              <input
                id="em-patient-phone"
                type="tel"
                inputMode="numeric"
                dir="ltr"
                value={emPhone}
                onChange={(e) => setEmPhone(e.target.value)}
                placeholder="0550001122"
                className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 text-right"
              />
            </div>

            <div>
              <label htmlFor="em-site" className="block text-sm font-bold mb-1">
                موضع الإصابة / الكسر
              </label>
              <select
                id="em-site"
                value={emSite}
                onChange={(e) => setEmSite(e.target.value as AnatomicalSite)}
                className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 bg-white"
              >
                {ANATOMICAL_SITES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="em-complaint"
              className="block text-sm font-bold mb-1"
            >
              ملاحظات الفرز الإسعافي
            </label>
            <input
              id="em-complaint"
              type="text"
              value={emComplaint}
              onChange={(e) => setEmComplaint(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="em-paid"
              type="checkbox"
              checked={emPaid}
              onChange={(e) => setEmPaid(e.target.checked)}
              className="w-5 h-5 accent-[#0D9488]"
            />
            <label htmlFor="em-paid" className="text-sm font-bold">
              تم تحصيل رسوم كشف الطوارئ ({clinicSettings.visitPrices.emergency}{" "}
              {clinicSettings.currency})
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => emergencyDialogRef.current?.close()}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold cursor-pointer"
            >
              إدراج فوري في الطابور
            </button>
          </div>
        </form>
      </dialog>
    </motion.div>
  );
}
