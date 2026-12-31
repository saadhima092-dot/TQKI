"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import {
  getClinicStatusMeta,
  getEffectiveClinicStatus,
} from "@/lib/seed-data";
import { LUXURY_EASE } from "./MotionPrimitives";

export function PatientNavbar() {
  const pathname = usePathname();
  const { clinicSettings, queueMetrics, openRequestModal } = useClinic();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [statusTick, setStatusTick] = useState<number>(0);

  useEffect(() => {
    const t0 = window.setTimeout(() => setStatusTick(Date.now()), 0);
    const interval = window.setInterval(() => setStatusTick(Date.now()), 60000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(interval);
    };
  }, []);

  const effectiveStatus =
    statusTick > 0
      ? getEffectiveClinicStatus(queueMetrics.clinicStatus, new Date(statusTick))
      : queueMetrics.clinicStatus;
  const statusMeta = getClinicStatusMeta(effectiveStatus);
  const telHref = `tel:${clinicSettings.phone.replace(/\s+/g, "")}`;
  const landlineHref = `tel:${clinicSettings.landline.replace(/\s+/g, "")}`;

  const navLinks = [
    { href: "/", label: "الرئيسية", match: pathname === "/" },
    { href: "/#specialties", label: "التخصصات", match: false },
    {
      href: "/my-appointments",
      label: "تتبع حالة الموعد",
      match: pathname === "/my-appointments",
    },
    { href: "/#contact", label: "التواصل والموقع", match: false },
  ];

  return (
    <header className="no-print sticky top-0 z-40 w-full px-3 sm:px-6 pt-3">
      <div className="max-w-7xl mx-auto rounded-2xl bg-white/85 backdrop-blur-xl border border-slate-200/80 shadow-[0_8px_32px_-12px_rgba(15,23,42,0.09)] px-3.5 sm:px-5 lg:px-6 py-3 flex items-center justify-between gap-2.5 lg:gap-3">
        <Link
          href="/"
          className="flex items-center gap-3 group shrink-0 py-0.5"
          aria-label="العودة إلى أعلى الصفحة الرئيسية لعيادة د. عمار فلاح"
          onClick={() => {
            if (pathname === "/") {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
        >
          <span className="inline-flex items-center justify-center rounded-xl bg-white p-1 shrink-0">
            <img
              src="/images/logo.webp"
              alt="Dr. Fellah Amar — Chirurgie orthopédique"
              width={420}
              height={195}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="block h-10 sm:h-11 w-auto max-w-[140px] sm:max-w-none object-contain transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </span>
          <span className="hidden xl:flex flex-col border-r border-slate-200 pr-3">
            <strong className="font-heading text-sm font-bold leading-tight text-[#0F172A]">
              عيادة {clinicSettings.doctorName}
            </strong>
            <span className="text-[11px] font-medium text-[#475569]">
              طب وجراحة العظام والجراحة بالمنظار
            </span>
          </span>
        </Link>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex items-center gap-1 bg-slate-100/80 p-1 rounded-full border border-slate-200/70 shrink-0"
        >
          {navLinks.map((item) => (
            <Link
              key={item.href + item.label}
              href={item.href}
              aria-current={item.match ? "page" : undefined}
              className={`relative px-3 xl:px-4 py-1.5 rounded-full text-xs xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                item.match
                  ? "bg-[#0F172A] text-white shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
          <span
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 ${statusMeta.badgeClass}`}
          >
            <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.shortLabel}
          </span>

          <button
            type="button"
            onClick={openRequestModal}
            className="hidden sm:inline-flex items-center gap-1.5 bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs xl:text-sm font-bold px-3 xl:px-3.5 py-2 rounded-xl transition-colors shadow-sm min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
          >
            <svg
              className="w-4 h-4 text-[#2DD4BF]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
            </svg>
            <span>طلب موعد</span>
          </button>

          <a
            href={telHref}
            className="inline-flex items-center gap-2 bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-xl transition-colors shadow-sm min-h-[40px]"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path
                d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span dir="ltr" className="tabular-nums hidden sm:inline">
              {clinicSettings.phone}
            </span>
            <span className="sm:hidden">اتصل</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            aria-label="فتح قائمة التنقل"
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] cursor-pointer"
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              {mobileOpen ? (
                <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-nav-panel"
            aria-label="قائمة الهاتف"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24, ease: LUXURY_EASE }}
            className="lg:hidden max-w-7xl mx-auto mt-2 rounded-2xl glass-card-strong p-3 space-y-1.5"
          >
            {navLinks.map((item) => (
              <Link
                key={item.href + item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={item.match ? "page" : undefined}
                className={`block px-4 py-3 rounded-xl text-sm font-bold ${
                  item.match
                    ? "bg-[#0F172A] text-white"
                    : "text-[#0F172A] hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openRequestModal();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0F172A] text-white text-sm font-bold cursor-pointer"
            >
              <svg
                className="w-4 h-4 text-[#2DD4BF]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
              </svg>
              <span>طلب موعد (Demande de RDV)</span>
            </button>
            <a
              href={telHref}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#0D9488] text-white text-sm font-bold"
            >
              <span>الهاتف المحمول</span>
              <span dir="ltr" className="tabular-nums">
                {clinicSettings.phone}
              </span>
            </a>
            {clinicSettings.landline &&
              clinicSettings.landline !== clinicSettings.phone && (
                <a
                  href={landlineHref}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-100 text-[#0F172A] text-sm font-bold"
                >
                  <span>الهاتف الثابت (الفيكس)</span>
                  <span dir="ltr" className="tabular-nums">
                    {clinicSettings.landline}
                  </span>
                </a>
              )}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
