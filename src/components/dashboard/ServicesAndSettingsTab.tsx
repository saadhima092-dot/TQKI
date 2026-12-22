"use client";

import React, { useEffect, useState } from "react";
import { useClinic } from "@/lib/clinic-store";
import { formatMoneyDZD } from "@/lib/seed-data";
import { ClinicSettings, ServiceItem, StaffRole } from "@/lib/types";

function TrashIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export function ServicesAndSettingsTab() {
  const {
    dashboard,
    clinicSettings,
    upsertService,
    deleteService,
    updateClinicSettings,
    updateStaffCredentials,
  } = useClinic();
  const currency = clinicSettings.currency || "دج";
  const services = dashboard?.services ?? [];
  const staffAccounts = dashboard?.staffAccounts ?? [];

  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({});
  const [settingsDraft, setSettingsDraft] =
    useState<ClinicSettings>(clinicSettings);

  // New Acte form
  const [newNameAr, setNewNameAr] = useState("");
  const [newNameFr, setNewNameFr] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [togglingProfit, setTogglingProfit] = useState(false);
  const [deletingService, setDeletingService] = useState<ServiceItem | null>(
    null
  );
  const [deletingBusy, setDeletingBusy] = useState(false);

  // Security & Credentials Management State (Doctor Only — never prefills passwords/PINs!)
  const [credRole, setCredRole] = useState<StaffRole>("doctor");
  const [credUsername, setCredUsername] = useState("");
  const [credNewPassword, setCredNewPassword] = useState("");
  const [credNewPin, setCredNewPin] = useState("");
  const [savingCreds, setSavingCreds] = useState(false);

  useEffect(() => {
    const matched = staffAccounts.find((a) => a.role === credRole);
    setCredUsername(matched?.username ?? "");
    setCredNewPassword("");
    setCredNewPin("");
  }, [credRole, staffAccounts]);

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credUsername.trim() && !credNewPassword && !credNewPin.trim()) {
      showToast("err", "يرجى إدخال اسم مستخدم أو كلمة مرور أو رمز PIN جديد.");
      return;
    }
    setSavingCreds(true);
    const res = await updateStaffCredentials({
      targetRole: credRole,
      newUsername: credUsername.trim() || undefined,
      newPassword: credNewPassword || undefined,
      newPin: credNewPin.trim() || undefined,
    });
    setSavingCreds(false);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تحديث بيانات الدخول.");
      return;
    }
    setCredNewPassword("");
    setCredNewPin("");
    showToast(
      "ok",
      credRole === "doctor"
        ? "تم تحديث بيانات دخول الطبيب وتشفيرها في قاعدة البيانات بنجاح."
        : "تم تحديث بيانات دخول السكرتيرة وتشفيرها في قاعدة البيانات بنجاح."
    );
  };

  useEffect(() => {
    const prices: Record<string, string> = {};
    const names: Record<string, string> = {};
    for (const s of services) {
      prices[s.id] = String(s.price);
      names[s.id] = s.nameAr;
    }
    setPriceDrafts(prices);
    setNameDrafts(names);
  }, [services]);

  useEffect(() => {
    setSettingsDraft(clinicSettings);
  }, [clinicSettings]);

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleSaveService = async (srv: ServiceItem) => {
    const parsedPrice = Number(priceDrafts[srv.id] ?? srv.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      showToast("err", "السعر غير صالح.");
      return;
    }
    const res = await upsertService({
      id: srv.id,
      code: srv.code,
      nameAr: (nameDrafts[srv.id] ?? srv.nameAr).trim() || srv.nameAr,
      nameFr: srv.nameFr,
      category: srv.category,
      price: parsedPrice,
      isActive: srv.isActive,
    });
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر حفظ التسعيرة.");
    } else {
      showToast("ok", `تم تحديث تسعيرة «${srv.nameAr}» بنجاح.`);
    }
  };

  const handleToggleServiceActive = async (srv: ServiceItem) => {
    const res = await upsertService({
      id: srv.id,
      code: srv.code,
      nameAr: srv.nameAr,
      nameFr: srv.nameFr,
      category: srv.category,
      price: srv.price,
      isActive: !srv.isActive,
    });
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تحديث حالة الخدمة.");
    } else {
      showToast(
        "ok",
        srv.isActive
          ? `تم إيقاف «${srv.nameAr}» مؤقتاً.`
          : `تم تفعيل «${srv.nameAr}» بنجاح.`
      );
    }
  };

  const handleConfirmDeleteService = async () => {
    if (!deletingService) return;
    setDeletingBusy(true);
    const res = await deleteService(deletingService.id);
    setDeletingBusy(false);
    const deletedName = deletingService.nameAr;
    setDeletingService(null);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر حذف الإجراء.");
      return;
    }
    const mode = (res.result as { mode?: string } | undefined)?.mode;
    if (mode === "archived") {
      showToast(
        "ok",
        `تمت أرشفة وإخفاء «${deletedName}» بنجاح مع الحفاظ على الفواتير والزيارات السابقة.`
      );
    } else {
      showToast("ok", `تم حذف الإجراء «${deletedName}» نهائياً بنجاح.`);
    }
  };

  const handleAddActe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim()) return;
    const price = Number(newPrice || 0);
    if (!Number.isFinite(price) || price < 0) {
      showToast("err", "يرجى إدخال سعر صحيح.");
      return;
    }
    const code = `acte_${Date.now()}`;
    const res = await upsertService({
      code,
      nameAr: newNameAr.trim(),
      nameFr: newNameFr.trim(),
      category: "acte",
      price,
      isActive: true,
    });
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر إضافة الإجراء.");
    } else {
      setNewNameAr("");
      setNewNameFr("");
      setNewPrice("");
      showToast("ok", "تمت إضافة الإجراء الجديد إلى جدول التسعيرات.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    const res = await updateClinicSettings(settingsDraft);
    setSavingSettings(false);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر حفظ إعدادات العيادة.");
    } else {
      showToast(
        "ok",
        "تم حفظ إعدادات العيادة وتحديث الواجهة الرئيسية مباشرةً."
      );
    }
  };

  const handleToggleProfitTracking = async () => {
    const nextValue = !clinicSettings.enableProfitTracking;
    setTogglingProfit(true);
    const res = await updateClinicSettings({
      enableProfitTracking: nextValue,
    });
    setTogglingProfit(false);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تحديث حالة التبويب.");
      return;
    }
    showToast(
      "ok",
      nextValue
        ? "تم تفعيل تبويب «المصاريف والأرباح الشهرية» واستعادة جميع البيانات السابقة."
        : "تم إخفاء تبويب «المصاريف والأرباح الشهرية» مؤقتاً دون حذف أي بيانات مالية."
    );
  };

  const visitServices = services.filter((s) => s.category === "visit");
  const acteServices = services.filter((s) => s.category === "acte");

  const renderServiceRow = (srv: ServiceItem) => (
    <tr key={srv.id} className="hover:bg-slate-50/70">
      <td className="py-3 px-3">
        <input
          type="text"
          value={nameDrafts[srv.id] ?? srv.nameAr}
          onChange={(e) =>
            setNameDrafts((prev) => ({ ...prev, [srv.id]: e.target.value }))
          }
          className="w-full min-w-[140px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-[#0F172A]"
        />
        {srv.nameFr && (
          <span dir="ltr" className="text-[11px] text-[#64748B] block mt-0.5">
            {srv.nameFr}
          </span>
        )}
      </td>
      <td className="py-3 px-3">
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
            srv.category === "visit"
              ? "bg-[#CCFBF1] text-[#0F766E]"
              : "bg-slate-100 text-[#334155]"
          }`}
        >
          {srv.category === "visit" ? "نوع زيارة" : "إجراء (Acte)"}
        </span>
      </td>
      <td className="py-3 px-3">
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={0}
            step={100}
            value={priceDrafts[srv.id] ?? String(srv.price)}
            onChange={(e) =>
              setPriceDrafts((prev) => ({ ...prev, [srv.id]: e.target.value }))
            }
            className="w-28 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-extrabold text-[#0F172A] tabular-nums"
          />
          <span className="text-xs font-bold text-[#475569]">{currency}</span>
        </div>
      </td>
      <td className="py-3 px-3">
        <button
          type="button"
          onClick={() => handleToggleServiceActive(srv)}
          title="انقر للتبديل السريع بين مفعّل وموقوف"
          className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
            srv.isActive
              ? "bg-[#CCFBF1] text-[#0F766E] border-[#0D9488]/30 hover:bg-[#99F6E4]"
              : "bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-300"
          }`}
        >
          {srv.isActive ? "مفعّل" : "موقوف"}
        </button>
      </td>
      <td className="py-3 px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSaveService(srv)}
            className="rounded-xl bg-[#0F172A] hover:bg-[#0D9488] text-white text-xs font-bold px-3.5 py-2 transition cursor-pointer"
          >
            حفظ
          </button>
          {srv.code !== "consultation" ? (
            <button
              type="button"
              onClick={() => setDeletingService(srv)}
              title={`حذف ${srv.nameAr}`}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 text-xs font-bold px-3 py-2 transition cursor-pointer"
            >
              <TrashIcon className="w-3.5 h-3.5" />
              حذف
            </button>
          ) : (
            <span
              className="inline-flex items-center rounded-xl bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-bold px-2.5 py-2 select-none"
              title="فئة أساسية افتراضية لا يمكن حذفها"
            >
              أساسي
            </span>
          )}
        </div>
      </td>
    </tr>
  );

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border text-sm font-bold ${
            toast.type === "ok"
              ? "bg-[#CCFBF1] border-[#0D9488] text-[#0F766E]"
              : "bg-rose-50 border-rose-300 text-rose-700"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Dashboard Features Toggle (Doctor Only) */}
      <div className="glass-card-strong rounded-3xl p-6 space-y-4">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#0F172A]">
            تفعيل ميزات لوحة التحكم
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            يمكنك إظهار أو إخفاء الوحدات الاختيارية في القائمة الجانبية دون حذف
            أي سجلات من قاعدة البيانات.
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <strong className="font-heading text-sm sm:text-base font-extrabold text-[#0F172A]">
                تفعيل تبويب المصاريف والأرباح الشهرية
              </strong>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  clinicSettings.enableProfitTracking
                    ? "bg-[#CCFBF1] text-[#0F766E] border-[#0D9488]/30"
                    : "bg-slate-200 text-slate-600 border-slate-300"
                }`}
              >
                {clinicSettings.enableProfitTracking ? "مفعّل" : "معطّل"}
              </span>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              عند التعطيل، يُخفى التبويب تماماً من القائمة الجانبية ويُمنع الوصول
              إليه عبر الرابط المباشر، مع الاحتفاظ بجميع المصاريف والأرباح السابقة
              سليمة في Turso.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={clinicSettings.enableProfitTracking}
            aria-label="تفعيل تبويب المصاريف والأرباح الشهرية"
            disabled={togglingProfit}
            onClick={() => void handleToggleProfitTracking()}
            className={`relative inline-flex h-8 w-16 shrink-0 items-center rounded-full border-2 transition-colors duration-200 cursor-pointer disabled:opacity-60 ${
              clinicSettings.enableProfitTracking
                ? "bg-[#0D9488] border-[#0D9488]"
                : "bg-slate-300 border-slate-300"
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                clinicSettings.enableProfitTracking
                  ? "-translate-x-1"
                  : "-translate-x-8"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Services Pricing Table */}
      <div className="glass-card-strong rounded-3xl p-6 space-y-5">
        <div>
          <h2 className="font-heading text-2xl font-extrabold text-[#0F172A]">
            جدول التسعيرات والإجراءات (خاص بالطبيب)
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            يُستخدم هذا الجدول تلقائياً عند تسجيل المرضى في الطابور وحساب إجمالي
            الفاتورة اليومية ({formatMoneyDZD(2000, currency)} مثالاً).
          </p>
        </div>

        <div className="ortho-table-region overflow-x-auto">
          <table className="ortho-responsive-table w-full text-sm text-right">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-[#64748B]">
                <th className="py-2.5 px-3 font-bold">الخدمة / الإجراء</th>
                <th className="py-2.5 px-3 font-bold">الفئة</th>
                <th className="py-2.5 px-3 font-bold">السعر</th>
                <th className="py-2.5 px-3 font-bold">الحالة</th>
                <th className="py-2.5 px-3 font-bold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visitServices.map(renderServiceRow)}
              {acteServices.map(renderServiceRow)}
            </tbody>
          </table>
        </div>

        {/* Add New Acte Form */}
        <form
          onSubmit={handleAddActe}
          className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label
              htmlFor="new-acte-ar"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              إجراء جديد (بالعربية)
            </label>
            <input
              id="new-acte-ar"
              type="text"
              required
              value={newNameAr}
              onChange={(e) => setNewNameAr(e.target.value)}
              placeholder="مثال: حقن حمض الهيالورونيك"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="new-acte-fr"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              الاسم بالفرنسية (اختياري)
            </label>
            <input
              id="new-acte-fr"
              type="text"
              dir="ltr"
              value={newNameFr}
              onChange={(e) => setNewNameFr(e.target.value)}
              placeholder="Infiltration"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="new-acte-price"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              السعر ({currency})
            </label>
            <input
              id="new-acte-price"
              type="number"
              min={0}
              step={100}
              required
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="3000"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm py-2.5 px-4 transition cursor-pointer"
          >
            + إضافة إجراء جديد
          </button>
        </form>
      </div>

      {/* Clinic Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="glass-card-strong rounded-3xl p-6 space-y-5"
      >
        <div>
          <h2 className="font-heading text-2xl font-extrabold text-[#0F172A]">
            إعدادات هوية العيادة والتواصل
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            أي تعديل هنا ينعكس مباشرةً على الصفحة الرئيسية للزوار وتفاصيل
            الاتصال وخرائط غوغل.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              اسم الطبيب
            </label>
            <input
              type="text"
              value={settingsDraft.doctorName}
              onChange={(e) =>
                setSettingsDraft((s) => ({ ...s, doctorName: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              اسم العيادة
            </label>
            <input
              type="text"
              value={settingsDraft.clinicName}
              onChange={(e) =>
                setSettingsDraft((s) => ({ ...s, clinicName: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#334155] mb-1">
              التخصص الدقيق
            </label>
            <input
              type="text"
              value={settingsDraft.subspecialty}
              onChange={(e) =>
                setSettingsDraft((s) => ({
                  ...s,
                  subspecialty: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              رقم الهاتف النقال (05/06/07)
            </label>
            <input
              type="text"
              dir="ltr"
              value={settingsDraft.phone}
              onChange={(e) =>
                setSettingsDraft((s) => ({ ...s, phone: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              رقم الهاتف الثابت
            </label>
            <input
              type="text"
              dir="ltr"
              value={settingsDraft.landline}
              onChange={(e) =>
                setSettingsDraft((s) => ({ ...s, landline: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              رقم واتساب (بصيغة 213...)
            </label>
            <input
              type="text"
              dir="ltr"
              value={settingsDraft.whatsappNumber}
              onChange={(e) =>
                setSettingsDraft((s) => ({
                  ...s,
                  whatsappNumber: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              رقم الاعتماد الصحي
            </label>
            <input
              type="text"
              value={settingsDraft.licenseNumber}
              onChange={(e) =>
                setSettingsDraft((s) => ({
                  ...s,
                  licenseNumber: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-[#334155] mb-1">
              العنوان الكامل في الجزائر
            </label>
            <input
              type="text"
              value={settingsDraft.address}
              onChange={(e) =>
                setSettingsDraft((s) => ({ ...s, address: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              أوقات العمل (السبت – الخميس)
            </label>
            <input
              type="text"
              value={settingsDraft.workingHoursWeekdays}
              onChange={(e) =>
                setSettingsDraft((s) => ({
                  ...s,
                  workingHoursWeekdays: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              أوقات الجمعة / الطوارئ
            </label>
            <input
              type="text"
              value={settingsDraft.workingHoursFriday}
              onChange={(e) =>
                setSettingsDraft((s) => ({
                  ...s,
                  workingHoursFriday: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">
              رابط خرائط غوغل
            </label>
            <input
              type="url"
              dir="ltr"
              value={settingsDraft.googleMapsUrl}
              onChange={(e) =>
                setSettingsDraft((s) => ({
                  ...s,
                  googleMapsUrl: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                العملة
              </label>
              <input
                type="text"
                value={settingsDraft.currency}
                onChange={(e) =>
                  setSettingsDraft((s) => ({ ...s, currency: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                فترة المراقبة (يوم)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={settingsDraft.controlWindowDays}
                onChange={(e) =>
                  setSettingsDraft((s) => ({
                    ...s,
                    controlWindowDays: Number(e.target.value) || 15,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">
                مدة الفحص (د)
              </label>
              <input
                type="number"
                min={5}
                max={60}
                value={settingsDraft.avgMinutesPerVisit}
                onChange={(e) =>
                  setSettingsDraft((s) => ({
                    ...s,
                    avgMinutesPerVisit: Number(e.target.value) || 15,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold tabular-nums"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingSettings}
          className="rounded-2xl bg-[#0F172A] hover:bg-[#0D9488] text-white font-heading font-bold px-8 py-3 transition cursor-pointer disabled:opacity-60"
        >
          {savingSettings ? "جارٍ الحفظ..." : "حفظ إعدادات العيادة"}
        </button>
      </form>

      {/* Security & Account Credentials (Doctor Only — hashed server-side in Turso) */}
      <form
        onSubmit={handleSaveCredentials}
        className="glass-card-strong rounded-3xl p-6 space-y-5"
      >
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#0F172A]">
            أمان الحسابات وتغيير كلمات المرور (خاص بالطبيب)
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            يمكنك تحديث اسم المستخدم أو كلمة المرور أو رمز PIN لكل من حساب الطبيب
            والسكرتيرة. تُشفَّر جميع القيم تلقائياً على الخادم داخل Turso ولا
            تظهر أبداً في المتصفح.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { role: "doctor" as const, label: "حساب الطبيب" },
              { role: "secretary" as const, label: "حساب السكرتيرة" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.role}
              type="button"
              onClick={() => setCredRole(opt.role)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                credRole === opt.role
                  ? "bg-[#0F172A] text-white border-[#0F172A]"
                  : "bg-white text-[#0F172A] border-slate-200 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="cred-username"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              اسم المستخدم الجديد
            </label>
            <input
              id="cred-username"
              type="text"
              dir="ltr"
              autoComplete="off"
              value={credUsername}
              onChange={(e) => setCredUsername(e.target.value)}
              placeholder="أدخل اسم المستخدم"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-left"
            />
          </div>

          <div>
            <label
              htmlFor="cred-password"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              كلمة المرور الجديدة (اتركها فارغة للإبقاء)
            </label>
            <input
              id="cred-password"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              value={credNewPassword}
              onChange={(e) => setCredNewPassword(e.target.value)}
              placeholder="6 أحرف على الأقل"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-left"
            />
          </div>

          <div>
            <label
              htmlFor="cred-pin"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              رمز PIN الجديد (اتركه فارغاً للإبقاء)
            </label>
            <input
              id="cred-pin"
              type="password"
              dir="ltr"
              inputMode="numeric"
              autoComplete="new-password"
              value={credNewPin}
              onChange={(e) => setCredNewPin(e.target.value)}
              placeholder="4 إلى 8 أرقام"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-left tabular-nums"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingCreds}
          className="rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading font-bold px-7 py-3 transition cursor-pointer disabled:opacity-60"
        >
          {savingCreds ? "جارٍ التحديث..." : "حفظ بيانات الدخول الجديدة"}
        </button>
      </form>

      {/* Delete Service Confirmation Modal */}
      {deletingService && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <TrashIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
                  تأكيد حذف الإجراء
                </h3>
                <p className="text-sm text-[#334155] mt-1 leading-relaxed">
                  هل أنت متأكد من حذف الإجراء:{" "}
                  <strong className="text-[#0F172A]">
                    {deletingService.nameAr}
                  </strong>
                  ؟
                </p>
                <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">
                  إذا كان هذا الإجراء مستخدماً في فواتير أو زيارات سابقة، سيتم
                  إخفاؤه وأرشفته تلقائياً (Soft Delete) مع بقاء جميع الفواتير
                  والتقارير القديمة سليمة بالكامل.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingService(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-sm font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => void handleConfirmDeleteService()}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer"
              >
                {deletingBusy ? "جارٍ الحذف..." : "نعم، حذف"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
