"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useClinic } from "@/lib/clinic-store";
import {
  getAvailablePreferredTimeSlots,
  getNowAlgiersDateAndMinutes,
} from "@/lib/seed-data";

const VISIT_REASONS = [
  "استشارة عامة",
  "الجراحة بالمنظار للركبة، الكتف والكاحل",
  "جراحة استبدال المفاصل للحوض، الركبة والكتف",
  "استعجالات جراحة العظام وعلاج الكسور بأحدث التقنيات",
  "طب وجراحة العمود الفقري / جراحة اليد والأعصاب بالمجهر",
  "علاج الروماتيزم وأمراض المفاصل",
  "العلاج بالبلازما الغنية بالصفائح الدموية (PRP)",
  "علاج الإصابات الرياضية",
  "علاج القدم السكري",
] as const;

function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function isFridayISO(dateISO: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false;
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 5;
}

function getDefaultOpenDateISO(now: Date = new Date()): string {
  const { dateISO: todayISO } = getNowAlgiersDateAndMinutes(now);
  const todayAvail = getAvailablePreferredTimeSlots(todayISO, now);
  let candidate =
    todayAvail.dayEnded || isFridayISO(todayISO)
      ? addDaysISO(todayISO, 1)
      : todayISO;
  if (isFridayISO(candidate)) {
    candidate = addDaysISO(candidate, 1);
  }
  return candidate;
}

function normalizeAlgerianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("213") && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith("00213") && digits.length === 14) {
    return `0${digits.slice(5)}`;
  }
  return digits;
}

