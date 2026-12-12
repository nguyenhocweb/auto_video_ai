"use client";

import React from "react";
import Link from "next/link";
import { FaCheckCircle, FaFileContract, FaShieldAlt, FaTrashAlt } from "react-icons/fa";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { usePublicLang } from "../context/public-lang.context";
import { commonCopy } from "../i18n/common.i18n";
import { PublicNavbar } from "./PublicNavbar";
import { PublicFooter } from "./PublicFooter";

interface LegalDocLayoutProps {
  activeDoc: "privacy" | "terms";
  docTypeLabel: string;
  title: string;
  effectiveLabel: string;
  effectiveDate: string;
  summaryTitle: string;
  summaryPoints: string[];
  tocTitle: string;
  tocItems: { id: string; label: string }[];
  children: React.ReactNode;
}

export const LegalDocLayout: React.FC<LegalDocLayoutProps> = ({
  activeDoc,
  docTypeLabel,
  title,
  effectiveLabel,
  effectiveDate,
  summaryTitle,
  summaryPoints,
  tocTitle,
  tocItems,
  children,
}) => {
  const { lang } = usePublicLang();
  const common = commonCopy[lang];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-800">
      <PublicNavbar />

      <div className="border-b border-stone-200/80 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#8C6324]">{docTypeLabel}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/privacy"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  activeDoc === "privacy"
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                }`}
              >
                <FaShieldAlt className="text-[11px]" />
                <span>{common.navPrivacy}</span>
              </Link>
              <Link
                href="/privacy#data-deletion"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100 transition-colors"
              >
                <FaTrashAlt className="text-[11px]" />
                <span>{common.footerDataDeletion}</span>
              </Link>
              <Link
                href="/terms"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  activeDoc === "terms"
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                }`}
              >
                <FaFileContract className="text-[11px]" />
                <span>{common.navTerms}</span>
              </Link>
            </div>
          </div>

          <div className="space-y-2 max-w-3xl">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-stone-900 tracking-tight leading-tight">
              {title}
            </h1>
            <p className="text-xs text-stone-500 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                {effectiveLabel} <strong className="text-stone-800">{effectiveDate}</strong>
              </span>
              <span>&bull;</span>
              <span>
                GN Social Studio &mdash;{" "}
                <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                  https://nguyen-video.vercel.app
                </code>
              </span>
            </p>
          </div>

          <div className="rounded-xl bg-[#FAF9F5] border border-stone-200/90 p-4 sm:p-5 max-w-3xl space-y-2.5">
            <p className="text-xs font-bold text-stone-900">{summaryTitle}</p>
            <ul className="space-y-1.5 text-xs text-stone-700">
              {summaryPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <FaCheckCircle className="text-emerald-700 text-[12px] mt-0.5 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <FadeIn duration={250}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <nav
                aria-label={tocTitle}
                className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 space-y-2.5"
              >
                <p className="text-xs font-bold text-stone-900 pb-2 border-b border-stone-100">
                  {tocTitle}
                </p>
                <ul className="space-y-1">
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="block px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>

            <article className="lg:col-span-8 bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 md:p-10 shadow-2xs">
              <div className="space-y-8 text-[15px] text-stone-700 leading-7 max-w-[68ch]">
                {children}
              </div>
            </article>
          </div>
        </FadeIn>
      </main>

      <PublicFooter />
    </div>
  );
};
