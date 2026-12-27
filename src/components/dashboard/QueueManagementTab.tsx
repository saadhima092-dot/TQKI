"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useClinic } from "@/lib/clinic-store";
import {
  formatLastUpdatedTimeDZ,
  formatMoneyDZD,
  getClinicStatusMeta,
  normalizePhoneDigits,
} from "@/lib/seed-data";
import {
  ClinicStatus,
  PatientSummary,
  QueueStatus,
  StaffRole,
  VisitRecord,
} from "@/lib/types";

interface Props {
  role: StaffRole;
}

export function QueueManagementTab({ role }: Props) {
  const {
    dashboard,
    clinicSettings,
    queueMetrics,
    selectQueueDate,
    dashboardLoading,
    setClinicStatus,
    setLiveQueueOverride,
    addVisit,
    confirmCheckoutPayment,
    updateVisitStatus,
    callNextPatient,
    reorderVisit,
    deleteVisit,
    archiveVisitFromQueue,
    clearFinishedFromQueue,
  } = useClinic();

  const isDoctor = role === "doctor";
  const isSecretary = role === "secretary";
  const currency = clinicSettings.currency || "دج";
  const serverDate = dashboard?.serverDate || "";
  const activeQueueDate = dashboard?.selectedQueueDate || serverDate;
  const isViewingToday = !serverDate || activeQueueDate === serverDate;
  const upcomingDays = useMemo(
    () => dashboard?.queueDaysSummary?.upcomingDays ?? [],
    [dashboard?.queueDaysSummary?.upcomingDays]
  );
  const todayQueueCount =
    dashboard?.queueDaysSummary?.todayCount ??
    (dashboard?.todayVisits ?? []).length;

  const services = useMemo(() => dashboard?.services ?? [], [dashboard?.services]);
  const patients = useMemo(() => dashboard?.patients ?? [], [dashboard?.patients]);
  // Live exam room card ALWAYS reflects actual server TODAY
  const todayVisits = useMemo(() => dashboard?.todayVisits ?? [], [dashboard?.todayVisits]);
  // Queue table displays ONLY the selected day's visits
  const visits = useMemo(
    () => dashboard?.selectedQueueVisits ?? dashboard?.todayVisits ?? [],
    [dashboard?.selectedQueueVisits, dashboard?.todayVisits]
  );
  const isTodayClosed = dashboard?.todayClosing?.isClosed ?? false;
  const isSelectedDayClosed = isViewingToday
    ? isTodayClosed
    : Boolean(dashboard?.selectedQueueIsClosed);
  const todayPaymentsTotal = useMemo(
    () =>
      (dashboard?.todayClosing?.todayPayments ?? []).reduce(
        (s, p) => s + p.amount,
        0
      ),
    [dashboard?.todayClosing?.todayPayments]
  );

  // Quick Live Public Counter Control (Synced with local clinic Logiciel)
  const [liveWaitDraft, setLiveWaitDraft] = useState(
    String(queueMetrics.waitingCount)
  );
  const [liveEstDraft, setLiveEstDraft] = useState(
    String(queueMetrics.estimatedWaitMinutes)
  );
  const [liveEstManual, setLiveEstManual] = useState(
    queueMetrics.manualEstimatedWaitMinutes !== null &&
      queueMetrics.manualEstimatedWaitMinutes !== undefined
  );
  const [savingLiveCounter, setSavingLiveCounter] = useState(false);

  useEffect(() => {
    setLiveWaitDraft(String(queueMetrics.waitingCount));
    setLiveEstDraft(String(queueMetrics.estimatedWaitMinutes));
    setLiveEstManual(
      queueMetrics.manualEstimatedWaitMinutes !== null &&
        queueMetrics.manualEstimatedWaitMinutes !== undefined
    );
  }, [
    queueMetrics.waitingCount,
    queueMetrics.estimatedWaitMinutes,
    queueMetrics.manualEstimatedWaitMinutes,
  ]);

  const liveLastUpdatedLabel = formatLastUpdatedTimeDZ(
    queueMetrics.lastUpdatedAt
  );

  const commitLiveCounter = async (
    nextWaiting: number,
    manualEstMinutes?: number | null
  ) => {
    const safeWaiting = Math.max(0, Math.min(500, Math.round(nextWaiting)));
    const estPayload =
      manualEstMinutes !== undefined
        ? manualEstMinutes
        : liveEstManual
          ? Math.max(0, Math.round(Number(liveEstDraft) || 0))
          : null;
    setSavingLiveCounter(true);
    const res = await setLiveQueueOverride({
      waitingCount: safeWaiting,
      estimatedWaitMinutes: estPayload,
    });
    setSavingLiveCounter(false);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تحديث العداد المباشر.");
    } else {
      showToast(
        "ok",
        `تم تحديث الأرقام المباشرة على الموقع (${safeWaiting} في الانتظار).`
      );
    }
  };

  const visitServices = useMemo(
    () => services.filter((s) => s.category === "visit" && s.isActive),
    [services]
  );
  const acteServices = useMemo(
    () => services.filter((s) => s.category === "acte" && s.isActive),
    [services]
  );

  // Secretary Add Visit Form State (simplified: NO price, NO actes, NO payment!)
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(
    null
  );
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [priorityKind, setPriorityKind] = useState<"normal" | "urgence" | "controle">("normal");
  const [complaint, setComplaint] = useState("");
  const [manualVisitDate, setManualVisitDate] = useState(activeQueueDate);
  const [frontOfQueue, setFrontOfQueue] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  // Sync manual form date whenever the user switches queue days in the bar
  useEffect(() => {
    if (activeQueueDate) {
      setManualVisitDate(activeQueueDate);
    }
  }, [activeQueueDate]);

  // Current Exam Room (ALWAYS bound to actual server TODAY!)
  const currentExamVisit =
    todayVisits.find((v) => v.status === "داخل الفحص") ?? null;
  const todayWaitingVisits = todayVisits.filter((v) => v.status === "في الانتظار");

  // Counts for the currently viewed queue table
  const waitingVisits = visits.filter((v) => v.status === "في الانتظار");
  const awaitingPaymentVisits = visits.filter(
    (v) => v.status === "بانتظار الدفع"
  );
  const absentVisits = visits.filter((v) => v.status === "غائب");
  const finishedVisitsCount = visits.filter(
    (v) =>
      v.status === "تم الفحص" || v.status === "غائب" || v.status === "ملغى"
  ).length;

  const [showClearModal, setShowClearModal] = useState(false);
  const [clearingQueue, setClearingQueue] = useState(false);

  const [examVisitTypeCode, setExamVisitTypeCode] = useState("consultation");
  const [examActeIds, setExamActeIds] = useState<string[]>([]);
  const [examFinalAmount, setExamFinalAmount] = useState("");
  const [examPriceManual, setExamPriceManual] = useState(false);
  const [callingNext, setCallingNext] = useState(false);

  // Sync Doctor's exam pricing controls whenever the patient inside the exam room changes
  useEffect(() => {
    if (!currentExamVisit) {
      setExamVisitTypeCode("consultation");
      setExamActeIds([]);
      setExamFinalAmount("");
      setExamPriceManual(false);
      return;
    }
    const defaultCode = currentExamVisit.isUrgent
      ? "urgence"
      : currentExamVisit.isControl || currentExamVisit.patientWithinControlWindow
        ? "controle"
        : currentExamVisit.visitTypeCode &&
            currentExamVisit.visitTypeCode !== "pending"
          ? currentExamVisit.visitTypeCode
          : "consultation";

    setExamVisitTypeCode(defaultCode);
    setExamActeIds(currentExamVisit.services.map((s) => s.serviceId));
    setExamPriceManual(false);
    setExamFinalAmount("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExamVisit?.id]);

  const activeExamVisitService =
    visitServices.find((s) => s.code === examVisitTypeCode) ?? visitServices[0];
  const examBasePrice = activeExamVisitService
    ? Number(activeExamVisitService.price)
    : 0;
  const examActesTotal = examActeIds.reduce((sum, id) => {
    const found = acteServices.find((a) => a.id === id);
    return sum + (found ? Number(found.price) : 0);
  }, 0);
  const examAutoTotal = examBasePrice + examActesTotal;
  const examDisplayedAmount = examPriceManual ? examFinalAmount : String(examAutoTotal);
  const examEffectiveAmount = Math.max(
    0,
    Math.round(Number(examDisplayedAmount) || 0)
  );

  const toggleExamActe = (id: string) => {
    setExamActeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setExamPriceManual(false);
  };

  // Checkout Modal State (Secretary ONLY)
  const [checkoutVisit, setCheckoutVisit] = useState<VisitRecord | null>(null);
  const [checkoutPaidInput, setCheckoutPaidInput] = useState("");
  const [checkoutNote, setCheckoutNote] = useState("");
  const [confirmingCheckout, setConfirmingCheckout] = useState(false);

  const showToast = (type: "ok" | "err", msg: string) => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 4500);
  };

  const matchedPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const qDigits = normalizePhoneDigits(q);
    return patients
      .filter((p) => {
        const nameMatch = p.fullName.toLowerCase().includes(q);
        const phoneMatch =
          qDigits.length >= 2 &&
          normalizePhoneDigits(p.phone).includes(qDigits);
        return nameMatch || phoneMatch;
      })
      .slice(0, 5);
  }, [patients, searchQuery]);

  const handleSelectExistingPatient = (p: PatientSummary) => {
    setSelectedPatient(p);
    setPatientName(p.fullName);
    setPatientPhone(p.phone);
    setPatientAge(p.age ? String(p.age) : "");
    setSearchQuery("");
    if (p.isWithinControlWindow) {
      setPriorityKind("controle");
    }
  };

  const clearPatientSelection = () => {
    setSelectedPatient(null);
    setPatientName("");
    setPatientPhone("");
    setPatientAge("");
    setComplaint("");
    setPriorityKind("normal");
    setFrontOfQueue(false);
  };

  const handleAddVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSecretary) return;
    const targetDate =
      manualVisitDate && /^\d{4}-\d{2}-\d{2}$/.test(manualVisitDate)
        ? manualVisitDate
        : activeQueueDate;
    if (targetDate === activeQueueDate && isSelectedDayClosed) {
      showToast("err", `تم إغلاق صندوق يوم ${targetDate} ولا يمكن تسجيل زيارات جديدة.`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await addVisit({
        patientId: selectedPatient?.id,
        patientName,
        patientPhone,
        patientAge: patientAge ? Number(patientAge) : null,
        visitDate: targetDate,
        complaint,
        frontOfQueue,
        isUrgent: priorityKind === "urgence",
        isControl: priorityKind === "controle",
      });
      if (!res.ok) {
        showToast("err", res.error ?? "تعذر تسجيل المريض.");
      } else {
        const createdVisit = res.result as { queueNumber?: number } | undefined;
        const numText = createdVisit?.queueNumber
          ? ` برقم #${createdVisit.queueNumber}`
          : "";
        showToast(
          "ok",
          targetDate === serverDate
            ? frontOfQueue
              ? `تم إدخال المريض في مقدمة طابور اليوم${numText} (بانتظار تحديد السعر من الطبيب).`
              : `تم تسجيل المريض في طابور اليوم${numText} بحالة «في الانتظار».`
            : `تم تسجيل المريض في طابور يوم ${targetDate}${numText} بحالة «في الانتظار».`
        );
        clearPatientSelection();
        if (targetDate && targetDate !== activeQueueDate) {
          void selectQueueDate(targetDate);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatus = async (status: ClinicStatus) => {
    const res = await setClinicStatus(status);
    if (!res.ok) showToast("err", res.error ?? "تعذر تغيير حالة العيادة.");
    else
      showToast(
        "ok",
        `تم تحديث حالة العيادة إلى: ${getClinicStatusMeta(status).label}`
      );
  };

  const handleCallNext = async () => {
    if (!isSecretary) return;
    setCallingNext(true);
    try {
      const payload = currentExamVisit
        ? {
            visitTypeCode: examVisitTypeCode,
            acteIds: examActeIds,
            finalAmount: examEffectiveAmount,
          }
        : undefined;
      const res = await callNextPatient(payload);
      if (!res.ok) {
        showToast("err", res.error ?? "تعذر إنهاء الفحص ونداء التالي.");
      } else if (currentExamVisit) {
        showToast(
          "ok",
          examEffectiveAmount > 0
            ? `تم حفظ مبلغ ${formatMoneyDZD(examEffectiveAmount, currency)} وإرسال «${currentExamVisit.patientName}» إلى بانتظار الدفع.`
            : `تم تسجيل فحص «${currentExamVisit.patientName}» كمجاني/مكتمل ونداء المريض التالي.`
        );
      } else {
        showToast("ok", "تم إدخال المريض التالي إلى غرفة الفحص.");
      }
    } finally {
      setCallingNext(false);
    }
  };

  const handleEnterExamRoom = async (v: VisitRecord) => {
    if (!isSecretary) return;
    const res = await updateVisitStatus(v.id, "داخل الفحص");
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر إدخال المريض لغرفة الفحص.");
    } else {
      showToast("ok", `تم إدخال «${v.patientName}» (#${v.queueNumber}) إلى غرفة الفحص الآن.`);
    }
  };

  const openCheckoutModal = (v: VisitRecord) => {
    setCheckoutVisit(v);
    setCheckoutPaidInput(String(v.debtAmount));
    setCheckoutNote("");
  };

  const checkoutPaidVal = checkoutVisit
    ? Math.max(
        0,
        Math.min(
          checkoutVisit.debtAmount,
          Math.round(Number(checkoutPaidInput) || 0)
        )
      )
    : 0;
  const checkoutRestVal = checkoutVisit
    ? Math.max(0, checkoutVisit.debtAmount - checkoutPaidVal)
    : 0;

  const handleConfirmCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutVisit || !isSecretary) return;
    setConfirmingCheckout(true);
    const res = await confirmCheckoutPayment({
      visitId: checkoutVisit.id,
      paidNow: checkoutPaidVal,
      note: checkoutNote.trim(),
    });
    setConfirmingCheckout(false);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تأكيد الدفع.");
      return;
    }
    showToast(
      "ok",
      checkoutRestVal > 0
        ? `تم تحصيل ${formatMoneyDZD(checkoutPaidVal, currency)} وإضافتها لصندوق اليوم، وترحيل ${formatMoneyDZD(checkoutRestVal, currency)} إلى «الديون والمتأخرات».`
        : `تم تأكيد تحصيل ${formatMoneyDZD(checkoutPaidVal, currency)} وإضافتها مباشرةً لصندوق اليوم.`
    );
    setCheckoutVisit(null);
    setCheckoutPaidInput("");
    setCheckoutNote("");
  };

  const handleMarkAbsent = async (v: VisitRecord) => {
    const res = await updateVisitStatus(v.id, "غائب");
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تحديث الحالة.");
    } else {
      showToast(
        "ok",
        `تم وضع حالة «غائب» للمريض ${v.patientName} (لا يُحتسب في الانتظار أو الصندوق).`
      );
    }
  };

  const handleRestoreToQueue = async (v: VisitRecord) => {
    const res = await updateVisitStatus(v.id, "في الانتظار");
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر إعادة المريض للطابور.");
    } else {
      showToast("ok", `تمت إعادة «${v.patientName}» إلى حالة «في الانتظار».`);
    }
  };

  const handleArchiveVisit = async (v: VisitRecord) => {
    const res = await archiveVisitFromQueue(v.id);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر إزالة الحالة.");
    } else {
      showToast(
        "ok",
        `تمت إزالة «${v.patientName}» من قائمة اليوم مع الاحتفاظ بكامل السجلات المالية.`
      );
    }
  };

  const handleConfirmClearFinished = async () => {
    setClearingQueue(true);
    const res = await clearFinishedFromQueue(activeQueueDate);
    setClearingQueue(false);
    setShowClearModal(false);
    if (!res.ok) {
      showToast("err", res.error ?? "تعذر تفريغ الحالات المنتهية.");
    } else {
      const cnt = (res.result as { archivedCount?: number } | undefined)
        ?.archivedCount ?? 0;
      showToast(
        "ok",
        `تم تفريغ ${cnt} حالة منتهية من قائمة ${isViewingToday ? "اليوم" : `يوم ${activeQueueDate}`} مع الاحتفاظ بكل الفواتير في صندوق اليوم والأرباح الشهرية.`
      );
    }
  };

  const renderStatusBadge = (status: QueueStatus) => {
    switch (status) {
      case "داخل الفحص":
        return "bg-[#CCFBF1] text-[#0F766E] border-[#0D9488]/40";
      case "بانتظار الدفع":
        return "bg-amber-100 text-amber-900 border-amber-400";
      case "في الانتظار":
        return "bg-blue-50 text-blue-800 border-blue-200";
      case "تم الفحص":
        return "bg-emerald-100 text-emerald-800 border-emerald-300";
      case "غائب":
        return "bg-orange-100 text-orange-800 border-orange-300";
      case "ملغى":
        return "bg-rose-100 text-rose-700 border-rose-300";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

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

      {isTodayClosed && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-bold">
          تم إغلاق صندوق اليوم (Clôture de caisse). جميع معاملات وزيارات اليوم
          مقفلة ولا يمكن تعديلها أو حذفها.
        </div>
      )}

      {/* Top Row: Clinic Status + Quick Live Counter Control (Synced with Logiciel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 glass-card-strong rounded-3xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-[#0F172A]">
              حالة العيادة المباشرة على الموقع
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold shrink-0 ${
                getClinicStatusMeta(clinicSettings.clinicStatus).badgeClass
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  getClinicStatusMeta(clinicSettings.clinicStatus).dotClass
                }`}
              />
              {getClinicStatusMeta(clinicSettings.clinicStatus).shortLabel}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "open", label: "مفتوحة" },
                { id: "break", label: "في راحة" },
                { id: "closed", label: "مغلقة" },
              ] as const
            ).map((opt) => {
              const active = clinicSettings.clinicStatus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleQuickStatus(opt.id)}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                    active
                      ? opt.id === "open"
                        ? "bg-[#0D9488] text-white border-[#0D9488]"
                        : opt.id === "break"
                          ? "bg-amber-500 text-white border-amber-500"
                          : "bg-rose-600 text-white border-rose-600"
                      : "bg-white text-[#0F172A] border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Public Counter Sync Card (for local Logiciel workflow — Secretary & Doctor) */}
        <div className="lg:col-span-7 glass-card-strong rounded-3xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-bold text-[#0F172A]">
                تحكم سريع بالأرقام الظاهرة للمرضى
              </h2>
              <p className="text-[11px] text-[#64748B]">
                مزامنة فورية مع برنامج العيادة المحلي (Logiciel)
                {liveLastUpdatedLabel && (
                  <span className="tabular-nums font-bold text-[#0F766E] mr-1.5">
                    • آخر تحديث: {liveLastUpdatedLabel}
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={savingLiveCounter}
              onClick={() => void commitLiveCounter(0, null)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-200 text-xs font-bold transition cursor-pointer disabled:opacity-50"
              title="إرجاع عدد المنتظرين إلى 0 لبداية يوم جديد"
            >
              تصفير العداد
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Waiting Count Control */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <label
                htmlFor="live-wait-input"
                className="text-xs font-bold text-[#334155] block"
              >
                في الانتظار (يظهر للزوار)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingLiveCounter || queueMetrics.waitingCount <= 0}
                  onClick={() =>
                    void commitLiveCounter(
                      queueMetrics.waitingCount - 1,
                      liveEstManual ? undefined : null
                    )
                  }
                  aria-label="إنقاص عدد المنتظرين بمقدار 1"
                  className="w-12 h-11 rounded-xl bg-white hover:bg-rose-50 border border-slate-300 text-lg font-extrabold text-[#0F172A] hover:text-rose-700 disabled:opacity-45 cursor-pointer shrink-0 transition"
                >
                  −1
                </button>
                <input
                  id="live-wait-input"
                  type="number"
                  min={0}
                  max={500}
                  value={liveWaitDraft}
                  onChange={(e) => setLiveWaitDraft(e.target.value)}
                  onBlur={() => {
                    const parsed = Math.max(
                      0,
                      Math.round(Number(liveWaitDraft) || 0)
                    );
                    if (parsed !== queueMetrics.waitingCount) {
                      void commitLiveCounter(parsed, liveEstManual ? undefined : null);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const parsed = Math.max(
                        0,
                        Math.round(Number(liveWaitDraft) || 0)
                      );
                      void commitLiveCounter(parsed, liveEstManual ? undefined : null);
                    }
                  }}
                  className="w-full h-11 px-2 rounded-xl border border-slate-300 bg-white text-center font-heading text-xl font-extrabold text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
                <button
                  type="button"
                  disabled={savingLiveCounter}
                  onClick={() =>
                    void commitLiveCounter(
                      queueMetrics.waitingCount + 1,
                      liveEstManual ? undefined : null
                    )
                  }
                  aria-label="زيادة عدد المنتظرين بمقدار 1"
                  className="w-12 h-11 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-lg font-extrabold disabled:opacity-50 cursor-pointer shrink-0 transition shadow-sm"
                >
                  +1
                </button>
              </div>
            </div>

            {/* Estimated Wait Time Control */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="live-est-input"
                  className="text-xs font-bold text-[#334155]"
                >
                  الانتظار التقديري (دقيقة)
                </label>
                {liveEstManual && (
                  <button
                    type="button"
                    disabled={savingLiveCounter}
                    onClick={() => {
                      setLiveEstManual(false);
                      void commitLiveCounter(queueMetrics.waitingCount, null);
                    }}
                    className="text-[11px] font-bold text-[#0D9488] hover:underline cursor-pointer"
                  >
                    إرجاع للتلقائي
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="live-est-input"
                  type="number"
                  min={0}
                  max={1440}
                  step={5}
                  value={liveEstDraft}
                  onChange={(e) => {
                    setLiveEstDraft(e.target.value);
                    setLiveEstManual(true);
                  }}
                  onBlur={() => {
                    const parsed = Math.max(
                      0,
                      Math.round(Number(liveEstDraft) || 0)
                    );
                    if (
                      liveEstManual &&
                      parsed !== queueMetrics.estimatedWaitMinutes
                    ) {
                      void commitLiveCounter(queueMetrics.waitingCount, parsed);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const parsed = Math.max(
                        0,
                        Math.round(Number(liveEstDraft) || 0)
                      );
                      void commitLiveCounter(queueMetrics.waitingCount, parsed);
                    }
                  }}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-center font-heading text-xl font-extrabold text-[#0D9488] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
                <span className="text-xs font-bold text-[#475569] shrink-0">
                  {Number(liveEstDraft) === 0 ? "بدون انتظار" : "دقيقة"}
                </span>
              </div>
              <span className="text-[10px] text-[#64748B] block">
                التلقائي: {queueMetrics.waitingCount} ×{" "}
                {clinicSettings.avgMinutesPerVisit} د ={" "}
                {queueMetrics.waitingCount * clinicSettings.avgMinutesPerVisit}{" "}
                دقيقة
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Current Exam Room Card */}
      <div className="bg-gradient-to-l from-[#0F172A] to-[#1E293B] text-white rounded-3xl p-5 space-y-4 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-xs text-slate-300 block">
                داخل غرفة الفحص الآن
              </span>
              {currentExamVisit ? (
                <div>
                  <strong className="font-heading text-2xl font-extrabold text-[#5EEAD4]">
                    #{currentExamVisit.queueNumber} —{" "}
                    {currentExamVisit.patientName}
                  </strong>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mt-1">
                    {currentExamVisit.complaint && (
                      <span>• {currentExamVisit.complaint}</span>
                    )}
                    {currentExamVisit.patientWithinControlWindow && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/25 text-blue-200 font-bold">
                        ضمن 15 يوم مراقبة
                      </span>
                    )}
                    {currentExamVisit.patientPriorDebt > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/30 text-rose-200 font-bold tabular-nums">
                        دين سابق: {formatMoneyDZD(currentExamVisit.patientPriorDebt, currency)}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <strong className="font-heading text-xl font-bold text-slate-200 block">
                  غرفة الفحص فارغة حالياً
                </strong>
              )}
            </div>

            {isSecretary ? (
              <button
                type="button"
                disabled={isTodayClosed || callingNext || (!currentExamVisit && todayWaitingVisits.length === 0)}
                onClick={() => void handleCallNext()}
                className="min-h-[50px] px-5 rounded-2xl bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-50 text-white font-heading text-sm font-extrabold transition-colors cursor-pointer shrink-0 shadow-lg"
              >
                {callingNext
                  ? "جارٍ الحفظ..."
                  : currentExamVisit
                    ? "تم الفحص / نداء التالي ←"
                    : "نداء المريض التالي ←"}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#99F6E4] bg-white/10 border border-white/15 px-3.5 py-2 rounded-xl shrink-0">
                وضع العرض والمراقبة فقط
              </span>
            )}
          </div>

          {/* Doctor Read-Only Quick Summary (Current Patient, Waiting Count, Today Cash) */}
          {isDoctor && (
            <div className="pt-3 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-2xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                <span className="text-slate-300 block">عدد المنتظرين اليوم</span>
                <strong className="font-heading text-xl font-extrabold text-white tabular-nums">
                  {todayWaitingVisits.length}
                </strong>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                <span className="text-slate-300 block">إجمالي زيارات اليوم</span>
                <strong className="font-heading text-xl font-extrabold text-white tabular-nums">
                  {todayVisits.length}
                </strong>
              </div>
              <div className="rounded-2xl bg-[#0D9488]/25 border border-[#14B8A6]/40 px-3.5 py-2.5">
                <span className="text-[#CCFBF1] block">صندوق اليوم (المحصّل)</span>
                <strong className="font-heading text-xl font-extrabold text-[#5EEAD4] tabular-nums">
                  {formatMoneyDZD(todayPaymentsTotal, currency)}
                </strong>
              </div>
            </div>
          )}

          {/* Secretary Exam Room Pricing Controls (Visit Type + Actes + Editable Final Amount) */}
          {isSecretary && currentExamVisit && (
            <div className="pt-3 border-t border-white/15 space-y-3">
              {/* Visit Type */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-300 block">
                  نوع الزيارة (من جدول التسعيرات)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {visitServices.map((vs) => {
                    const active = examVisitTypeCode === vs.code;
                    return (
                      <button
                        key={vs.id}
                        type="button"
                        onClick={() => {
                          setExamVisitTypeCode(vs.code);
                          setExamPriceManual(false);
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#14B8A6] text-[#0F172A] border-[#14B8A6]"
                            : "bg-white/10 text-white border-white/20 hover:bg-white/20"
                        }`}
                      >
                        {vs.nameAr} —{" "}
                        <span className="tabular-nums">
                          {formatMoneyDZD(vs.price, currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Additional Actes */}
              {acteServices.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-300 block">
                    إجراءات إضافية (Actes)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {acteServices.map((acte) => {
                      const checked = examActeIds.includes(acte.id);
                      return (
                        <button
                          key={acte.id}
                          type="button"
                          onClick={() => toggleExamActe(acte.id)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            checked
                              ? "bg-amber-400 text-[#0F172A] border-amber-400"
                              : "bg-white/5 text-slate-200 border-white/20 hover:bg-white/15"
                          }`}
                        >
                          {checked ? "✓ " : "+ "}
                          {acte.nameAr} ({formatMoneyDZD(acte.price, currency)})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Final Required Amount (auto-calculated + manually editable for discounts/0 دج exemption!) */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label
                  htmlFor="exam-final-amount"
                  className="text-xs font-bold text-[#99F6E4]"
                >
                  المبلغ النهائي المطلوب ({currency}):
                </label>
                <input
                  id="exam-final-amount"
                  type="number"
                  min={0}
                  step={100}
                  value={examDisplayedAmount}
                  onChange={(e) => {
                    setExamPriceManual(true);
                    setExamFinalAmount(e.target.value);
                  }}
                  className="w-36 px-3.5 py-2 rounded-xl bg-white text-[#0F172A] font-heading text-base font-extrabold tabular-nums border-2 border-[#14B8A6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setExamPriceManual(true);
                    setExamFinalAmount("0");
                  }}
                  className="px-3 py-2 rounded-xl bg-white/15 hover:bg-emerald-500/40 text-xs font-bold text-white cursor-pointer"
                >
                  إعفاء (0 دج)
                </button>
                {examPriceManual && (
                  <button
                    type="button"
                    onClick={() => setExamPriceManual(false)}
                    className="text-[11px] font-bold text-[#5EEAD4] hover:underline cursor-pointer"
                  >
                    استعادة الحساب التلقائي ({formatMoneyDZD(examAutoTotal, currency)})
                  </button>
                )}
                <span className="text-[11px] text-slate-300 ms-auto">
                  {examEffectiveAmount === 0
                    ? "سيُحفظ تلقائياً كمجاني / مكتمل"
                    : "سيُرسل إلى «بانتظار الدفع» لتأكيد التحصيل"}
                </span>
              </div>
            </div>
          )}
      {/* Current Exam Room Card closed */}
      </div>

      {/* Add Patient to Queue Form (Secretary ONLY — simplified, NO price/actes/payment!) */}
      {!isDoctor && (
        <section className="glass-card-strong rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                {isViewingToday
                  ? "تسجيل مريض جديد في الطابور اليومي"
                  : `تسجيل مريض جديد في طابور يوم ${activeQueueDate}`}
              </h2>
              <p className="text-xs text-[#475569]">
                يُسجّل المريض مجاناً بحالة «في الانتظار» في{" "}
                <strong className="text-[#0F172A]">
                  {manualVisitDate === serverDate
                    ? "طابور اليوم"
                    : `طابور يوم ${manualVisitDate}`}
                </strong>{" "}
                — يمكنك اختيار نوع الزيارة والإجراءات والسعر عند إدخاله لغرفة الفحص.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPriorityKind("urgence");
                  setFrontOfQueue(true);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                  priorityKind === "urgence"
                    ? "bg-rose-700 text-white ring-2 ring-rose-300"
                    : "bg-rose-600 hover:bg-rose-700 text-white"
                }`}
              >
                + حالة مستعجلة (في المقدمة)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPriorityKind("controle");
                  setFrontOfQueue(true);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                  priorityKind === "controle"
                    ? "bg-blue-700 text-white ring-2 ring-blue-300"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >
                + مراقبة (في المقدمة)
              </button>
            </div>
          </div>

          {/* Smart Search Box */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 ابحث عن مريض سابق بالاسم أو رقم الهاتف لفحص الديون السابقة وفترة المراقبة (15 يوماً)..."
              className="w-full min-h-[46px] px-4 rounded-2xl border border-slate-300 bg-white text-sm font-medium text-[#0F172A]"
            />
            {matchedPatients.length > 0 && (
              <div className="mt-2 rounded-2xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 overflow-hidden">
                {matchedPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectExistingPatient(p)}
                    className="w-full text-right px-4 py-3 hover:bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <strong className="text-sm font-bold text-[#0F172A]">
                        {p.fullName}
                      </strong>{" "}
                      <span
                        dir="ltr"
                        className="text-xs text-[#475569] tabular-nums"
                      >
                        ({p.phone})
                      </span>
                      {p.lastVisitDate && (
                        <span className="block text-[11px] text-[#475569]">
                          آخر زيارة: {p.lastVisitDate} (منذ{" "}
                          {p.daysSinceLastVisit} يوم)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {p.isWithinControlWindow && (
                        <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                          ضمن 15 يوم مراقبة
                        </span>
                      )}
                      {p.totalDebt > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold tabular-nums">
                          عليه دين: {formatMoneyDZD(p.totalDebt, currency)}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Smart Alerts Banner for Selected Existing Patient */}
          {selectedPatient && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-100 text-xs font-bold text-[#0F172A]">
                <span>
                  المريض المختار: {selectedPatient.fullName}
                  {selectedPatient.lastVisitDate &&
                    ` • آخر زيارة: ${selectedPatient.lastVisitDate} (منذ ${selectedPatient.daysSinceLastVisit} يوم)`}
                </span>
                <button
                  type="button"
                  onClick={clearPatientSelection}
                  className="text-rose-600 hover:underline cursor-pointer"
                >
                  إلغاء الاختيار
                </button>
              </div>
              {selectedPatient.isWithinControlWindow && (
                <div className="px-4 py-3 rounded-2xl bg-blue-50 border border-blue-300 text-blue-900 text-xs sm:text-sm font-bold">
                  تنبيه مراقبة (Contrôle): آخر زيارة لهذا المريض كانت منذ{" "}
                  {selectedPatient.daysSinceLastVisit} يوماً فقط (ضمن فترة{" "}
                  {clinicSettings.controlWindowDays} يوماً المسموحة للمراقبة).
                </div>
              )}
              {selectedPatient.totalDebt > 0 && (
                <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-400 text-rose-800 text-xs sm:text-sm font-extrabold">
                  تحذير دين (Crédit): هذا المريض عليه مبلغ متبقٍ قدره{" "}
                  <span className="underline tabular-nums">
                    {formatMoneyDZD(selectedPatient.totalDebt, currency)}
                  </span>{" "}
                  من زيارات سابقة! يمكنك تسديده من تبويب «الديون والمتأخرات».
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleAddVisit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  الاسم الكامل للمريض *
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="مثال: أحمد بن عمر"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  رقم الهاتف *
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="0550 12 34 56"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A] text-left tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  العمر
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder="45"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  سبب الزيارة / ملاحظة سريعة
                </label>
                <input
                  type="text"
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder="مثال: ألم في الركبة اليمنى أو مراقبة الجبس..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  تاريخ الطابور
                </label>
                <input
                  type="date"
                  value={manualVisitDate}
                  onChange={(e) => setManualVisitDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#0F172A] tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    (manualVisitDate === activeQueueDate && isSelectedDayClosed)
                  }
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white font-heading text-sm font-bold cursor-pointer"
                >
                  {submitting
                    ? "جارٍ الحفظ..."
                    : manualVisitDate === serverDate
                      ? "إضافة لطابور اليوم"
                      : "إضافة لطابور اليوم المحدد"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={frontOfQueue}
                  onChange={(e) => setFrontOfQueue(e.target.checked)}
                  className="w-4 h-4 accent-rose-600"
                />
                <span>إدخال في مقدمة الطابور مباشرة دون تغيير ترقيم الآخرين</span>
              </label>
              {priorityKind !== "normal" && (
                <button
                  type="button"
                  onClick={() => {
                    setPriorityKind("normal");
                    setFrontOfQueue(false);
                  }}
                  className="text-xs font-bold text-slate-500 hover:underline cursor-pointer"
                >
                  إلغاء الأولوية ({priorityKind === "urgence" ? "مستعجلة" : "مراقبة"})
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Day-Switcher Queue Table */}
      <section className="glass-card-strong rounded-3xl p-5 sm:p-6 space-y-4">
        {/* Per-Day Queue Switcher Bar */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void selectQueueDate(serverDate)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer tabular-nums ${
                isViewingToday
                  ? "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
                  : "bg-white text-[#0F172A] border-slate-300 hover:bg-slate-100"
              }`}
            >
              اليوم ({todayQueueCount})
            </button>

            {upcomingDays.map((day) => {
              const selected = activeQueueDate === day.date;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => void selectQueueDate(day.date)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer tabular-nums ${
                    selected
                      ? "bg-[#0D9488] text-white border-[#0D9488] shadow-sm"
                      : "bg-white text-[#0F766E] border-[#0D9488]/30 hover:bg-[#CCFBF1]/60"
                  }`}
                >
                  <span dir="ltr">{day.date}</span> ({day.count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="queue-date-picker"
              className="text-[11px] font-bold text-[#475569] whitespace-nowrap"
            >
              يوم آخر:
            </label>
            <input
              id="queue-date-picker"
              type="date"
              value={activeQueueDate}
              onChange={(e) => {
                if (e.target.value) {
                  void selectQueueDate(e.target.value);
                }
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-extrabold text-[#0F172A] tabular-nums cursor-pointer"
            />
          </div>
        </div>

        {!isViewingToday && (
          <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-sky-900">
            <span>
              أنت تستعرض الآن طابور يوم{" "}
              <strong dir="ltr" className="tabular-nums underline">
                {activeQueueDate}
              </strong>
              {" — "}عداد الصفحة الرئيسية وصندوق اليوم يبقيان مرتبطين بتاريخ
              اليوم الفعلي فقط (
              <span dir="ltr" className="tabular-nums">
                {serverDate}
              </span>
              ).
            </span>
            <button
              type="button"
              onClick={() => void selectQueueDate(serverDate)}
              className="px-3 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-extrabold cursor-pointer"
            >
              العودة لليوم
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-bold text-[#0F172A]">
            {isViewingToday
              ? `قائمة طابور اليوم (${visits.length} زيارة)`
              : `قائمة طابور يوم ${activeQueueDate} (${visits.length} زيارة)`}
            {dashboardLoading && (
              <span className="text-xs font-semibold text-[#0D9488] mr-2">
                جارٍ التحميل...
              </span>
            )}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 tabular-nums">
              في الانتظار: {waitingVisits.length}
            </span>
            <span
              className={`px-3 py-1 rounded-full border tabular-nums ${
                awaitingPaymentVisits.length > 0
                  ? "bg-amber-100 text-amber-900 border-amber-400"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              بانتظار الدفع: {awaitingPaymentVisits.length}
            </span>
            {absentVisits.length > 0 && (
              <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-800 border border-orange-300 tabular-nums">
                غائب: {absentVisits.length}
              </span>
            )}
            {isSecretary && (
              <button
                type="button"
                disabled={finishedVisitsCount === 0}
                onClick={() => setShowClearModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 disabled:opacity-45 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-200 text-xs font-extrabold transition cursor-pointer disabled:cursor-not-allowed"
                title="إزالة الحالات المنتهية (تم الفحص وغائب) من القائمة دون حذف السجلات المالية"
              >
                تفريغ الحالات المنتهية ({finishedVisitsCount})
              </button>
            )}
            {isDoctor && (
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-300 text-xs font-bold">
                وضع القراءة فقط
              </span>
            )}
          </div>
        </div>

        <div className="ortho-table-region">
          <table className="ortho-responsive-table text-sm">
            <thead>
              <tr className="bg-slate-100 text-[#0F172A] text-xs">
                <th className="py-3 px-3 text-right rounded-tr-xl">الدور</th>
                <th className="py-3 px-3 text-right">المريض</th>
                <th className="py-3 px-3 text-right">النوع والإجراءات</th>
                <th className="py-3 px-3 text-right">المبلغ / الدفع</th>
                <th className={`py-3 px-3 text-right ${isDoctor ? "rounded-tl-xl" : ""}`}>
                  الحالة
                </th>
                {isSecretary && (
                  <th className="py-3 px-3 text-right rounded-tl-xl">إجراءات</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visits.length === 0 ? (
                <tr>
                  <td colSpan={isSecretary ? 6 : 5} className="py-8 text-center text-[#475569]">
                    {isViewingToday
                      ? "لا توجد زيارات مسجلة اليوم بعد."
                      : `لا توجد مواعيد أو زيارات مسجلة ليوم ${activeQueueDate}.`}
                  </td>
                </tr>
              ) : (
                visits.map((v) => {
                  const awaitingPay = v.status === "بانتظار الدفع";
                  return (
                    <tr
                      key={v.id}
                      className={
                        v.status === "داخل الفحص"
                          ? "bg-[#CCFBF1]/35"
                          : awaitingPay
                            ? "bg-amber-50/90"
                            : v.status === "غائب"
                              ? "bg-orange-50/60"
                              : "hover:bg-slate-50/80"
                      }
                    >
                      <td
                        data-label="الدور"
                        className="py-3 px-3 font-heading font-extrabold tabular-nums"
                      >
                        #{v.queueNumber}
                        {v.isUrgent && (
                          <span className="block text-[10px] text-rose-600 font-bold">
                            مستعجلة
                          </span>
                        )}
                        {v.isControl && !v.isUrgent && (
                          <span className="block text-[10px] text-blue-600 font-bold">
                            مراقبة
                          </span>
                        )}
                      </td>
                      <td data-label="المريض" className="py-3 px-3">
                        <strong className="font-bold text-[#0F172A] block">
                          {v.patientName}
                        </strong>
                        <span
                          dir="ltr"
                          className="text-xs text-[#475569] tabular-nums"
                        >
                          {v.patientPhone}
                        </span>
                        {v.patientPriorDebt > 0 && (
                          <span className="block text-[11px] font-bold text-rose-600">
                            دين سابق: {formatMoneyDZD(v.patientPriorDebt, currency)}
                          </span>
                        )}
                        {v.patientWithinControlWindow && (
                          <span className="block text-[11px] font-bold text-blue-700">
                            ضمن 15 يوم مراقبة
                          </span>
                        )}
                      </td>
                      <td
                        data-label="النوع والإجراءات"
                        className="py-3 px-3 text-xs"
                      >
                        <strong className="text-[#0F172A] block">
                          {v.visitTypeName}
                        </strong>
                        {v.services.length > 0 && (
                          <span className="text-[#475569]">
                            + {v.services.map((s) => s.serviceName).join("، ")}
                          </span>
                        )}
                        {v.complaint && (
                          <span className="block text-[#64748B] mt-0.5">
                            {v.complaint}
                          </span>
                        )}
                      </td>
                      <td
                        data-label="المبلغ"
                        className="py-3 px-3 text-xs tabular-nums"
                      >
                        {v.status === "غائب" ? (
                          <span className="text-orange-800 font-bold">
                            غائب (0 {currency})
                          </span>
                        ) : v.status === "في الانتظار" || v.status === "داخل الفحص" ? (
                          <span className="text-[#64748B] font-semibold">
                            يُحدّد عند الطبيب
                          </span>
                        ) : awaitingPay ? (
                          <div>
                            <div className="font-heading text-sm font-extrabold text-amber-900">
                              المطلوب: {formatMoneyDZD(v.totalAmount, currency)}
                            </div>
                            <span className="text-[11px] font-bold text-amber-700">
                              بانتظار التحصيل
                            </span>
                          </div>
                        ) : v.totalAmount === 0 ? (
                          <span className="text-emerald-700 font-extrabold">
                            مجاني (0 {currency})
                          </span>
                        ) : (
                          <>
                            <div className="font-bold text-[#0F172A]">
                              المطلوب: {formatMoneyDZD(v.totalAmount, currency)}
                            </div>
                            <div className="text-[#0F766E]">
                              المدفوع: {formatMoneyDZD(v.paidAmount, currency)}
                            </div>
                            {v.debtAmount > 0 ? (
                              <div className="text-rose-600 font-extrabold">
                                دين متبقٍ: {formatMoneyDZD(v.debtAmount, currency)}
                              </div>
                            ) : (
                              <div className="text-emerald-700 font-extrabold">
                                خالص ✓
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td data-label="الحالة" className="py-3 px-3">
                        <div className="space-y-1.5">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full border text-[11px] font-extrabold ${renderStatusBadge(
                              v.status
                            )}`}
                          >
                            {v.status}
                          </span>
                          {isSecretary && !isSelectedDayClosed && (
                            <select
                              value={v.status}
                              onChange={(e) =>
                                updateVisitStatus(
                                  v.id,
                                  e.target.value as QueueStatus
                                )
                              }
                              aria-label={`تغيير حالة ${v.patientName}`}
                              className="block w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-[#0F172A]"
                            >
                              <option value="في الانتظار">في الانتظار</option>
                              <option value="داخل الفحص">داخل الفحص</option>
                              <option value="بانتظار الدفع">بانتظار الدفع</option>
                              <option value="تم الفحص">تم الفحص</option>
                              <option value="غائب">غائب</option>
                              <option value="ملغى">ملغى</option>
                            </select>
                          )}
                        </div>
                      </td>
                      {isSecretary && (
                        <td data-label="إجراءات" className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {v.status === "في الانتظار" && !isSelectedDayClosed && (
                              <>
                                <button
                                  type="button"
                                  title="إدخال المريض مباشرة إلى غرفة الفحص"
                                  onClick={() => void handleEnterExamRoom(v)}
                                  className="px-2.5 py-1 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-[11px] font-extrabold cursor-pointer"
                                >
                                  إدخال للفحص
                                </button>
                                <button
                                  type="button"
                                  title="تقديم في الطابور"
                                  onClick={() => reorderVisit(v.id, "up")}
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  title="تأخير في الطابور"
                                  onClick={() => reorderVisit(v.id, "down")}
                                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  title="وضع في المقدمة"
                                  onClick={() => reorderVisit(v.id, "front")}
                                  className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer"
                                >
                                  أولاً
                                </button>
                                <button
                                  type="button"
                                  title="تحديد المريض كغائب"
                                  onClick={() => void handleMarkAbsent(v)}
                                  className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 text-[11px] font-bold cursor-pointer"
                                >
                                  غائب
                                </button>
                              </>
                            )}
                            {v.status === "غائب" && !isSelectedDayClosed && (
                              <button
                                type="button"
                                onClick={() => void handleRestoreToQueue(v)}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold cursor-pointer"
                              >
                                إعادة للطابور
                              </button>
                            )}
                            {awaitingPay && !isSelectedDayClosed && (
                              <button
                                type="button"
                                onClick={() => openCheckoutModal(v)}
                                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
                              >
                                تحصيل الدفع
                              </button>
                            )}
                            {(v.status === "تم الفحص" ||
                              v.status === "غائب" ||
                              v.status === "ملغى") && (
                              <button
                                type="button"
                                title={`إزالة من قائمة ${isViewingToday ? "اليوم" : `يوم ${activeQueueDate}`} (مع حفظ السجلات المالية)`}
                                onClick={() => void handleArchiveVisit(v)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-bold cursor-pointer"
                              >
                                × إزالة
                              </button>
                            )}
                            {!isSelectedDayClosed && v.status === "في الانتظار" && (
                              <button
                                type="button"
                                onClick={() => deleteVisit(v.id)}
                                className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                              >
                                حذف
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Secretary Checkout Payment Modal (Required Amount set by Doctor — Read-only!) */}
      {isSecretary && checkoutVisit && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCheckout}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200"
          >
            <div>
              <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
                تحصيل الدفع — {checkoutVisit.patientName}
              </h3>
              <p className="text-xs text-[#475569] mt-0.5">
                {checkoutVisit.visitTypeName}
                {checkoutVisit.services.length > 0 &&
                  ` + ${checkoutVisit.services.map((s) => s.serviceName).join(" + ")}`}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between">
              <span className="text-xs font-bold text-[#475569]">
                المبلغ المطلوب (حدّده الطبيب — غير قابل للتعديل)
              </span>
              <strong className="font-heading text-xl font-extrabold text-[#0F172A] tabular-nums">
                {formatMoneyDZD(checkoutVisit.debtAmount, currency)}
              </strong>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                المدفوع الآن ({currency})
              </label>
              <input
                type="number"
                required
                min={0}
                max={checkoutVisit.debtAmount}
                step={50}
                value={checkoutPaidInput}
                onChange={(e) => setCheckoutPaidInput(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 text-lg font-extrabold text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              />
            </div>

            <div
              className={`rounded-2xl border px-4 py-3 flex items-center justify-between ${
                checkoutRestVal > 0
                  ? "bg-rose-50 border-rose-300 text-rose-700"
                  : "bg-emerald-50 border-emerald-300 text-emerald-800"
              }`}
            >
              <span className="text-xs font-bold">
                {checkoutRestVal > 0
                  ? "الباقي / دين (يُرحّل تلقائياً إلى الديون)"
                  : "الحالة بعد التأكيد: مدفوع بالكامل"}
              </span>
              <strong className="font-heading text-lg font-extrabold tabular-nums">
                {formatMoneyDZD(checkoutRestVal, currency)}
              </strong>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                ملاحظة (اختياري)
              </label>
              <input
                type="text"
                value={checkoutNote}
                onChange={(e) => setCheckoutNote(e.target.value)}
                placeholder="مثال: دفع نقدي عند الخروج..."
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCheckoutVisit(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-sm font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={confirmingCheckout}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer"
              >
                {confirmingCheckout ? "جارٍ التأكيد..." : "تأكيد الدفع"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clear Finished Queue Confirmation Modal */}
      {showClearModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200">
            <h3 className="font-heading text-lg font-extrabold text-[#0F172A]">
              تفريغ الحالات المنتهية من قائمة {isViewingToday ? "اليوم" : `يوم ${activeQueueDate}`}
            </h3>
            <p className="text-sm text-[#334155] leading-relaxed">
              ستؤدي هذه العملية إلى إزالة{" "}
              <strong className="text-[#0F172A]">
                {finishedVisitsCount} حالة منتهية
              </strong>{" "}
              (<strong>تم الفحص</strong> و<strong>غائب</strong>) من قائمة طابور{" "}
              {isViewingToday ? "اليوم" : `يوم ${activeQueueDate}`} فقط.
            </p>
            <div className="rounded-2xl bg-[#CCFBF1]/60 border border-[#0D9488]/30 p-3 text-xs font-bold text-[#0F766E] leading-relaxed">
              ✓ تبقى جميع السجلات المالية والفواتير محفوظة بالكامل داخل «صندوق
              اليوم» و«المصاريف والأرباح الشهرية» دون أي حذف.
              <br />✓ لن تتأثر الحالات التي ما زالت «في الانتظار» أو «داخل الفحص»
              أو «بانتظار الدفع».
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={clearingQueue}
                onClick={() => setShowClearModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-sm font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={clearingQueue}
                onClick={() => void handleConfirmClearFinished()}
                className="px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-rose-600 disabled:opacity-60 text-white text-sm font-extrabold transition cursor-pointer"
              >
                {clearingQueue ? "جارٍ التفريغ..." : "نعم، تفريغ الآن"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