export function QuickBookingCard({
  selectedReason,
  onReasonChange,
}: {
  selectedReason?: string;
  onReasonChange?: (reason: string) => void;
} = {}) {
  const {
    submitAppointmentRequest,
    openRequestModalWithConfirmation,
    serverDate,
  } = useClinic();

  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [internalReason, setInternalReason] = useState("");
  const visitReason =
    selectedReason !== undefined ? selectedReason : internalReason;
  const setVisitReason = (val: string) => {
    if (onReasonChange) {
      onReasonChange(val);
    } else {
      setInternalReason(val);
    }
  };
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(0);

  // Initialize default open date on client mount to avoid SSR/client timezone mismatch
  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      setNowTick(Date.now());
      setPreferredDate((prev) => prev || getDefaultOpenDateISO());
    }, 0);
    const interval = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  const fetchBookedSlots = useCallback(async (dateISO: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
      setBookedSlots([]);
      return;
    }
    setLoadingSlots(true);
    try {
      const res = await fetch(
        `/api/appointment-requests/booked-slots?date=${encodeURIComponent(dateISO)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setBookedSlots([]);
        return;
      }
      const json = (await res.json()) as {
        ok?: boolean;
        bookedSlots?: string[];
      };
      setBookedSlots(json.ok && Array.isArray(json.bookedSlots) ? json.bookedSlots : []);
    } catch {
      setBookedSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (!preferredDate) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void fetchBookedSlots(preferredDate);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [preferredDate, fetchBookedSlots]);

  const minDate = useMemo(() => {
    if (nowTick > 0) {
      return getNowAlgiersDateAndMinutes(new Date(nowTick)).dateISO;
    }
    return serverDate && /^\d{4}-\d{2}-\d{2}$/.test(serverDate)
      ? serverDate
      : undefined;
  }, [nowTick, serverDate]);

  const availability = useMemo(() => {
    const refNow = nowTick > 0 ? new Date(nowTick) : new Date();
    return getAvailablePreferredTimeSlots(preferredDate, refNow);
  }, [preferredDate, nowTick]);

  const isSelectedFriday = isFridayISO(preferredDate);
  const bookedSet = useMemo(() => new Set(bookedSlots), [bookedSlots]);

  const freeSlotsCount = useMemo(
    () =>
      isSelectedFriday
        ? 0
        : availability.slots.filter((s) => !bookedSet.has(s.value)).length,
    [availability.slots, bookedSet, isSelectedFriday]
  );

  const effectiveTime = useMemo(() => {
    if (!preferredTime || isSelectedFriday) return "";
    if (bookedSet.has(preferredTime)) return "";
    return availability.slots.some((s) => s.value === preferredTime)
      ? preferredTime
      : "";
  }, [preferredTime, availability.slots, bookedSet, isSelectedFriday]);

  const cannotBookDate =
    availability.isPastDay ||
    isSelectedFriday ||
    (availability.isToday && availability.dayEnded) ||
    (!loadingSlots &&
      Boolean(preferredDate) &&
      availability.slots.length > 0 &&
      freeSlotsCount === 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = patientName.trim();
    const trimmedPhone = phone.trim();
    const normalizedPhone = normalizeAlgerianPhone(trimmedPhone);

    if (trimmedName.length < 2) {
      setErrorMsg("يرجى إدخال الاسم الكامل.");
      return;
    }
    if (!/^0[567]\d{8}$/.test(normalizedPhone)) {
      setErrorMsg(
        "يرجى إدخال رقم هاتف جزائري صحيح (10 أرقام يبدأ بـ 05 أو 06 أو 07)."
      );
      return;
    }
    if (!preferredDate) {
      setErrorMsg("يرجى اختيار اليوم المناسب للموعد.");
      return;
    }
    if (isFridayISO(preferredDate)) {
      setErrorMsg("يوم الجمعة عطلة رسمية، يرجى اختيار يوم آخر.");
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
      !effectiveTime ||
      !freshAvailability.slots.some((s) => s.value === effectiveTime)
    ) {
      setPreferredTime("");
      setErrorMsg("يرجى اختيار ساعة متاحة من القائمة.");
      return;
    }
    if (bookedSet.has(effectiveTime)) {
      setPreferredTime("");
      setErrorMsg("هذه الساعة محجوزة مسبقاً، يرجى اختيار ساعة أخرى.");
      return;
    }

    setSubmitting(true);
    const res = await submitAppointmentRequest({
      patientName: trimmedName,
      phone: trimmedPhone,
      preferredDate,
      preferredTime: effectiveTime,
      notes: visitReason.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "تعذر تأكيد الموعد، يرجى المحاولة مجدداً.");
      void fetchBookedSlots(preferredDate);
      return;
    }

    const confirmedPayload = {
      patientName: trimmedName,
      phone: trimmedPhone,
      preferredDate,
      preferredTime: effectiveTime,
    };

    // Reset quick-booking fields and refresh booked slots immediately
    setPatientName("");
    setPhone("");
    setPreferredTime("");
    setVisitReason("");
    setErrorMsg(null);
    void fetchBookedSlots(preferredDate);

    // Reuse the exact existing confirmation modal
    openRequestModalWithConfirmation(confirmedPayload);
  };

  return (
    <div
      id="quick-booking"
      className="w-full rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200/85 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] p-5 sm:p-6 space-y-4"
    >
      {/* Compact Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/75">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" />
            </svg>
          </span>
          <div>
            <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#0F172A] leading-tight">
              حجز موعد سريع
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              اختر اليوم والساعة وتأكد موعدك في ثوانٍ
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700"
          >
            {errorMsg}
          </div>
        )}

        {/* Name & Algerian Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="qb-name"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              الاسم الكامل <span className="text-rose-500">*</span>
            </label>
            <input
              id="qb-name"
              type="text"
              required
              autoComplete="name"
              value={patientName}
              onChange={(e) => {
                setPatientName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="مثال: محمد بن علي"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
            />
          </div>

          <div>
            <label
              htmlFor="qb-phone"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              رقم الهاتف <span className="text-rose-500">*</span>
            </label>
            <input
              id="qb-phone"
              type="tel"
              dir="ltr"
              required
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="05 / 06 / 07 XX XX XX XX"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] text-left tabular-nums focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
            />
          </div>
        </div>

        {/* Date & Optional Visit Reason */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="qb-date"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              اليوم <span className="text-rose-500">*</span>
            </label>
            <input
              id="qb-date"
              type="date"
              required
              min={minDate}
              value={preferredDate}
              onChange={(e) => {
                const nextDate = e.target.value;
                setPreferredDate(nextDate);
                setPreferredTime("");
                setNowTick(Date.now());
                setErrorMsg(null);
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] tabular-nums focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
            />
          </div>

          <div>
            <label
              htmlFor="qb-reason"
              className="block text-xs font-bold text-[#334155] mb-1"
            >
              سبب الزيارة{" "}
              <span className="text-slate-400 font-normal">(اختياري)</span>
            </label>
            <select
              id="qb-reason"
              value={visitReason}
              onChange={(e) => setVisitReason(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer"
            >
              <option value="">نوع الاستشارة (اختياري)</option>
              {VISIT_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Compact Time-Slot Selector Grid (09:00 – 17:30, lunch break 12:30–13:30 excluded => 15 balanced slots) */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#334155]">
                الساعة المتاحة <span className="text-rose-500">*</span>
              </span>
              <span className="text-[10px] font-medium text-[#64748B]">
                (استراحة الغداء 12:30–13:30)
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-[10px] font-semibold text-[#64748B]">
              {loadingSlots && (
                <span className="text-[#0D9488]">جارٍ التحديث...</span>
              )}
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                متاح
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-300" />
                محجوز
              </span>
            </div>
          </div>

          {availability.isPastDay ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5 text-xs font-bold text-rose-700 text-center">
              لا يمكن اختيار يوم قد مضى، يرجى اختيار اليوم أو يوم قادم.
            </div>
          ) : isSelectedFriday ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs font-bold text-amber-800 text-center">
              يوم الجمعة عطلة رسمية (مغلق)، يرجى اختيار يوم آخر.
            </div>
          ) : availability.isToday && availability.dayEnded ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs font-bold text-amber-800 text-center">
              انتهت أوقات الحجز لهذا اليوم، يرجى اختيار يوم آخر.
            </div>
          ) : (
            <div
              role="radiogroup"
              aria-label="اختيار الساعة المفضلة للموعد"
              className="grid grid-cols-3 sm:grid-cols-5 gap-1.5"
            >
              {availability.slots.map((slot) => {
                const isBooked = bookedSet.has(slot.value);
                const isSelected = effectiveTime === slot.value;
                return (
                  <button
                    key={slot.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={
                      isBooked
                        ? `${slot.value} (محجوز)`
                        : `اختيار الساعة ${slot.value}`
                    }
                    title={isBooked ? "محجوز مسبقاً" : slot.label}
                    disabled={isBooked}
                    onClick={() => {
                      setPreferredTime(slot.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    dir="ltr"
                    className={`min-h-[36px] rounded-xl border text-xs font-bold tabular-nums transition-all ${
                      isBooked
                        ? "bg-slate-100/90 text-slate-400 border-slate-200/70 line-through cursor-not-allowed"
                        : isSelected
                          ? "bg-[#0D9488] text-white border-[#0D9488] shadow-sm shadow-[#0D9488]/25 scale-[1.02] cursor-pointer"
                          : "bg-slate-50/70 text-[#0F172A] border-slate-200 hover:border-[#0D9488] hover:bg-[#CCFBF1]/40 hover:text-[#0F766E] cursor-pointer"
                    }`}
                  >
                    {slot.value}
                  </button>
                );
              })}
            </div>
          )}

          {!loadingSlots &&
            !availability.isPastDay &&
            !isSelectedFriday &&
            !(availability.isToday && availability.dayEnded) &&
            availability.slots.length > 0 &&
            freeSlotsCount === 0 && (
              <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
                جميع المواعيد المتبقية لهذا اليوم محجوزة، يرجى اختيار يوم آخر.
              </p>
            )}
        </div>

        {/* Full-width Primary Charcoal Button */}
        <button
          type="submit"
          disabled={submitting || cannotBookDate}
          className="w-full min-h-[48px] rounded-2xl bg-[#0F172A] hover:bg-[#0D9488] disabled:opacity-55 disabled:cursor-not-allowed text-white font-heading text-sm sm:text-base font-bold py-3 transition-colors shadow-[0_10px_24px_-10px_rgba(15,23,42,0.45)] cursor-pointer"
        >
          {submitting ? "جارٍ تأكيد الموعد..." : "تأكيد الموعد الآن"}
        </button>

        <p className="text-[11px] text-[#64748B] text-center leading-relaxed">
          ملاحظة: قد يُلغى الموعد غير المؤكد في حال عدم الحضور في الوقت المحدد،
          ويمكنك تتبّع دورك وحالة موعدك في أي وقت باستخدام رقم هاتفك.
        </p>
      </form>
    </div>
  );
}
