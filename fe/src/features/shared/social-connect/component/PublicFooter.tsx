"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { usePublicLang } from "../context/public-lang.context";
import { commonCopy } from "../i18n/common.i18n";

export const PublicFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();
  const { isAuthenticated } = useAuth();
  const { lang } = usePublicLang();
  const t = commonCopy[lang];

  return (
    <footer className="border-t border-stone-200/90 bg-white mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <img
            src="/gn-logo.png"
            alt="GN Social Studio"
            className="w-9 h-9 rounded-xl object-cover border border-stone-200"
          />
          <div>
            <p className="text-sm font-bold text-stone-900">GN Social Studio</p>
            <p className="text-xs text-stone-500">{t.footerDesc}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-stone-600">
          {isAuthenticated ? (
            <>
              <Link href="/connect/facebook" className="hover:text-stone-900 transition-colors">
                {t.navFacebook}
              </Link>
              <Link href="/connect/tiktok" className="hover:text-stone-900 transition-colors">
                {t.navTikTok}
              </Link>
            </>
          ) : (
            <Link href="/login" className="hover:text-stone-900 transition-colors font-semibold">
              {t.signIn}
            </Link>
          )}
          <Link href="/privacy" className="hover:text-stone-900 transition-colors">
            {t.navPrivacy}
          </Link>
          <Link href="/privacy#data-deletion" className="hover:text-stone-900 transition-colors">
            {t.footerDataDeletion}
          </Link>
          <Link href="/terms" className="hover:text-stone-900 transition-colors">
            {t.navTerms}
          </Link>
        </div>
      </div>

      <div className="border-t border-stone-100 bg-[#FAF9F5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-stone-500">
          <span>
            &copy; {currentYear} {t.footerDomainNote}
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-medium text-stone-700">{t.footerTestNote}</span>
            <span>{t.footerSupport}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
