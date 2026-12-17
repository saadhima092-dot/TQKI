"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { BoneIcon } from "./OrthoIcons";
import { LUXURY_EASE } from "./MotionPrimitives";

export function PatientNavbar() {
  const pathname = usePathname();
  const { clinicSettings } = useClinic();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "الرئيسية", match: pathname === "/" },
    { href: "/#specialties", label: "التخصصات", match: false },
    { href: "/#booking", label: "الحجز الذكي", match: false },
    {
      href: "/my-appointments",
      label: "مواعيدي والطابور",
      match: pathname === "/my-appointments",
    },
    {
      href: "/dashboard",
      label: "لوحة الطبيب والسكرتير",
      match: pathname?.startsWith("/dashboard"),
    },
  ];

  return (
    <header className="no-print sticky top-0 z-40 w-full px-3 sm:px-6 pt-3">
      <div className="max-w-7xl mx-auto rounded-2xl bg-white/80 backdrop-blur-xl border border-slate-200/80 shadow-[0_8px_32px_-12px_rgba(15,23,42,0.09)] px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-3 group shrink-0"
          aria-label="العودة إلى الصفحة الرئيسية لعيادة د. طارق المنصور"
        >
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#0D9488] text-white flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
            <BoneIcon className="w-5 h-5" />
          </span>
          <span className="flex flex-col">
            <strong className="font-heading text-sm sm:text-base font-bold leading-tight text-[#0F172A]">
              عيادة {clinicSettings.doctorName}
            </strong>
            <span className="text-[11px] font-medium text-[#475569]">
              طب وجراحة العظام والمفاصل والكسور
            </span>
          </span>
        </Link>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-full border border-slate-200/70"
        >
          {navLinks.map((item) => (
            <Link
              key={item.href + item.label}
              href={item.href}
              aria-current={item.match ? "page" : undefined}
              className={`relative px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                item.match
                  ? "bg-[#0F172A] text-white shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={`tel:${clinicSettings.emergencyPhone}`}
            className="hidden sm:inline-flex items-center gap-2 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-xs font-bold px-3.5 py-2 rounded-xl transition-colors min-h-[40px]"
          >
            <span
              className="w-2 h-2 rounded-full bg-[#DC2626] animate-ping"
              aria-hidden="true"
            />
            <span>طوارئ الكسور</span>
            <span dir="ltr" className="tabular-nums font-extrabold">
              {clinicSettings.emergencyPhone}
            </span>
          </a>

          <Link
            href="/#booking"
            className="inline-flex items-center justify-center bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-xl transition-all shadow-sm hover:shadow min-h-[40px]"
          >
            احجز موعدك
          </Link>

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
            <a
              href={`tel:${clinicSettings.emergencyPhone}`}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#DC2626] text-white text-sm font-bold"
            >
              <span>خط طوارئ الكسور المباشر</span>
              <span dir="ltr" className="tabular-nums">
                {clinicSettings.emergencyPhone}
              </span>
            </a>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
