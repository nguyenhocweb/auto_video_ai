"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaCheckCircle,
  FaFacebook,
  FaHeart,
  FaShieldAlt,
  FaThumbsUp,
  FaUsers,
  FaVideo,
} from "react-icons/fa";
import { SiTiktok } from "react-icons/si";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { usePublicLang } from "../context/public-lang.context";
import { landingCopy } from "../i18n/landing.i18n";

export const LandingHero: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { lang } = usePublicLang();
  const t = landingCopy[lang];
  const [previewTab, setPreviewTab] = useState<"fb" | "tk">("fb");

  const fbHref = isAuthenticated ? "/connect/facebook" : "/login?next=%2Fconnect%2Ffacebook";
  const tkHref = isAuthenticated ? "/connect/tiktok" : "/login?next=%2Fconnect%2Ftiktok";

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-12 sm:pt-14 sm:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <h1 className="text-3xl sm:text-[42px] font-extrabold text-stone-900 tracking-tight leading-[1.15]">
            {t.heroTitle}
          </h1>

          <p className="text-base text-stone-600 leading-relaxed max-w-xl">{t.heroDesc}</p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            {isAuthenticated ? (
              <>
                <Link
                  href="/connect/facebook"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] transition-colors"
                >
                  <FaFacebook className="text-base shrink-0" />
                  <span>{t.fbOpenCta}</span>
                  <FaArrowRight className="text-xs shrink-0" />
                </Link>
                <Link
                  href="/connect/tiktok"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors"
                >
                  <SiTiktok className="text-sm shrink-0" />
                  <span>{t.tkOpenCta}</span>
                  <FaArrowRight className="text-xs shrink-0" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors"
                >
                  <span>{t.primaryLoginCta}</span>
                  <FaArrowRight className="text-xs shrink-0" />
                </Link>
                <Link
                  href="/privacy"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-100 transition-colors"
                >
                  <span>{t.secondaryPrivacyCta}</span>
                </Link>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <FaShieldAlt className="text-[#8C6324]" />
              {t.heroTrust1}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FaCheckCircle className="text-emerald-700" />
              {t.heroTrust2}
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-stone-300/80 bg-white shadow-sm overflow-hidden">
            <div className="bg-stone-900 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <img
                  src="/gn-logo.png"
                  alt="GN"
                  className="w-6 h-6 rounded-md object-cover border border-white/20"
                />
                <span className="text-xs font-semibold text-stone-200">
                  nguyen-video.vercel.app
                </span>
              </div>
              <span className="text-[11px] font-medium text-stone-400">{t.previewBadge}</span>
            </div>

            <div className="border-b border-stone-200 bg-stone-50/70 px-4 py-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewTab("fb")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  previewTab === "fb"
                    ? "bg-[#1877F2] text-white"
                    : "text-stone-600 hover:bg-stone-200/70"
                }`}
              >
                <FaFacebook />
                <span>{t.previewTabFb}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab("tk")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  previewTab === "tk"
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:bg-stone-200/70"
                }`}
              >
                <SiTiktok />
                <span>{t.previewTabTk}</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              {previewTab === "fb" ? (
                <>
                  <div className="rounded-xl bg-[#1877F2] p-4 text-white space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center font-bold">
                          GN
                        </div>
                        <div>
                          <p className="text-sm font-bold leading-tight">{t.previewFbPageName}</p>
                          <p className="text-[11px] text-blue-100">{t.previewFbCategory}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                        {t.previewConnected}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/15 text-xs tabular-nums">
                      <div className="bg-white/10 rounded-lg p-2.5">
                        <span className="text-blue-100 flex items-center gap-1.5 text-[11px]">
                          <FaUsers /> {t.previewFollowers}
                        </span>
                        <span className="block text-base font-extrabold mt-0.5">12.480</span>
                      </div>
                      <div className="bg-white/10 rounded-lg p-2.5">
                        <span className="text-blue-100 flex items-center gap-1.5 text-[11px]">
                          <FaThumbsUp /> {t.previewLikes}
                        </span>
                        <span className="block text-base font-extrabold mt-0.5">11.920</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-bold text-stone-500">{t.previewPostsTitle}</p>
                    <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 text-xs">
                      <div className="px-3.5 py-2.5 flex items-center justify-between">
                        <span className="font-medium text-stone-800 truncate">
                          {t.previewSamplePost1}
                        </span>
                        <span className="text-stone-500 tabular-nums shrink-0 ml-2">1.420 views</span>
                      </div>
                      <div className="px-3.5 py-2.5 flex items-center justify-between">
                        <span className="font-medium text-stone-800 truncate">
                          {t.previewSamplePost2}
                        </span>
                        <span className="text-stone-500 tabular-nums shrink-0 ml-2">890 views</span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-stone-900 p-4 text-white space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">
                          <SiTiktok />
                        </div>
                        <div>
                          <p className="text-sm font-bold leading-tight">{t.previewTkName}</p>
                          <p className="text-[11px] text-stone-400">@gn_creator_studio</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        {t.previewConnected}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs tabular-nums">
                      <div className="bg-white/5 rounded-lg p-2.5">
                        <span className="text-stone-400 flex items-center gap-1 text-[11px]">
                          <FaUsers /> {t.previewFollowers}
                        </span>
                        <span className="block text-sm font-extrabold mt-0.5">24.600</span>
                      </div>
                      <div className="bg-white/5 rounded-lg p-2.5">
                        <span className="text-stone-400 flex items-center gap-1 text-[11px]">
                          <FaHeart className="text-rose-400" /> {t.previewLikes}
                        </span>
                        <span className="block text-sm font-extrabold mt-0.5">482.100</span>
                      </div>
                      <div className="bg-white/5 rounded-lg p-2.5">
                        <span className="text-stone-400 flex items-center gap-1 text-[11px]">
                          <FaVideo className="text-emerald-400" /> {t.previewTkVideos}
                        </span>
                        <span className="block text-sm font-extrabold mt-0.5">68</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-bold text-stone-500">{t.previewPostsTitle}</p>
                    <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 text-xs">
                      <div className="px-3.5 py-2.5 flex items-center justify-between">
                        <span className="font-medium text-stone-800 truncate">
                          {t.previewSampleVid1}
                        </span>
                        <span className="text-stone-500 tabular-nums shrink-0 ml-2">5.210 views</span>
                      </div>
                      <div className="px-3.5 py-2.5 flex items-center justify-between">
                        <span className="font-medium text-stone-800 truncate">
                          {t.previewSampleVid2}
                        </span>
                        <span className="text-stone-500 tabular-nums shrink-0 ml-2">3.140 views</span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-stone-500">
                <span>{t.previewFootnote}</span>
                <Link
                  href={previewTab === "fb" ? fbHref : tkHref}
                  className="font-bold text-stone-900 hover:underline shrink-0"
                >
                  &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
