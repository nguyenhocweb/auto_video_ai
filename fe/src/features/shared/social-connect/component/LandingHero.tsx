"use client";

import React from "react";
import Link from "next/link";
import { FaArrowRight, FaCheckCircle, FaFacebook, FaShieldAlt } from "react-icons/fa";
import { SiTiktok } from "react-icons/si";
import { usePublicLang } from "../context/public-lang.context";
import { landingCopy } from "../i18n/landing.i18n";

export const LandingHero: React.FC = () => {
  const { lang } = usePublicLang();
  const t = landingCopy[lang];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10 sm:pt-16 sm:pb-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-stone-900 tracking-tight leading-[1.15]">
            {t.heroTitle}
          </h1>

          <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-2xl">
            {t.heroDesc}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <Link
              href="/connect/facebook"
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl text-sm font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] transition-colors shadow-sm"
            >
              <FaFacebook className="text-base shrink-0" />
              <span>{t.fbCta}</span>
              <FaArrowRight className="text-xs shrink-0" />
            </Link>

            <Link
              href="/connect/tiktok"
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl text-sm font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors shadow-sm"
            >
              <SiTiktok className="text-sm shrink-0" />
              <span>{t.tiktokCta}</span>
              <FaArrowRight className="text-xs shrink-0" />
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <FaShieldAlt className="text-[#8C6324]" />
              {t.trustOfficialApi}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FaCheckCircle className="text-emerald-700" />
              {t.trustNoLogin}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-stone-200/90 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <img
                  src="/gn-logo.png"
                  alt="GN Studio Workspace"
                  className="w-8 h-8 rounded-lg object-cover border border-stone-200"
                />
                <div>
                  <p className="text-xs font-bold text-stone-900">{t.hubTitle}</p>
                  <p className="text-[11px] text-stone-500">{t.hubSubtitle}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                {t.hubBadge}
              </span>
            </div>

            <Link
              href="/connect/facebook"
              className="block p-4 rounded-xl border border-stone-200 hover:border-[#1877F2] hover:bg-blue-50/30 transition-all group"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1877F2] flex items-center justify-center text-lg shrink-0">
                    <FaFacebook />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900 group-hover:text-[#1877F2] transition-colors truncate">
                      {t.hubFbTitle}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate">{t.hubFbSub}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#1877F2] shrink-0">{t.hubEnter}</span>
              </div>
            </Link>

            <Link
              href="/connect/tiktok"
              className="block p-4 rounded-xl border border-stone-200 hover:border-stone-900 hover:bg-stone-50 transition-all group"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-stone-900 text-white flex items-center justify-center text-base shrink-0">
                    <SiTiktok />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900 truncate">{t.hubTikTokTitle}</p>
                    <p className="text-[11px] text-stone-500 truncate">{t.hubTikTokSub}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-stone-800 shrink-0">{t.hubEnter}</span>
              </div>
            </Link>

            <p className="text-[11px] text-stone-500 leading-relaxed pt-1">{t.hubNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
