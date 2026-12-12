"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaBars, FaFacebook, FaGlobe, FaTimes } from "react-icons/fa";
import { SiTiktok } from "react-icons/si";
import { PublicLang, usePublicLang } from "../context/public-lang.context";
import { commonCopy } from "../i18n/common.i18n";

export const PublicNavbar: React.FC = () => {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { lang, setLang } = usePublicLang();
  const t = commonCopy[lang];

  const navLinks = [
    { href: "/", label: t.navHome },
    { href: "/connect/facebook", label: t.navFacebook, icon: FaFacebook },
    { href: "/connect/tiktok", label: t.navTikTok, icon: SiTiktok },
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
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
                {t.brandTagline}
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
          {renderLangToggle(false)}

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
          <div className="pt-2 border-t border-stone-100">{renderLangToggle(true)}</div>
        </div>
      )}
    </header>
  );
};
