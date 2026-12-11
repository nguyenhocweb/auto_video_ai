"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaArrowLeft, FaBars, FaFacebook, FaTimes } from "react-icons/fa";
import { SiTiktok } from "react-icons/si";

interface PublicNavbarProps {
  showBackToHome?: boolean;
}

export const PublicNavbar: React.FC<PublicNavbarProps> = ({ showBackToHome = false }) => {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Trang chủ" },
    { href: "/connect/facebook", label: "Kết nối Facebook", icon: FaFacebook },
    { href: "/connect/tiktok", label: "Kết nối TikTok", icon: SiTiktok },
    { href: "/privacy", label: "Quyền riêng tư" },
    { href: "/terms", label: "Điều khoản" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FAF9F5]/95 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {showBackToHome && (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-100 hover:text-stone-900 transition-colors shrink-0"
            >
              <FaArrowLeft className="text-[11px]" />
              <span>Quay lại Trang chủ</span>
            </Link>
          )}

          <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
            <img
              src="/gn-logo.png"
              alt="GN Social Studio"
              className="w-9 h-9 rounded-xl object-cover border border-stone-300/70 shrink-0"
            />
            <div className="leading-tight min-w-0">
              <span className="block text-sm font-bold text-stone-900 tracking-tight truncate group-hover:text-[#8C6324] transition-colors">
                GN Social Studio
              </span>
              <span className="block text-[11px] text-stone-500 truncate">
                Quản lý &amp; Kết nối Kênh
              </span>
            </div>
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-stone-900 text-stone-50"
                    : "text-stone-600 hover:text-stone-900 hover:bg-stone-200/60"
                }`}
              >
                {Icon && <Icon className="text-[12px]" />}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-semibold text-stone-700 hover:text-stone-900 border border-stone-300/80 bg-white hover:bg-stone-100 transition-colors"
          >
            Đăng nhập
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Mở menu điều hướng"
            className="md:hidden w-9 h-9 rounded-lg border border-stone-200 bg-white flex items-center justify-center text-stone-700 hover:bg-stone-100"
          >
            {mobileMenuOpen ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1">
          {navLinks.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-xs font-semibold ${
                  isActive ? "bg-stone-900 text-white" : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/login"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-xs font-semibold text-stone-700 hover:bg-stone-100 border-t border-stone-100 mt-1 pt-2"
          >
            Đăng nhập nội bộ
          </Link>
        </div>
      )}
    </header>
  );
};
