"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FaBars,
  FaFacebook,
  FaGlobe,
  FaSignInAlt,
  FaSignOutAlt,
  FaTimes,
  FaUserCircle,
} from "react-icons/fa";
import { SiTiktok } from "react-icons/si";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { PublicLang, usePublicLang } from "../context/public-lang.context";
import { commonCopy } from "../i18n/common.i18n";

export const PublicNavbar: React.FC = () => {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const { lang, setLang } = usePublicLang();
  const t = commonCopy[lang];

  const navLinks = [
    { href: "/", label: t.navHome },
    ...(isAuthenticated
      ? [
          { href: "/connect/facebook", label: t.navFacebook, icon: FaFacebook },
          { href: "/connect/tiktok", label: t.navTikTok, icon: SiTiktok },
        ]
      : []),
    { href: "/privacy", label: t.navPrivacy },
    { href: "/terms", label: t.navTerms },
  ];

  const renderLangToggle = (compact = false) => (
    <div
      role="group"
      aria-label={t.langSwitchAria}
      className={`inline-flex items-center rounded-xl border border-stone-200/90 bg-white p-0.5 shadow-2xs ${
        compact ? "w-full justify-between" : ""
      }`}
    >
      <span className="hidden sm:inline-flex items-center pl-2 pr-1.5 text-stone-400">
        <FaGlobe className="text-[11px]" />
      </span>
      {(["vi", "en"] as PublicLang[]).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide transition-colors cursor-pointer ${
              compact ? "flex-1 py-1.5 text-center" : ""
            } ${
              active
                ? "bg-stone-900 text-white"
                : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
            }`}
          >
            {code === "vi" ? "VN" : "EN"}
          </button>
        );
      })}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FAF9F5]/95 backdrop-blur-md">
      <div className="bg-stone-900 text-stone-100 text-[11px] px-4 py-1.5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-1">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
            <span className="text-stone-300">{t.topTestLabel}</span>
            <span>
              {t.topTestEmailLabel}{" "}
              <code className="bg-white/15 px-1.5 py-0.5 rounded font-mono font-bold text-white">
                videotest@gmail.com
              </code>
            </span>
            <span>
              {t.topTestPassLabel}{" "}
              <code className="bg-white/15 px-1.5 py-0.5 rounded font-mono font-bold text-white">
                Matkhauvideo
              </code>
            </span>
          </div>
          {!isAuthenticated && (
            <Link
              href="/login"
              className="font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2"
            >
              {t.topTestCta} &rarr;
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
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
            <span className="block text-[11px] text-stone-500 truncate">{t.brandTagline}</span>
          </div>
        </Link>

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
          {renderLangToggle(false)}

          {isAuthenticated ? (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-stone-200">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-800">
                <FaUserCircle className="text-stone-500 text-xs" />
                <span>{user?.email || "videotest@gmail.com"}</span>
              </span>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
              >
                <FaSignOutAlt className="text-[11px]" />
                <span>{t.signOut}</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors"
            >
              <FaSignInAlt className="text-[11px]" />
              <span>{t.signIn}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={t.openMenuAria}
            className="md:hidden w-9 h-9 rounded-lg border border-stone-200 bg-white flex items-center justify-center text-stone-700 hover:bg-stone-100"
          >
            {mobileMenuOpen ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-2">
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

          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                logout();
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100"
            >
              {t.signOut} ({user?.email || "videotest@gmail.com"})
            </button>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-xs font-bold text-center text-white bg-stone-900 hover:bg-stone-800"
            >
              {t.signIn}
            </Link>
          )}

          <div className="pt-2 border-t border-stone-100">{renderLangToggle(true)}</div>
        </div>
      )}
    </header>
  );
};
