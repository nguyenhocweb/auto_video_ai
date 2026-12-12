"use client";

import React from "react";
import {
  FaExternalLinkAlt,
  FaFileAlt,
  FaThumbsUp,
  FaUsers,
  FaVideo,
} from "react-icons/fa";
import { FacebookPage } from "@/src/features/creator/facebook/type/facebook.type";
import { usePublicLang } from "../context/public-lang.context";
import { facebookCopy } from "../i18n/facebook.i18n";

interface PublicFbSelectedOverviewProps {
  page: FacebookPage;
  videoCount: number;
  postCount: number;
  isTokenValid: boolean;
}

export const PublicFbSelectedOverview: React.FC<PublicFbSelectedOverviewProps> = ({
  page,
  videoCount,
  postCount,
  isTokenValid,
}) => {
  const { lang } = usePublicLang();
  const t = facebookCopy[lang];
  const numLocale = lang === "en" ? "en-US" : "vi-VN";

  return (
    <div className="bg-gradient-to-r from-[#1877F2] via-[#1565D8] to-[#0E4DA4] rounded-2xl p-6 text-white shadow-sm space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full overflow-hidden bg-white/20 border-2 border-white/40 shrink-0">
            {page.picture_url ? (
              <img src={page.picture_url} alt={page.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white text-2xl font-bold">
                {(page.name || "P").charAt(0)}
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-bold tracking-tight">{page.name}</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/20 text-blue-50">
                {page.category || "Page"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/15 text-white border border-white/25">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isTokenValid ? "bg-emerald-300" : "bg-rose-300"
                  }`}
                />
                {isTokenValid ? t.statusConnected : t.statusRenewNeeded}
              </span>
            </div>
            <p className="text-xs text-blue-100 mt-1">
              Page ID:{" "}
              <code className="font-mono bg-black/20 px-1.5 py-0.5 rounded text-white">
                {page.id}
              </code>
            </p>
          </div>
        </div>

        <a
          href={`https://www.facebook.com/${page.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white text-[#1877F2] hover:bg-blue-50 transition-colors shrink-0"
        >
          <FaExternalLinkAlt className="text-[11px]" />
          <span>{t.openOnFacebook}</span>
        </a>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/15 tabular-nums">
        <div className="bg-white/10 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-blue-100 text-xs">
            <FaUsers className="text-sm" />
            <span>{t.statFollowers}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">
            {(page.followers_count || 0).toLocaleString(numLocale)}
          </p>
        </div>

        <div className="bg-white/10 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-blue-100 text-xs">
            <FaThumbsUp className="text-sm" />
            <span>{t.statLikes}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">
            {(page.fan_count || 0).toLocaleString(numLocale)}
          </p>
        </div>

        <div className="bg-white/10 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-blue-100 text-xs">
            <FaVideo className="text-sm" />
            <span>{t.statVideos}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">{videoCount}</p>
        </div>

        <div className="bg-white/10 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-blue-100 text-xs">
            <FaFileAlt className="text-sm" />
            <span>{t.statPosts}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">{postCount}</p>
        </div>
      </div>
    </div>
  );
};
