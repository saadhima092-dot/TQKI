"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { ClinicSettings } from "@/lib/types";
import { LUXURY_EASE } from "../MotionPrimitives";

export function ClinicSettingsAndOverrideTab() {
  const {
    clinicSettings,
    queueMetrics,
    setQueueManualMetrics,
    resetDailyQueueCounters,
    updateClinicSettings,
  } = useClinic();

  // Manual Queue Override state synced with live queueMetrics
  const [totalDraft, setTotalDraft] = useState(
    String(queueMetrics.todayTotalRegistered)
  );
  const [completedDraft, setCompletedDraft] = useState(
    String(queueMetrics.completedCount)
  );
  const [examDraft, setExamDraft] = useState(
    String(queueMetrics.currentExamQueueNumber ?? 0)
  );
  const [waitDraft, setWaitDraft] = useState(
    String(queueMetrics.estimatedWaitMinutes)
  );

  useEffect(() => {
    setTotalDraft(String(queueMetrics.todayTotalRegistered));
    setCompletedDraft(String(queueMetrics.completedCount));
    setExamDraft(String(queueMetrics.currentExamQueueNumber ?? 0));
    setWaitDraft(String(queueMetrics.estimatedWaitMinutes));
  }, [
    queueMetrics.completedCount,
    queueMetrics.currentExamQueueNumber,
    queueMetrics.estimatedWaitMinutes,
    queueMetrics.todayTotalRegistered,
  ]);

  // Clinic Identity & Pricing Settings draft
  const [settingsDraft, setSettingsDraft] =
    useState<ClinicSettings>(clinicSettings);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setSettingsDraft(clinicSettings);
  }, [clinicSettings]);

  const handleStepMetric = async (
    key:
      | "todayTotalRegistered"
      | "completedCount"
      | "currentExamQueueNumber"
      | "estimatedWaitMinutes",
    nextVal: number
  ) => {
    const clean = Math.max(0, nextVal);
    await setQueueManualMetrics({ [key]: clean });
    setFeedback("تم تحديث عداد الطابور وحفظه فوراً على موقع المريض.");
  };

  const handleSaveManualQueueForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await setQueueManualMetrics({
      todayTotalRegistered: Math.max(0, Number(totalDraft) || 0),
      completedCount: Math.max(0, Number(completedDraft) || 0),
      currentExamQueueNumber: Math.max(0, Number(examDraft) || 0),
      estimatedWaitMinutes: Math.max(0, Number(waitDraft) || 0),
    });
    setFeedback("تم حفظ التعديلات اليدوية للطابور بنجاح وانعكست على الموقع.");
  };

  const handleResetDailyCounters = async () => {
    await resetDailyQueueCounters();
    setFeedback("تم تصفير جميع العدادات اليومية بنجاح (0).");
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateClinicSettings(settingsDraft);
    setFeedback(
      "تم حفظ إعدادات هوية العيادة والأسعار بنجاح، وتحديث موقع المريض والتذاكر الإلكترونية فوراً."
    );
  };

  const queueControls: {
    key:
      | "todayTotalRegistered"
      | "completedCount"
      | "currentExamQueueNumber"
      | "estimatedWaitMinutes";
    label: string;
    value: number;
    draft: string;
    setDraft: (v: string) => void;
    step: number;
    unit: string;
  }[] = [
    {
      key: "todayTotalRegistered",
      label: "إجمالي المسجلين اليوم",
      value: queueMetrics.todayTotalRegistered,
      draft: totalDraft,
      setDraft: setTotalDraft,
      step: 1,
      unit: "مريض",
    },
    {
      key: "completedCount",
      label: "الحالات المكتملة",
      value: queueMetrics.completedCount,
      draft: completedDraft,
      setDraft: setCompletedDraft,
      step: 1,
      unit: "حالة",
    },
    {
      key: "currentExamQueueNumber",
      label: "الرقم الحالي في غرفة الفحص",
      value: queueMetrics.currentExamQueueNumber ?? 0,
      draft: examDraft,
      setDraft: setExamDraft,
      step: 1,
      unit: "#",
    },
    {
      key: "estimatedWaitMinutes",
      label: "وقت الانتظار التقديري",
      value: queueMetrics.estimatedWaitMinutes,
      draft: waitDraft,
      setDraft: setWaitDraft,
      step: 5,
      unit: "دقيقة",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: LUXURY_EASE }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-card-strong rounded-3xl p-5">
        <div>
          <span className="text-[11px] font-bold text-[#0D9488] block mb-0.5">
            التحكم اليدوي الكامل • متاح للطبيب والسكرتير
          </span>
          <h2 className="font-heading text-xl font-bold text-[#0F172A]">
            إعدادات العيادة والتحكم اليدوي في الطابور والأسعار
          </h2>
        </div>

        <button
          type="button"
          onClick={handleResetDailyCounters}
          className="px-5 py-2.5 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer shrink-0"
        >
          تصفير العداد اليومي
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-[#CCFBF1] border border-[#0D9488] text-[#0F766E] text-sm font-bold"
        >
          {feedback}
        </div>
      )}

      {/* 1. Manual Queue Override Panel */}
      <section
        aria-labelledby="manual-queue-heading"
        className="glass-card-strong rounded-3xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3
              id="manual-queue-heading"
              className="font-heading text-lg font-bold text-[#0F172A]"
            >
              لوحة التحكم اليدوي السريعة في الطابور (Manual Override)
            </h3>
            <p className="text-xs text-[#475569]">
              عدّل أي رقم مباشرة عبر أزرار (+ / -) أو الإدخال المباشر ليظهر
              فوراً في موقع المريض وشاشة الاستقبال.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveManualQueueForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {queueControls.map((ctrl) => (
              <div
                key={ctrl.key}
                className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">
                    {ctrl.label}
                  </span>
                  <span className="text-[11px] font-bold text-[#0D9488]">
                    {ctrl.unit}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`إنقاص ${ctrl.label}`}
                    onClick={() =>
                      handleStepMetric(ctrl.key, ctrl.value - ctrl.step)
                    }
                    className="w-10 h-10 rounded-xl bg-white border border-slate-200 hover:border-[#DC2626] text-[#DC2626] font-extrabold text-lg flex items-center justify-center cursor-pointer"
                  >
                    −
                  </button>

                  <input
                    type="number"
                    min={0}
                    aria-label={ctrl.label}
                    value={ctrl.draft}
                    onChange={(e) => ctrl.setDraft(e.target.value)}
                    className="flex-1 min-w-0 h-10 px-2 rounded-xl border border-slate-200 bg-white text-center font-heading font-extrabold text-lg text-[#0F172A] tabular-nums"
                  />

                  <button
                    type="button"
                    aria-label={`زيادة ${ctrl.label}`}
                    onClick={() =>
                      handleStepMetric(ctrl.key, ctrl.value + ctrl.step)
                    }
                    className="w-10 h-10 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-extrabold text-lg flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-6 py-3 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-sm min-h-[46px] cursor-pointer"
            >
              حفظ أرقام الطابور اليدوية
            </button>
          </div>
        </form>
      </section>

      {/* 2. Clinic Identity & Pricing Settings Form */}
      <section
        aria-labelledby="clinic-settings-heading"
        className="glass-card-strong rounded-3xl p-6 space-y-5"
      >
        <div>
          <h3
            id="clinic-settings-heading"
            className="font-heading text-lg font-bold text-[#0F172A]"
          >
            إعدادات هوية العيادة والأسعار والأوقات
          </h3>
          <p className="text-xs text-[#475569]">
            تنعكس هذه الإعدادات فور حفظها على الصفحة الرئيسية للمريض، نموذج
            الحجز الذكي، التذاكر الإلكترونية، والوصفات الطبية.
          </p>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="set-doctor-name"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                اسم الطبيب
              </label>
              <input
                id="set-doctor-name"
                type="text"
                required
                value={settingsDraft.doctorName}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    doctorName: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="set-clinic-name"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                اسم العيادة الكامل
              </label>
              <input
                id="set-clinic-name"
                type="text"
                required
                value={settingsDraft.clinicName}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    clinicName: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="set-currency"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                رمز العملة (مثل ر.س أو د.ج)
              </label>
              <input
                id="set-currency"
                type="text"
                required
                value={settingsDraft.currency}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    currency: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm font-bold"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label
                htmlFor="set-subspecialty"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                التخصص الطبي الدقيق
              </label>
              <input
                id="set-subspecialty"
                type="text"
                required
                value={settingsDraft.subspecialty}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    subspecialty: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="set-emergency-phone"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                رقم الحالات الطارئة
              </label>
              <input
                id="set-emergency-phone"
                type="text"
                required
                dir="ltr"
                value={settingsDraft.emergencyPhone}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    emergencyPhone: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm text-right tabular-nums"
              />
            </div>
          </div>

          {/* Visit Prices Grid */}
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-4 space-y-3">
            <strong className="text-xs font-bold text-[#0F172A] block">
              أسعار الكشفيات والخدمات ({settingsDraft.currency})
            </strong>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label
                  htmlFor="price-new"
                  className="block text-[11px] font-bold text-[#475569] mb-1"
                >
                  كشف جديد
                </label>
                <input
                  id="price-new"
                  type="number"
                  min={0}
                  value={settingsDraft.visitPrices.newVisit}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      visitPrices: {
                        ...settingsDraft.visitPrices,
                        newVisit: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="price-followup"
                  className="block text-[11px] font-bold text-[#475569] mb-1"
                >
                  مراجعة بعد الجبس
                </label>
                <input
                  id="price-followup"
                  type="number"
                  min={0}
                  value={settingsDraft.visitPrices.followUp}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      visitPrices: {
                        ...settingsDraft.visitPrices,
                        followUp: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="price-consultation"
                  className="block text-[11px] font-bold text-[#475569] mb-1"
                >
                  استشارة
                </label>
                <input
                  id="price-consultation"
                  type="number"
                  min={0}
                  value={settingsDraft.visitPrices.consultation}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      visitPrices: {
                        ...settingsDraft.visitPrices,
                        consultation: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="price-xray"
                  className="block text-[11px] font-bold text-[#475569] mb-1"
                >
                  قراءة أشعة
                </label>
                <input
                  id="price-xray"
                  type="number"
                  min={0}
                  value={settingsDraft.visitPrices.xrayRead}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      visitPrices: {
                        ...settingsDraft.visitPrices,
                        xrayRead: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="price-emergency"
                  className="block text-[11px] font-bold text-[#DC2626] mb-1"
                >
                  كشف طارئ / كسر
                </label>
                <input
                  id="price-emergency"
                  type="number"
                  min={0}
                  value={settingsDraft.visitPrices.emergency}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      visitPrices: {
                        ...settingsDraft.visitPrices,
                        emergency: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="set-hours-weekdays"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                أوقات العمل (السبت – الخميس)
              </label>
              <input
                id="set-hours-weekdays"
                type="text"
                value={settingsDraft.workingHoursWeekdays}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    workingHoursWeekdays: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="set-hours-friday"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                ملاحظة دوام الجمعة والطوارئ
              </label>
              <input
                id="set-hours-friday"
                type="text"
                value={settingsDraft.workingHoursFriday}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    workingHoursFriday: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="set-address"
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                عنوان العيادة التفصيلي
              </label>
              <input
                id="set-address"
                type="text"
                value={settingsDraft.address}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    address: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-7 py-3.5 rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading font-bold text-sm sm:text-base min-h-[48px] shadow-md cursor-pointer"
            >
              حفظ إعدادات العيادة والأسعار
            </button>
          </div>
        </form>
      </section>
    </motion.div>
  );
}
