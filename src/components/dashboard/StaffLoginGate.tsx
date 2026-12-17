"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useClinic } from "@/lib/clinic-store";
import { CLINIC_INFO } from "@/lib/seed-data";
import { BoneIcon } from "../OrthoIcons";
import { LUXURY_EASE } from "../MotionPrimitives";

export function StaffLoginGate() {
  const { signInStaff } = useClinic();
  const [email, setEmail] = useState("doctor@ortho-clinic.sa");
  const [password, setPassword] = useState("Doctor@2026");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signInStaff(email, password);
      if (!res.ok) {
        setError(res.error ?? "تعذر تسجيل الدخول.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <header className="px-4 sm:px-6 pt-3">
        <div className="max-w-7xl mx-auto rounded-2xl glass-card-strong px-5 py-3.5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#0D9488] text-white flex items-center justify-center">
              <BoneIcon className="w-5 h-5" />
            </span>
            <div>
              <strong className="font-heading text-sm sm:text-base font-bold text-[#0F172A] block">
                {CLINIC_INFO.clinicName}
              </strong>
              <span className="text-[11px] text-[#475569]">
                بوابة الدخول الآمن للطاقم الطبي والإداري
              </span>
            </div>
          </Link>
          <Link
            href="/"
            className="text-xs sm:text-sm font-bold text-[#0D9488] hover:underline"
          >
            العودة لموقع المريض ←
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: LUXURY_EASE }}
          className="w-full max-w-md glass-card-strong rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-[#CCFBF1] text-[#0F766E] text-xs font-bold mb-2">
              نظام الصلاحيات المزدوج
            </span>
            <h1 className="font-heading text-2xl font-bold text-[#0F172A]">
              تسجيل دخول الطبيب والسكرتير
            </h1>
            <p className="text-sm text-[#475569] mt-1">
              اختر نوع الحساب أو أدخل بيانات الاعتماد للوصول إلى لوحة إدارة
              العيادة.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEmail("doctor@ortho-clinic.sa");
                setPassword("Doctor@2026");
                setError("");
              }}
              className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer ${
                email === "doctor@ortho-clinic.sa"
                  ? "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
                  : "bg-white/80 text-[#0F172A] border-slate-200 hover:border-[#0D9488]"
              }`}
            >
              <strong className="font-heading text-xs sm:text-sm block">
                حساب الطبيب
              </strong>
              <span
                className={`text-[11px] ${
                  email === "doctor@ortho-clinic.sa"
                    ? "text-[#5EEAD4]"
                    : "text-[#475569]"
                }`}
              >
                صلاحية كاملة + المالية
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEmail("reception@ortho-clinic.sa");
                setPassword("Staff@2026");
                setError("");
              }}
              className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer ${
                email === "reception@ortho-clinic.sa"
                  ? "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
                  : "bg-white/80 text-[#0F172A] border-slate-200 hover:border-[#0D9488]"
              }`}
            >
              <strong className="font-heading text-xs sm:text-sm block">
                حساب السكرتير
              </strong>
              <span
                className={`text-[11px] ${
                  email === "reception@ortho-clinic.sa"
                    ? "text-[#5EEAD4]"
                    : "text-[#475569]"
                }`}
              >
                الاستقبال والتحصيل
              </span>
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="staff-email"
                className="block text-sm font-bold text-[#0F172A] mb-1.5"
              >
                البريد الإلكتروني المهني
              </label>
              <input
                id="staff-email"
                name="email"
                type="email"
                required
                dir="ltr"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white text-left text-[#0F172A]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="staff-password"
                  className="text-sm font-bold text-[#0F172A]"
                >
                  كلمة المرور
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((s) => !s)}
                  className="text-xs font-bold text-[#0D9488] hover:underline cursor-pointer"
                >
                  {showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                </button>
              </div>
              <input
                id="staff-password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-200 bg-white text-left text-[#0F172A]"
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

            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.985 }}
              type="submit"
              disabled={loading}
              className="w-full min-h-[50px] rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-heading text-base font-bold transition-colors shadow-md cursor-pointer"
            >
              {loading ? "جارٍ التحقق من الصلاحيات..." : "دخول إلى لوحة الإدارة"}
            </motion.button>
          </form>
        </motion.div>
      </main>

      <footer className="py-4 text-center text-xs text-[#475569]">
        نظام إدارة عيادة العظام والكسور — تشفير وحماية صلاحيات الطاقم الطبي
      </footer>
    </div>
  );
}
