"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { DEFAULT_CLINIC_SETTINGS } from "@/lib/seed-data";
import { LUXURY_EASE } from "../MotionPrimitives";

export function StaffLoginGate() {
  const { signInStaff, clinicSettings } = useClinic();
  const [mode, setMode] = useState<"password" | "pin">("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signInStaff({ mode, username, password, pin });
      if (!res.ok) {
        setError(res.error ?? "تعذر تسجيل الدخول.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F8FAFC]">
      <header className="px-4 sm:px-6 pt-3">
        <div className="max-w-7xl mx-auto rounded-2xl glass-card-strong px-5 py-3.5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/images/logo.webp"
              alt="Dr. Fellah Amar — Chirurgie orthopédique"
              width={420}
              height={195}
              loading="eager"
              decoding="async"
              className="h-10 sm:h-11 w-auto object-contain shrink-0"
            />
            <div className="hidden sm:block border-r border-slate-200 pr-3">
              <strong className="font-heading text-sm font-bold text-[#0F172A] block">
                {clinicSettings.clinicName || DEFAULT_CLINIC_SETTINGS.clinicName}
              </strong>
              <span className="text-[11px] text-[#475569]">
                بوابة الإدارة المحمية — نظام تسيير الطابور والصندوق اليومي
              </span>
            </div>
          </Link>
          <Link
            href="/"
            className="text-xs sm:text-sm font-bold text-[#0D9488] hover:underline"
          >
            العودة إلى الموقع الرئيسي ←
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: LUXURY_EASE }}
          className="w-full max-w-md glass-card-strong rounded-3xl p-6 sm:p-8 space-y-5"
        >
          <div className="space-y-3 text-center">
            <div className="flex justify-center pb-1">
              <img
                src="/images/logo.webp"
                alt="Dr. Fellah Amar — Chirurgie orthopédique"
                width={420}
                height={195}
                loading="eager"
                decoding="async"
                className="h-16 sm:h-20 w-auto object-contain mx-auto"
              />
            </div>
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold mb-2">
                بوابة الإدارة والطاقم الطبي
              </span>
              <h1 className="font-heading text-2xl font-extrabold text-[#0F172A]">
                تسجيل دخول الإدارة
              </h1>
              <p className="text-sm text-[#475569] mt-1">
                سجّل الدخول بحساب الطبيب أو السكرتيرة باستخدام كلمة المرور أو رمز
                PIN.
              </p>
            </div>
          </div>

          {/* Login mode switch */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setPin("");
                setError("");
              }}
              className={`py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                mode === "password"
                  ? "bg-[#0F172A] text-white shadow-xs"
                  : "text-[#475569]"
              }`}
            >
              كلمة المرور
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("pin");
                setPassword("");
                setError("");
              }}
              className={`py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                mode === "pin"
                  ? "bg-[#0F172A] text-white shadow-xs"
                  : "text-[#475569]"
              }`}
            >
              رمز PIN السريع
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-bold text-[#0F172A] mb-1.5"
              >
                اسم المستخدم
              </label>
              <input
                id="login-username"
                type="text"
                required
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
                placeholder="أدخل اسم المستخدم"
                className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-300 bg-white text-left text-[#0F172A] font-semibold"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-secret"
                  className="text-sm font-bold text-[#0F172A]"
                >
                  {mode === "password" ? "كلمة المرور" : "رمز PIN (4 أرقام)"}
                </label>
                <button
                  type="button"
                  onClick={() => setShowSecret((s) => !s)}
                  className="text-xs font-bold text-[#0D9488] hover:underline cursor-pointer"
                >
                  {showSecret ? "إخفاء" : "إظهار"}
                </button>
              </div>
              <input
                id="login-secret"
                type={showSecret ? "text" : "password"}
                required
                dir="ltr"
                inputMode={mode === "pin" ? "numeric" : "text"}
                value={mode === "password" ? password : pin}
                onChange={(e) =>
                  mode === "password"
                    ? setPassword(e.target.value)
                    : setPin(e.target.value)
                }
                placeholder={
                  mode === "password" ? "أدخل كلمة المرور" : "أدخل رمز PIN"
                }
                autoComplete="new-password"
                className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-300 bg-white text-left text-[#0F172A] font-semibold tabular-nums"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-bold"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[50px] rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-base font-bold transition-colors shadow-md cursor-pointer"
            >
              {loading ? "جارٍ التحقق..." : "دخول إلى لوحة الإدارة"}
            </button>
          </form>
        </motion.div>
      </main>

      <footer className="py-4 text-center text-xs text-[#475569]">
        عيادة د. عمار فلاح لطب العظام — بوابة الإدارة والطاقم الطبي
      </footer>
    </div>
  );
}
