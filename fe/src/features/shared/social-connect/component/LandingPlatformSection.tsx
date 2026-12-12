"use client";

import React from "react";
import Link from "next/link";
import { FaArrowRight, FaCheck, FaFacebook } from "react-icons/fa";
import { SiTiktok } from "react-icons/si";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { usePublicLang } from "../context/public-lang.context";
import { landingCopy } from "../i18n/landing.i18n";

export const LandingPlatformSection: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { lang } = usePublicLang();
  const t = landingCopy[lang];

  const fbHref = isAuthenticated ? "/connect/facebook" : "/login?next=%2Fconnect%2Ffacebook";
  const tkHref = isAuthenticated ? "/connect/tiktok" : "/login?next=%2Fconnect%2Ftiktok";

  return (
    <div className="space-y-16">
      <section className="border-y border-stone-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight leading-snug">
              {t.splitTitle}
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">{t.splitDesc}</p>
            <p className="text-xs text-stone-500 leading-relaxed pt-2 border-t border-stone-100">
              {t.splitNote}
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-stone-200 border-y border-stone-200">
            <div className="py-6 sm:py-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1877F2] flex items-center justify-center text-lg shrink-0">
                    <FaFacebook />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900">{t.fbRowTitle}</h3>
                    <p className="text-xs text-stone-500">{t.fbRowMeta}</p>
                  </div>
                </div>
                <Link
                  href={fbHref}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] transition-colors w-fit"
                >
                  <span>{isAuthenticated ? t.fbRowActionAuth : t.fbRowActionGuest}</span>
                  <FaArrowRight className="text-[11px]" />
                </Link>
              </div>
              <p className="text-sm text-stone-600 leading-relaxed">{t.fbRowDesc}</p>
              <ul className="space-y-1.5 text-xs text-stone-700">
                {t.fbRowPoints.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <FaCheck className="text-[#1877F2] mt-0.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="py-6 sm:py-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-stone-900 text-white flex items-center justify-center text-base shrink-0">
                    <SiTiktok />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900">{t.tkRowTitle}</h3>
                    <p className="text-xs text-stone-500">{t.tkRowMeta}</p>
                  </div>
                </div>
                <Link
                  href={tkHref}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors w-fit"
                >
                  <span>{isAuthenticated ? t.tkRowActionAuth : t.tkRowActionGuest}</span>
                  <FaArrowRight className="text-[11px]" />
                </Link>
              </div>
              <p className="text-sm text-stone-600 leading-relaxed">{t.tkRowDesc}</p>
              <ul className="space-y-1.5 text-xs text-stone-700">
                {t.tkRowPoints.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <FaCheck className="text-stone-900 mt-0.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight">{t.stepsTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {t.steps.map((step, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-stone-200/90 p-6 space-y-2.5"
            >
              <span className="inline-block font-mono text-xs font-bold text-[#8C6324]">
                0{idx + 1}
              </span>
              <h3 className="text-base font-bold text-stone-900">{step.title}</h3>
              <p className="text-xs text-stone-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-stone-900 text-stone-100 p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              {t.ctaTitle}
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">{t.ctaDesc}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={isAuthenticated ? "/connect/facebook" : "/login"}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#C59B57] text-stone-950 hover:bg-[#D4AD6A] transition-colors"
            >
              <span>{isAuthenticated ? t.fbOpenCta : t.ctaLoginBtn}</span>
              <FaArrowRight className="text-[11px]" />
            </Link>
            <Link
              href="/privacy#data-deletion"
              className="inline-flex items-center px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-200 border border-white/20 hover:bg-white/10 transition-colors"
            >
              {t.ctaPrivacyLink}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
