"use client";

import React from "react";
import Link from "next/link";
import { FaEnvelope, FaGlobe, FaShieldAlt, FaTrashAlt } from "react-icons/fa";
import { usePublicLang } from "../context/public-lang.context";
import { privacyDocs } from "../i18n/privacy.i18n";
import { LegalDocLayout } from "./LegalDocLayout";

export const PrivacyPolicyView: React.FC = () => {
  const { lang } = usePublicLang();
  const t = privacyDocs[lang];

  return (
    <LegalDocLayout
      activeDoc="privacy"
      docTypeLabel={t.docTypeLabel}
      title={t.title}
      effectiveLabel={t.effectiveLabel}
      effectiveDate={t.effectiveDate}
      summaryTitle={t.summaryTitle}
      summaryPoints={t.summaryPoints}
      tocTitle={t.tocTitle}
      tocItems={t.tocItems}
    >
      <section id="overview" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-bold text-stone-900">{t.s1Title}</h2>
        <p>{t.s1P1}</p>
        <p className="text-sm text-stone-600">{t.s1P2}</p>
      </section>

      <section id="data-collected" className="scroll-mt-24 space-y-4">
        <h2 className="text-lg font-bold text-stone-900">{t.s2Title}</h2>
        <p>{t.s2Intro}</p>

        <div className="overflow-x-auto rounded-xl border border-stone-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-stone-600 font-bold">
                <th className="py-3 px-3.5">{t.tableHeaders.platform}</th>
                <th className="py-3 px-3.5">{t.tableHeaders.scopes}</th>
                <th className="py-3 px-3.5">{t.tableHeaders.purpose}</th>
                <th className="py-3 px-3.5">{t.tableHeaders.retention}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 leading-relaxed">
              {t.tableRows.map((row) => (
                <tr key={row.platform} className="align-top">
                  <td className="py-3 px-3.5 font-bold text-stone-900 whitespace-nowrap">
                    {row.platform}
                  </td>
                  <td className="py-3 px-3.5 font-mono text-[11px] text-stone-800">
                    {row.scopes}
                  </td>
                  <td className="py-3 px-3.5 text-stone-700">{row.purpose}</td>
                  <td className="py-3 px-3.5 text-stone-700">{row.retention}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 text-sm space-y-1">
          <p className="font-bold text-stone-900">{t.s2IpTitle}</p>
          <p className="text-stone-700 text-[13px] leading-relaxed">{t.s2IpBody}</p>
        </div>
      </section>

      <section id="purpose" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-bold text-stone-900">{t.s3Title}</h2>
        <p>{t.s3Intro}</p>
        <ul className="list-disc pl-5 space-y-1.5 text-sm">
          {t.s3Items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 text-xs font-semibold text-emerald-950 flex items-start gap-2.5">
          <FaShieldAlt className="text-emerald-700 text-sm mt-0.5 shrink-0" />
          <span>{t.s3NoSale}</span>
        </div>
      </section>

      <section id="security-retention" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-bold text-stone-900">{t.s4Title}</h2>
        <p>{t.s4P1}</p>
        <p>{t.s4P2}</p>
      </section>

      <section
        id="data-deletion"
        className="scroll-mt-24 rounded-2xl bg-[#FAF9F5] border border-stone-200 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
            <FaTrashAlt className="text-xs" />
          </div>
          <h2 className="text-lg font-bold text-stone-900">{t.s5Title}</h2>
        </div>

        <p className="text-sm">{t.s5Intro}</p>

        <div className="space-y-3">
          {t.s5Steps.map((step, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-stone-200/80 p-4 space-y-1">
              <h3 className="text-xs font-bold text-stone-900">{step.title}</h3>
              <p className="text-xs text-stone-600 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
          <Link
            href="/connect/facebook"
            className="font-bold text-[#1877F2] hover:underline"
          >
            /connect/facebook
          </Link>
          <span className="text-stone-300">|</span>
          <Link href="/connect/tiktok" className="font-bold text-stone-900 hover:underline">
            /connect/tiktok
          </Link>
          <span className="text-stone-500">&mdash; {t.s5SlaNote}</span>
        </div>
      </section>

      <section id="children" className="scroll-mt-24 space-y-2">
        <h2 className="text-lg font-bold text-stone-900">{t.s6Title}</h2>
        <p>{t.s6Body}</p>
      </section>

      <section id="changes" className="scroll-mt-24 space-y-2">
        <h2 className="text-lg font-bold text-stone-900">{t.s7Title}</h2>
        <p>{t.s7Body}</p>
      </section>

      <section id="contact" className="scroll-mt-24 space-y-3 pt-4 border-t border-stone-200">
        <h2 className="text-lg font-bold text-stone-900">{t.s8Title}</h2>
        <p>{t.s8Body}</p>
        <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2 text-xs">
          <p className="flex items-center gap-2 text-stone-700">
            <FaEnvelope className="text-stone-400 shrink-0" />
            <span>{t.s8PrivacyEmailLabel}</span>
            <strong className="text-stone-900">privacy@nguyen-video.vercel.app</strong>
          </p>
          <p className="flex items-center gap-2 text-stone-700">
            <FaGlobe className="text-stone-400 shrink-0" />
            <span>{t.s8DomainLabel}</span>
            <strong className="text-stone-900">https://nguyen-video.vercel.app</strong>
          </p>
        </div>
      </section>
    </LegalDocLayout>
  );
};
