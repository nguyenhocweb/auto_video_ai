"use client";

import React from "react";
import { FaBan, FaCheck, FaEnvelope, FaInfoCircle } from "react-icons/fa";
import { usePublicLang } from "../context/public-lang.context";
import { termsDocs } from "../i18n/terms.i18n";
import { LegalDocLayout } from "./LegalDocLayout";

export const TermsOfServiceView: React.FC = () => {
  const { lang } = usePublicLang();
  const t = termsDocs[lang];

  return (
    <LegalDocLayout
      activeDoc="terms"
      docTypeLabel={t.docTypeLabel}
      title={t.title}
      effectiveLabel={t.effectiveLabel}
      effectiveDate={t.effectiveDate}
      summaryTitle={t.summaryTitle}
      summaryPoints={t.summaryPoints}
      tocTitle={t.tocTitle}
      tocItems={t.tocItems}
    >
      <section id="acceptance" className="scroll-mt-24 space-y-2">
        <h2 className="text-lg font-bold text-stone-900">{t.s1Title}</h2>
        <p>{t.s1Body}</p>
      </section>

      <section id="service" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-bold text-stone-900">{t.s2Title}</h2>
        <p>{t.s2P1}</p>
        <p>{t.s2P2}</p>
      </section>

      <section id="integrations" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-bold text-stone-900">{t.s3Title}</h2>
        <p>{t.s3Intro}</p>
        <ul className="list-disc pl-5 space-y-2 text-sm">
          {t.s3Items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </section>

      <section id="acceptable-use" className="scroll-mt-24 space-y-4">
        <h2 className="text-lg font-bold text-stone-900">{t.s4Title}</h2>
        <p>{t.s4Intro}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2">
            {t.s4Allowed.map((rule, idx) => (
              <p key={idx} className="text-xs text-stone-700 flex items-start gap-2 leading-relaxed">
                <FaCheck className="text-emerald-700 mt-0.5 shrink-0" />
                <span>{rule}</span>
              </p>
            ))}
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-2">
            {t.s4Prohibited.map((rule, idx) => (
              <p key={idx} className="text-xs text-stone-700 flex items-start gap-2 leading-relaxed">
                <FaBan className="text-rose-700 mt-0.5 shrink-0" />
                <span>{rule}</span>
              </p>
            ))}
          </div>
        </div>
      </section>

      <section id="ownership" className="scroll-mt-24 space-y-2">
        <h2 className="text-lg font-bold text-stone-900">{t.s5Title}</h2>
        <p>{t.s5Body}</p>
      </section>

      <section id="non-affiliation" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-bold text-stone-900">{t.s6Title}</h2>
        <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 text-xs text-stone-700 flex items-start gap-2.5 leading-relaxed">
          <FaInfoCircle className="text-[#8C6324] text-sm mt-0.5 shrink-0" />
          <span>{t.s6Body}</span>
        </div>
      </section>

      <section id="liability" className="scroll-mt-24 space-y-2">
        <h2 className="text-lg font-bold text-stone-900">{t.s7Title}</h2>
        <p>{t.s7Body}</p>
      </section>

      <section id="termination" className="scroll-mt-24 space-y-2">
        <h2 className="text-lg font-bold text-stone-900">{t.s8Title}</h2>
        <p>{t.s8Body}</p>
      </section>

      <section id="contact" className="scroll-mt-24 space-y-3 pt-4 border-t border-stone-200">
        <h2 className="text-lg font-bold text-stone-900">{t.s9Title}</h2>
        <p>{t.s9Body}</p>
        <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 text-xs">
          <p className="flex items-center gap-2 text-stone-700">
            <FaEnvelope className="text-stone-400 shrink-0" />
            <span>{t.s9EmailLabel}</span>
            <strong className="text-stone-900">support@nguyen-video.vercel.app</strong>
          </p>
        </div>
      </section>
    </LegalDocLayout>
  );
};
