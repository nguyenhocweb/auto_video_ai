"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FaLock, FaSpinner } from "react-icons/fa";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { usePublicLang } from "../context/public-lang.context";
import { PublicNavbar } from "./PublicNavbar";
import { PublicFooter } from "./PublicFooter";

interface SocialLoginGateProps {
  redirectTo: "/connect/facebook" | "/connect/tiktok";
  children: React.ReactNode;
}

export const SocialLoginGate: React.FC<SocialLoginGateProps> = ({
  redirectTo,
  children,
}) => {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const { lang } = usePublicLang();
  const isEn = lang === "en";
  const loginHref = `/login?next=${encodeURIComponent(redirectTo)}`;

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(loginHref);
    }
  }, [isLoading, isAuthenticated, loginHref, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-900">
        <PublicNavbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <FaSpinner className="animate-spin text-2xl text-stone-800" />
            <p className="text-xs font-semibold text-stone-500">
              {isEn ? "Checking account session..." : "Đang kiểm tra phiên đăng nhập..."}
            </p>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-900">
        <PublicNavbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-stone-200/90 p-8 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-[#8C6324] flex items-center justify-center text-xl mx-auto">
              <FaLock />
            </div>
            <h2 className="text-base font-bold text-stone-900">
              {isEn
                ? "Sign in required to manage social channels"
                : "Vui lòng đăng nhập để quản lý kênh mạng xã hội"}
            </h2>
            <p className="text-xs text-stone-500 leading-relaxed">
              {isEn
                ? "Facebook Page and TikTok channel connection features are unlocked once you sign in."
                : "Hai chức năng kết nối và quản lý kênh Facebook & TikTok sẽ hiển thị ngay sau khi bạn đăng nhập."}
            </p>
            <Link
              href={loginHref}
              className="inline-flex w-full items-center justify-center py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs transition-colors"
            >
              {isEn ? "Go to Sign In" : "Đi đến trang Đăng nhập"}
            </Link>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return <>{children}</>;
};
