"use client";

import React, { useState } from "react";
import {
  FaArrowRight,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaKey,
  FaLock,
  FaShieldAlt,
  FaSpinner,
} from "react-icons/fa";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { usePublicLang } from "@/src/features/shared/social-connect/context/public-lang.context";
import { PublicNavbar } from "@/src/features/shared/social-connect/component/PublicNavbar";
import { PublicFooter } from "@/src/features/shared/social-connect/component/PublicFooter";

export default function LoginPage() {
  const { login } = useAuth();
  const { lang } = usePublicLang();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEn = lang === "en";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setIsSubmitting(true);
    await login(email.trim(), password);
    setIsSubmitting(false);
  };

  const handleFillTestAccount = () => {
    setEmail("videotest@gmail.com");
    setPassword("Matkhauvideo");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-900">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <img
              src="/gn-logo.png"
              alt="GN Social Studio"
              className="w-14 h-14 rounded-2xl object-cover border border-stone-300/80 mx-auto"
            />
            <h1 className="text-2xl font-extrabold text-stone-900 tracking-tight">
              GN Social Studio
            </h1>
            <p className="text-xs text-stone-600">
              {isEn
                ? "Sign in to access Facebook Page & TikTok Channel Management"
                : "Đăng nhập để mở khóa quản lý kênh Facebook và TikTok"}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 shadow-sm space-y-5">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {isEn ? "Account Sign In" : "Đăng nhập tài khoản"}
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                {isEn
                  ? "Enter your account email and password to continue"
                  : "Nhập email và mật khẩu để truy cập quản lý kênh"}
              </p>
            </div>

            <div className="rounded-xl bg-[#FAF9F5] border border-stone-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5 text-stone-700">
                <p className="font-bold text-stone-900 flex items-center gap-1.5">
                  <FaKey className="text-[#8C6324] text-[11px]" />
                  <span>{isEn ? "Test Login Credentials" : "Tài khoản test kiểm duyệt"}</span>
                </p>
                <p>
                  Email: <code className="font-mono font-bold text-stone-900">videotest@gmail.com</code> &bull;{" "}
                  {isEn ? "Password:" : "Mật khẩu:"}{" "}
                  <code className="font-mono font-bold text-stone-900">Matkhauvideo</code>
                </p>
              </div>
              <button
                type="button"
                onClick={handleFillTestAccount}
                className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-stone-900 text-white hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
              >
                {isEn ? "Fill test login" : "Điền tài khoản test"}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  {isEn ? "Email / Account" : "Email / Tài khoản"}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400 text-xs">
                    <FaEnvelope />
                  </div>
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="videotest@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  {isEn ? "Password" : "Mật khẩu"}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400 text-xs">
                    <FaLock />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-700 text-xs cursor-pointer"
                  >
                    {showPassword ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !email.trim() || !password}
                className="w-full py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <FaSpinner className="animate-spin text-sm" />
                    <span>{isEn ? "Signing in..." : "Đang xác thực..."}</span>
                  </>
                ) : (
                  <>
                    <span>{isEn ? "Sign In" : "Đăng nhập"}</span>
                    <FaArrowRight className="text-xs" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <FaShieldAlt className="text-[#8C6324]" />
                <span>{isEn ? "JWT Session Security" : "Xác thực phiên bảo mật"}</span>
              </span>
              <span>st1vannguyen@gmail.com</span>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
