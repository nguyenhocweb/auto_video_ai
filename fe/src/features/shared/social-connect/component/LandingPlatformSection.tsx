"use client";

import React from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaCheck,
  FaFacebook,
  FaKey,
  FaLock,
  FaUnlink,
} from "react-icons/fa";
import { SiTiktok } from "react-icons/si";
import { usePublicLang } from "../context/public-lang.context";
import { landingCopy } from "../i18n/landing.i18n";

export const LandingPlatformSection: React.FC = () => {
  const { lang } = usePublicLang();
  const t = landingCopy[lang];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 space-y-14">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1877F2] flex items-center justify-center text-xl">
                <FaFacebook />
              </div>
              <div>
                <h2 className="text-lg font-bold text-stone-900">{t.fbCardTitle}</h2>
                <p className="text-xs text-stone-500">{t.fbCardSubtitle}</p>
              </div>
            </div>

            <p className="text-sm text-stone-600 leading-relaxed">{t.fbCardDesc}</p>

            <ul className="space-y-2.5 text-xs text-stone-700">
              <li className="flex items-start gap-2">
                <FaCheck className="text-[#1877F2] mt-0.5 shrink-0" />
                <span>
                  {t.fbBullet1Pre}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    pages_show_list
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-[#1877F2] mt-0.5 shrink-0" />
                <span>
                  {t.fbBullet2Pre}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    pages_read_engagement
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-[#1877F2] mt-0.5 shrink-0" />
                <span>{t.fbBullet3}</span>
              </li>
            </ul>
          </div>

          <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
            <span className="text-xs font-mono text-stone-500">/connect/facebook</span>
            <Link
              href="/connect/facebook"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] transition-colors"
            >
              <span>{t.fbCardAction}</span>
              <FaArrowRight className="text-[11px]" />
            </Link>
          </div>
        </article>

        <article className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-stone-900 text-white flex items-center justify-center text-lg">
                <SiTiktok />
              </div>
              <div>
                <h2 className="text-lg font-bold text-stone-900">{t.tiktokCardTitle}</h2>
                <p className="text-xs text-stone-500">{t.tiktokCardSubtitle}</p>
              </div>
            </div>

            <p className="text-sm text-stone-600 leading-relaxed">{t.tiktokCardDesc}</p>

            <ul className="space-y-2.5 text-xs text-stone-700">
              <li className="flex items-start gap-2">
                <FaCheck className="text-stone-900 mt-0.5 shrink-0" />
                <span>
                  {t.tiktokBullet1Pre}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    user.info.basic
                  </code>
                  {t.tiktokBullet1And}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    user.info.stats
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-stone-900 mt-0.5 shrink-0" />
                <span>
                  {t.tiktokBullet2Pre}
                  <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                    video.list
                  </code>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <FaCheck className="text-stone-900 mt-0.5 shrink-0" />
                <span>{t.tiktokBullet3}</span>
              </li>
            </ul>
          </div>

          <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-4">
            <span className="text-xs font-mono text-stone-500">/connect/tiktok</span>
            <Link
              href="/connect/tiktok"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors"
            >
              <span>{t.tiktokCardAction}</span>
              <FaArrowRight className="text-[11px]" />
            </Link>
          </div>
        </article>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-xl font-bold text-stone-900">{t.principlesTitle}</h2>
          <p className="text-sm text-stone-600 leading-relaxed">{t.principlesDesc}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-[#8C6324] flex items-center justify-center text-sm">
              <FaKey />
            </div>
            <h3 className="text-sm font-bold text-stone-900">{t.principle1Title}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">{t.principle1Desc}</p>
          </div>

          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-stone-100 text-stone-800 flex items-center justify-center text-sm">
              <FaLock />
            </div>
            <h3 className="text-sm font-bold text-stone-900">{t.principle2Title}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">{t.principle2Desc}</p>
          </div>

          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center text-sm">
              <FaUnlink />
            </div>
            <h3 className="text-sm font-bold text-stone-900">{t.principle3Title}</h3>
            <p className="text-xs text-stone-600 leading-relaxed">{t.principle3Desc}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
