"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import {
  COMMON_ORTHO_MEDICATIONS,
  getTodayISO,
} from "@/lib/seed-data";
import { PrescriptionItem, StaffRole } from "@/lib/types";
import { LUXURY_EASE } from "../MotionPrimitives";

export function PrescriptionAndInventoryTab({ role }: { role: StaffRole }) {
  const {
    patients,
    inventory,
    clinicSettings,
    createPrescription,
    adjustInventory,
    addInventoryItem,
  } = useClinic();

  const [selectedPatId, setSelectedPatId] = useState<string>(
    patients[0]?.id ?? ""
  );
  const selectedPat = useMemo(
    () => patients.find((p) => p.id === selectedPatId) ?? patients[0],
    [patients, selectedPatId]
  );

  const [diagnosis, setDiagnosis] = useState(
    "التهاب وتيبس مفصلي بعد فك الجبس"
  );
  const [medName, setMedName] = useState("");
  const [medCategory, setMedCategory] =
    useState<PrescriptionItem["category"]>("مضادات التهاب");
  const [medDosage, setMedDosage] = useState("");
  const [medDuration, setMedDuration] = useState("");
  const [rxNotes, setRxNotes] = useState(
    "يُرجى تناول الأدوية بعد الوجبات والالتزام بتمارين العلاج الطبيعي."
  );
  const [rxItems, setRxItems] = useState<Omit<PrescriptionItem, "id">[]>([
    COMMON_ORTHO_MEDICATIONS[0],
    COMMON_ORTHO_MEDICATIONS[5],
  ]);
  const [rxSavedFeedback, setRxSavedFeedback] = useState("");

  const [newInvName, setNewInvName] = useState("");
  const [newInvUnit, setNewInvUnit] = useState("عبوة");
  const [newInvQty, setNewInvQty] = useState("25");
  const [newInvMin, setNewInvMin] = useState("10");

  const lowStockItems = useMemo(
    () => inventory.filter((it) => it.quantity <= it.minThreshold),
    [inventory]
  );

  const handleAddDrugToRx = () => {
    if (!medName.trim()) return;
    setRxItems((prev) => [
      ...prev,
      {
        medicationName: medName.trim(),
        category: medCategory,
        dosage: medDosage.trim() || "حسب إرشادات الطبيب",
        duration: medDuration.trim() || "7 أيام",
      },
    ]);
    setMedName("");
    setMedDosage("");
    setMedDuration("");
  };

  const handleSavePrescription = async () => {
    if (!selectedPat || rxItems.length === 0) return;
    await createPrescription({
      patientId: selectedPat.id,
      patientName: selectedPat.fullName,
      patientPhone: selectedPat.phone,
      diagnosis,
      notes: rxNotes,
      items: rxItems,
    });
    setRxSavedFeedback(
      `تم حفظ الوصفة الطبية وإرسالها تلقائياً لملف المريض (${selectedPat.fullName}).`
    );
  };

  const handleAddNewSupply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInvName.trim()) return;
    const qty = Math.max(0, Number(newInvQty) || 0);
    const minT = Math.max(1, Number(newInvMin) || 5);
    await addInventoryItem({
      name: newInvName,
      unit: newInvUnit,
      quantity: qty,
      minThreshold: minT,
      maxCapacity: Math.max(qty * 2, 50),
    });
    setNewInvName("");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: LUXURY_EASE }}
      className="space-y-8"
    >
      {role === "doctor" && (
        <section
          aria-labelledby="rx-gen-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="no-print lg:col-span-6 glass-card-strong rounded-3xl p-6 space-y-4">
            <div>
              <span className="text-xs font-bold text-[#0D9488]">
                منشئ الوصفات الطبية الفوري (Ordonnance)
              </span>
              <h2
                id="rx-gen-heading"
                className="font-heading text-xl font-bold text-[#0F172A] mt-0.5"
              >
                تحرير وصفة طبية لأدوية العظام والمفاصل
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rx-patient-select"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  المريض المستفيد
                </label>
                <select
                  id="rx-patient-select"
                  value={selectedPat?.id ?? ""}
                  onChange={(e) => setSelectedPatId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-2xl border border-slate-200 bg-white text-sm"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="rx-diagnosis-input"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  التشخيص السريري
                </label>
                <input
                  id="rx-diagnosis-input"
                  type="text"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-2xl border border-slate-200 bg-white text-sm"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#475569] mb-2">
                قائمة أدوية العظام الشائعة (انقر للإدراج الفوري):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_ORTHO_MEDICATIONS.map((med) => (
                  <button
                    key={med.medicationName}
                    type="button"
                    onClick={() => {
                      setMedName(med.medicationName);
                      setMedCategory(med.category);
                      setMedDosage(med.dosage);
                      setMedDuration(med.duration);
                    }}
                    className="px-3 py-1.5 rounded-full bg-white hover:bg-[#CCFBF1] border border-slate-200 text-xs font-bold text-[#0F172A] transition-colors cursor-pointer"
                  >
                    + {med.category}: {med.medicationName.split("(")[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="sm:col-span-2">
                <label
                  htmlFor="rx-med-name"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  اسم الدواء والتركيز
                </label>
                <input
                  id="rx-med-name"
                  type="text"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="اختر من الأعلى أو اكتب اسم الدواء..."
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="rx-med-dosage"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  الجرعة اليومية
                </label>
                <input
                  id="rx-med-dosage"
                  type="text"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  placeholder="مثال: قرص بعد الغداء"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="rx-med-duration"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  مدة العلاج
                </label>
                <input
                  id="rx-med-duration"
                  type="text"
                  value={medDuration}
                  onChange={(e) => setMedDuration(e.target.value)}
                  placeholder="مثال: 10 أيام"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddDrugToRx}
              className="w-full py-2.5 px-4 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-sm min-h-[44px] cursor-pointer"
            >
              + إدراج الدواء في الوصفة
            </button>

            {rxSavedFeedback && (
              <div
                role="status"
                className="p-3 rounded-2xl bg-[#CCFBF1] text-[#0F766E] text-xs font-bold"
              >
                {rxSavedFeedback}
              </div>
            )}
          </div>

          <div className="print-surface lg:col-span-6 glass-card-strong rounded-3xl p-6 space-y-5 border-2 border-[#0F172A]/15">
            <div className="flex items-start justify-between border-b-2 border-[#0F172A] pb-4">
              <div>
                <h3 className="font-heading text-xl font-extrabold text-[#0F172A]">
                  {clinicSettings.doctorName}
                </h3>
                <p className="text-xs text-[#475569]">
                  {clinicSettings.subspecialty}
                </p>
                <p className="text-[11px] text-[#475569]">
                  {clinicSettings.licenseNumber}
                </p>
              </div>
              <div className="text-left">
                <strong className="font-heading text-sm font-bold text-[#0D9488] block">
                  وصفة طبية • Ordonnance
                </strong>
                <span className="text-xs text-[#475569] tabular-nums">
                  التاريخ: {getTodayISO()}
                </span>
              </div>
            </div>

            <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-3.5 text-xs sm:text-sm flex flex-wrap justify-between gap-2">
              <span>
                المريض:{" "}
                <strong className="text-[#0F172A]">
                  {selectedPat?.fullName ?? "—"}
                </strong>
              </span>
              <span>
                التشخيص: <strong>{diagnosis}</strong>
              </span>
            </div>

            <div className="space-y-2.5 min-h-[150px]">
              {rxItems.map((item, idx) => (
                <div
                  key={`${item.medicationName}-${idx}`}
                  className="p-3 rounded-2xl border border-slate-200 bg-white flex items-center justify-between gap-3"
                >
                  <div>
                    <strong className="text-sm text-[#0F172A] block">
                      {idx + 1}. {item.medicationName}
                    </strong>
                    <span className="text-xs text-[#475569]">
                      {item.dosage} — المدة: {item.duration}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setRxItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="no-print text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                  >
                    حذف
                  </button>
                </div>
              ))}
            </div>

            <div>
              <label
                htmlFor="rx-notes-area"
                className="no-print block text-xs font-bold text-[#475569] mb-1"
              >
                توصيات إضافية للمريض
              </label>
              <input
                id="rx-notes-area"
                type="text"
                value={rxNotes}
                onChange={(e) => setRxNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-[#0F172A]"
              />
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[11px] text-[#475569] block">
                  توقيع وختم العيادة المعتمد
                </span>
                <strong className="font-heading text-base text-[#0F172A] italic">
                  {clinicSettings.doctorName}
                </strong>
              </div>

              <div className="no-print flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSavePrescription}
                  className="px-4 py-2.5 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  حفظ في ملف المريض
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  طباعة الوصفة
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Clinic Medical Supplies Inventory Management */}
      <section
        aria-labelledby="inventory-heading"
        className="no-print glass-card-strong rounded-3xl p-6 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2
              id="inventory-heading"
              className="font-heading text-xl font-bold text-[#0F172A]"
            >
              إدارة مخزون المستلزمات الطبية والجبس
            </h2>
            <p className="text-xs sm:text-sm text-[#475569]">
              متابعة فورية للفافات الجبس، الجبائر، الحقن المفصلية، والشاش المعقم
              مع تنبيه تلقائي عند قرب النفاد.
            </p>
          </div>
        </div>

        {lowStockItems.length > 0 && (
          <div
            role="alert"
            className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <strong className="font-heading text-sm font-bold text-[#DC2626] block">
                ⚠️ تنبيه نفاد مخزون تلقائي ({lowStockItems.length} أصناف بحاجة
                لإعادة توريد)
              </strong>
              <p className="text-xs text-[#991B1B] mt-0.5">
                الأصناف المنخفضة:{" "}
                {lowStockItems
                  .map((i) => `${i.name} (${i.quantity} ${i.unit})`)
                  .join(" • ")}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {inventory.map((item) => {
            const isLow = item.quantity <= item.minThreshold;
            const pct = Math.min(
              100,
              Math.round((item.quantity / Math.max(1, item.maxCapacity)) * 100)
            );
            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                  isLow
                    ? "bg-[#FEF2F2] border-[#FECACA]"
                    : "bg-[#F8FAFC] border-slate-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                    {item.name}
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      isLow
                        ? "bg-[#DC2626] text-white"
                        : "bg-[#CCFBF1] text-[#0F766E]"
                    }`}
                  >
                    {isLow ? "قارب على النفاد" : "متوفر"}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span>
                      المتبقي:{" "}
                      <strong
                        className={isLow ? "text-[#DC2626]" : "text-[#0F172A]"}
                      >
                        {item.quantity} {item.unit}
                      </strong>
                    </span>
                    <span className="text-[#475569]">
                      حد التنبيه: {item.minThreshold}
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isLow ? "bg-[#DC2626]" : "bg-[#0D9488]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => adjustInventory(item.id, -1)}
                      className="flex-1 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0F172A] hover:bg-slate-50 cursor-pointer"
                    >
                      - استهلاك (1)
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustInventory(item.id, 10)}
                      className="flex-1 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-xs font-bold text-white cursor-pointer"
                    >
                      + توريد (10)
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleAddNewSupply}
          className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label
              htmlFor="inv-new-name"
              className="block text-xs font-bold text-[#0F172A] mb-1"
            >
              إضافة صنف طبي جديد للمخزون
            </label>
            <input
              id="inv-new-name"
              type="text"
              value={newInvName}
              onChange={(e) => setNewInvName(e.target.value)}
              placeholder="مثال: رباط ضاغط مرن 10 سم"
              className="w-full min-h-[42px] px-3 rounded-2xl border border-slate-200 bg-white text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="inv-new-unit"
              className="block text-xs font-bold text-[#0F172A] mb-1"
            >
              الوحدة
            </label>
            <input
              id="inv-new-unit"
              type="text"
              value={newInvUnit}
              onChange={(e) => setNewInvUnit(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-2xl border border-slate-200 bg-white text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="inv-new-qty"
              className="block text-xs font-bold text-[#0F172A] mb-1"
            >
              الكمية / حد التنبيه
            </label>
            <div className="flex gap-1.5">
              <input
                id="inv-new-qty"
                type="number"
                min={0}
                value={newInvQty}
                onChange={(e) => setNewInvQty(e.target.value)}
                className="w-1/2 min-h-[42px] px-2 rounded-2xl border border-slate-200 bg-white text-sm tabular-nums"
              />
              <input
                aria-label="حد التنبيه"
                type="number"
                min={1}
                value={newInvMin}
                onChange={(e) => setNewInvMin(e.target.value)}
                className="w-1/2 min-h-[42px] px-2 rounded-2xl border border-slate-200 bg-white text-sm tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold cursor-pointer"
          >
            + إضافة للمخزون
          </button>
        </form>
      </section>
    </motion.div>
  );
}
