"use client";

import React, { useCallback } from "react";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { VisitType } from "@/lib/types";
import { LUXURY_EASE } from "./MotionPrimitives";

interface TicketPreviewProps {
  serialNumber: string;
  queueNumber: number;
  patientName: string;
  patientPhone: string;
  visitType: VisitType;
  dateLabel: string;
  time: string;
  fee: number;
  isConfirmed: boolean;
}

export function TicketPreviewCard({
  serialNumber,
  queueNumber,
  patientName,
  patientPhone,
  visitType,
  dateLabel,
  time,
  fee,
  isConfirmed,
}: TicketPreviewProps) {
  const { clinicSettings } = useClinic();
  const handleDownloadTicket = useCallback(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 760;
    canvas.height = 460;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 760, 460);

    ctx.fillStyle = "#0F172A";
    ctx.fillRect(0, 0, 760, 108);

    ctx.fillStyle = "#0D9488";
    ctx.fillRect(0, 108, 760, 8);

    ctx.direction = "rtl";
    ctx.textAlign = "right";

    ctx.fillStyle = "#99F6E4";
    ctx.font = "bold 16px Tahoma, Arial, sans-serif";
    ctx.fillText("تذكرة حجز إلكترونية معتمدة", 720, 38);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 26px Tahoma, Arial, sans-serif";
    ctx.fillText(clinicSettings.clinicName, 720, 78);

    ctx.fillStyle = "#0D9488";
    ctx.beginPath();
    ctx.roundRect(40, 26, 130, 58, 12);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 24px Tahoma, Arial, sans-serif";
    ctx.fillText(`#${queueNumber}`, 105, 64);

    ctx.textAlign = "right";
    const drawField = (
      label: string,
      val: string,
      x: number,
      y: number,
      highlight = false
    ) => {
      ctx.fillStyle = "#64748B";
      ctx.font = "15px Tahoma, Arial, sans-serif";
      ctx.fillText(label, x, y);
      ctx.fillStyle = highlight ? "#0D9488" : "#0F172A";
      ctx.font = "bold 20px Tahoma, Arial, sans-serif";
      ctx.fillText(val, x, y + 30);
    };

    drawField("اسم المريض", patientName || "مريض العيادة", 720, 155);
    drawField("نوع الزيارة", visitType, 390, 155);
    drawField("التاريخ المحدد", dateLabel, 720, 235, true);
    drawField("الساعة", time || "—", 390, 235, true);
    drawField("رقم الهاتف", patientPhone || "—", 720, 315);
    drawField("قيمة الكشفية", `${fee} ${clinicSettings.currency}`, 390, 315);

    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(30, 376, 700, 62);
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "left";
    ctx.fillText(serialNumber, 55, 414);

    ctx.textAlign = "right";
    ctx.font = "bold 16px Tahoma, Arial, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("يرجى إبراز رقم التذكرة عند مكتب الاستقبال", 705, 414);

    const link = document.createElement("a");
    link.download = `${serialNumber}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [
    clinicSettings.clinicName,
    clinicSettings.currency,
    dateLabel,
    fee,
    patientName,
    patientPhone,
    queueNumber,
    serialNumber,
    time,
    visitType,
  ]);

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `✅ *تذكرة حجز موعد — ${clinicSettings.clinicName}*\n` +
      `━━━━━━━━━━━━━━\n` +
      `👤 المريض: ${patientName || "غير محدد"}\n` +
      `🩺 نوع الزيارة: ${visitType}\n` +
      `📅 التاريخ: ${dateLabel}\n` +
      `⏰ الساعة: ${time}\n` +
      `🔢 رقم الدور: #${queueNumber}\n` +
      `🔖 الرقم التسلسلي: ${serialNumber}\n` +
      `📍 العنوان: ${clinicSettings.address}`
  )}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.5, ease: LUXURY_EASE }}
      className="space-y-4"
    >
      <div className="glass-card-strong rounded-3xl overflow-hidden">
        {/* Luxury Ticket Header */}
        <div className="bg-gradient-to-l from-[#0F172A] via-[#132238] to-[#0F172A] text-white p-6 flex items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5EEAD4] mb-1">
              <span
                className={`w-2 h-2 rounded-full ${
                  isConfirmed ? "bg-[#14B8A6] animate-ping" : "bg-amber-300"
                }`}
                aria-hidden="true"
              />
              {isConfirmed ? "تذكرة حجز مؤكدة" : "معاينة حية لتذكرة الحجز"}
            </span>
            <h3 className="font-heading text-xl font-bold text-white">
              {clinicSettings.clinicName}
            </h3>
          </div>
          <div className="bg-[#0D9488] text-white px-4 py-2.5 rounded-2xl text-center shrink-0 shadow-sm">
            <span className="block text-[11px] opacity-90">رقم الدور</span>
            <strong className="font-heading text-2xl font-extrabold tabular-nums">
              #{queueNumber}
            </strong>
          </div>
        </div>

        <div className="h-1 bg-gradient-to-r from-[#0D9488] via-[#14B8A6] to-[#0F172A]" />

        <div className="p-6 space-y-5">
          <dl className="grid grid-cols-2 gap-4 pb-5 border-b border-dashed border-slate-200">
            <div>
              <dt className="text-xs text-[#475569]">اسم المريض</dt>
              <dd className="font-heading text-base font-bold text-[#0F172A] mt-0.5 truncate">
                {patientName || "بانتظار إدخال الاسم"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#475569]">نوع الزيارة</dt>
              <dd className="font-heading text-base font-bold text-[#0F172A] mt-0.5">
                {visitType}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#475569]">التاريخ المحدد</dt>
              <dd className="font-heading text-base font-bold text-[#0D9488] mt-0.5">
                {dateLabel}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#475569]">الساعة والكشفية</dt>
              <dd className="font-heading text-base font-bold text-[#0D9488] mt-0.5 tabular-nums">
                {time || "—"} • {fee} {clinicSettings.currency}
              </dd>
            </div>
          </dl>

          {/* Serial & QR Visual */}
          <div className="bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between gap-4">
            <div>
              <span className="text-xs text-[#475569] block">
                الرقم التسلسلي للحجز
              </span>
              <strong
                dir="ltr"
                className="font-heading text-lg font-extrabold text-[#0F172A] tabular-nums inline-block mt-0.5"
              >
                {serialNumber}
              </strong>
              <span className="block text-[11px] text-[#0D9488] font-medium mt-1">
                تذكير تلقائي قبل 24 ساعة وساعتين
              </span>
            </div>

            <div
              className="w-16 h-16 bg-white border border-slate-200 rounded-xl p-1.5 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <svg viewBox="0 0 36 36" className="w-full h-full fill-[#0F172A]">
                <path d="M2 2h10v10H2V2zm2 2v6h6V4H4zm2 2h2v2H6V6zm18-4h10v10H24V2zm2 2v6h6V4h-6zm2 2h2v2h-2V6zM2 24h10v10H2V24zm2 2v6h6v-6H4zm2 2h2v2H6v-2zm10-24h2v4h-2V4zm4 2h2v4h-2V6zm-4 6h4v2h-4v-2zm-2 4h6v2h-6v-2zm8-2h2v6h-2v-6zm4 4h6v2h-6v-2zm-10 4h4v4h-4v-4zm6 2h4v2h-4v-2zm4 4h6v6h-2v-4h-4v-2zm-10 4h2v4h-2v-4zm4 2h4v2h-4v-2z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <motion.button
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={handleDownloadTicket}
          className="inline-flex items-center justify-center gap-2 glass-card hover:bg-white text-[#0F172A] font-bold text-sm py-3.5 px-4 rounded-2xl transition-colors min-h-[48px] cursor-pointer"
        >
          <svg
            className="w-5 h-5 text-[#0D9488]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path
              d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>تحميل التذكرة (PNG)</span>
        </motion.button>

        <motion.a
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.98 }}
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm py-3.5 px-4 rounded-2xl transition-colors min-h-[48px] shadow-md"
        >
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path
              d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>مشاركة عبر واتساب</span>
        </motion.a>
      </div>
    </motion.div>
  );
}
