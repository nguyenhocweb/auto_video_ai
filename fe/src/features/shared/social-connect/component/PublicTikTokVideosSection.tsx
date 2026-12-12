"use client";

import React, { useState } from "react";
import { SiTiktok } from "react-icons/si";
import {
  FaComment,
  FaExternalLinkAlt,
  FaEye,
  FaHeart,
  FaPlay,
  FaShare,
} from "react-icons/fa";
import {
  TikTokChannelItem,
  TikTokVideoItem,
} from "@/src/features/creator/tiktok/type/tiktok.type";
import { Table } from "@/src/core/components/ui/Table";
import { formatVietnamTime } from "@/src/core/lib/date-utils";
import { usePublicLang } from "../context/public-lang.context";
import { tiktokCopy } from "../i18n/tiktok.i18n";

interface PublicTikTokVideosSectionProps {
  channel: TikTokChannelItem;
  videos: TikTokVideoItem[];
  isLoading: boolean;
}

export const PublicTikTokVideosSection: React.FC<PublicTikTokVideosSectionProps> = ({
  channel,
  videos,
  isLoading,
}) => {
  const { lang } = usePublicLang();
  const t = tiktokCopy[lang];
  const numLocale = lang === "en" ? "en-US" : "vi-VN";

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const pagedVideos = videos.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-stone-900 text-white w-fit">
          <SiTiktok />
          <span>
            {t.sectionVideosTitle} ({videos.length})
          </span>
        </div>
        <span className="text-xs text-stone-500">{t.sectionSourceNote}</span>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-stone-500">
          {t.loadingVideos}
        </div>
      ) : videos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-200 p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-stone-100 text-stone-900 flex items-center justify-center mx-auto text-lg">
            <SiTiktok />
          </div>
          <h3 className="text-sm font-bold text-stone-800">
            {t.emptyVideosTitlePrefix} {channel.display_name}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {t.emptyVideosDescPre}
            <code className="bg-stone-100 px-1 rounded">video.list</code>
            {t.emptyVideosDescPost}
          </p>
        </div>
      ) : (
        <Table
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={videos.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-100 text-[11px] font-bold text-stone-500 uppercase">
                <th className="py-3 px-4">{t.colVideo}</th>
                <th className="py-3 px-4">{t.colDuration}</th>
                <th className="py-3 px-4">{t.colPublishedAt}</th>
                <th className="py-3 px-4 text-right">{t.colViews}</th>
                <th className="py-3 px-4 text-right">{t.colEngagement}</th>
                <th className="py-3 px-4 text-center">{t.colOpenOnTikTok}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {pagedVideos.map((video) => (
                <tr key={video.id} className="hover:bg-stone-50/70">
                  <td className="py-3 px-4 font-semibold text-stone-900 max-w-xs truncate">
                    {video.title || video.video_description || `Video #${video.id}`}
                  </td>
                  <td className="py-3 px-4 text-stone-600 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <FaPlay className="text-[10px] text-stone-400" />
                      {formatDuration(video.duration)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                    {video.create_time
                      ? formatVietnamTime(new Date(video.create_time * 1000))
                      : t.unknownTime}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-stone-700">
                    <span className="inline-flex items-center gap-1">
                      <FaEye className="text-stone-400" />
                      {(video.view_count || 0).toLocaleString(numLocale)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-stone-700 whitespace-nowrap">
                    <span className="inline-flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <FaHeart className="text-rose-500" />
                        {(video.like_count || 0).toLocaleString(numLocale)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FaComment className="text-stone-400" />
                        {(video.comment_count || 0).toLocaleString(numLocale)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FaShare className="text-stone-400" />
                        {(video.share_count || 0).toLocaleString(numLocale)}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {video.share_url ? (
                      <a
                        href={video.share_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-stone-900 hover:underline"
                      >
                        <span>{t.openLink}</span>
                        <FaExternalLinkAlt className="text-[10px]" />
                      </a>
                    ) : (
                      <span className="text-stone-400">&mdash;</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
      )}
    </div>
  );
};
