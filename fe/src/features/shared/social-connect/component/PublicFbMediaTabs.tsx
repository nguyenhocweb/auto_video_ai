"use client";

import React, { useState } from "react";
import {
  FaComment,
  FaExternalLinkAlt,
  FaEye,
  FaFileAlt,
  FaHeart,
  FaShareAlt,
  FaVideo,
} from "react-icons/fa";
import {
  FacebookPost,
  FacebookVideo,
} from "@/src/features/creator/facebook/type/facebook.type";
import { Table } from "@/src/core/components/ui/Table";
import { formatVietnamTime } from "@/src/core/lib/date-utils";
import { usePublicLang } from "../context/public-lang.context";
import { facebookCopy } from "../i18n/facebook.i18n";

interface PublicFbMediaTabsProps {
  videos: FacebookVideo[];
  posts: FacebookPost[];
  isLoadingVideos: boolean;
  isLoadingPosts: boolean;
}

export const PublicFbMediaTabs: React.FC<PublicFbMediaTabsProps> = ({
  videos,
  posts,
  isLoadingVideos,
  isLoadingPosts,
}) => {
  const { lang } = usePublicLang();
  const t = facebookCopy[lang];
  const numLocale = lang === "en" ? "en-US" : "vi-VN";

  const [activeTab, setActiveTab] = useState<"videos" | "posts">("videos");
  const [videoPage, setVideoPage] = useState(1);
  const [videoPageSize, setVideoPageSize] = useState(5);
  const [postPage, setPostPage] = useState(1);
  const [postPageSize, setPostPageSize] = useState(5);

  const pagedVideos = videos.slice((videoPage - 1) * videoPageSize, videoPage * videoPageSize);
  const pagedPosts = posts.slice((postPage - 1) * postPageSize, postPage * postPageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("videos")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === "videos"
                ? "bg-[#1877F2] text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            <FaVideo />
            <span>
              {t.tabVideos} ({videos.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("posts")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === "posts"
                ? "bg-[#1877F2] text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            <FaFileAlt />
            <span>
              {t.tabPosts} ({posts.length})
            </span>
          </button>
        </div>

        <span className="text-xs text-stone-500">{t.tabSourceNote}</span>
      </div>

      {activeTab === "videos" ? (
        isLoadingVideos ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-stone-500">
            {t.loadingVideos}
          </div>
        ) : videos.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-200 p-10 text-center space-y-2">
            <FaVideo className="text-2xl text-stone-300 mx-auto" />
            <p className="text-sm font-bold text-stone-800">{t.emptyVideosTitle}</p>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">{t.emptyVideosDesc}</p>
          </div>
        ) : (
          <Table
            currentPage={videoPage}
            pageSize={videoPageSize}
            totalItems={videos.length}
            onPageChange={setVideoPage}
            onPageSizeChange={(size) => {
              setVideoPageSize(size);
              setVideoPage(1);
            }}
          >
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-100 text-[11px] font-bold text-stone-500 uppercase">
                  <th className="py-3 px-4">{t.colVideo}</th>
                  <th className="py-3 px-4">{t.colPublishedAt}</th>
                  <th className="py-3 px-4 text-right">{t.colViews}</th>
                  <th className="py-3 px-4 text-right">{t.colEngagement}</th>
                  <th className="py-3 px-4 text-center">{t.colLink}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {pagedVideos.map((v) => (
                  <tr key={v.id} className="hover:bg-stone-50/70">
                    <td className="py-3 px-4 font-semibold text-stone-900 max-w-xs truncate">
                      {v.title || v.description || `Video #${v.id}`}
                    </td>
                    <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                      {formatVietnamTime(v.created_time)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-stone-700">
                      <span className="inline-flex items-center gap-1">
                        <FaEye className="text-stone-400" />
                        {(v.views || 0).toLocaleString(numLocale)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-stone-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <FaHeart className="text-rose-500" />
                          {(v.reactions_count || 0).toLocaleString(numLocale)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FaComment className="text-stone-400" />
                          {(v.comments_count || 0).toLocaleString(numLocale)}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {v.permalink_url ? (
                        <a
                          href={v.permalink_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1877F2] hover:underline font-semibold"
                        >
                          <span>{t.viewLink}</span>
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
        )
      ) : isLoadingPosts ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-stone-500">
          {t.loadingPosts}
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-200 p-10 text-center space-y-2">
          <FaFileAlt className="text-2xl text-stone-300 mx-auto" />
          <p className="text-sm font-bold text-stone-800">{t.emptyPostsTitle}</p>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">{t.emptyPostsDesc}</p>
        </div>
      ) : (
        <Table
          currentPage={postPage}
          pageSize={postPageSize}
          totalItems={posts.length}
          onPageChange={setPostPage}
          onPageSizeChange={(size) => {
            setPostPageSize(size);
            setPostPage(1);
          }}
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-100 text-[11px] font-bold text-stone-500 uppercase">
                <th className="py-3 px-4">{t.colPost}</th>
                <th className="py-3 px-4">{t.colPublishedAt}</th>
                <th className="py-3 px-4 text-right">{t.colEngagement}</th>
                <th className="py-3 px-4 text-center">{t.colLink}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {pagedPosts.map((post) => (
                <tr key={post.id} className="hover:bg-stone-50/70">
                  <td className="py-3 px-4 font-medium text-stone-900 max-w-sm truncate">
                    {post.message || `Post #${post.id}`}
                  </td>
                  <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                    {formatVietnamTime(post.created_time)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-stone-700 whitespace-nowrap">
                    <span className="inline-flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <FaHeart className="text-rose-500" />
                        {(post.reactions_count || 0).toLocaleString(numLocale)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FaComment className="text-stone-400" />
                        {(post.comments_count || 0).toLocaleString(numLocale)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FaShareAlt className="text-stone-400" />
                        {(post.shares_count || 0).toLocaleString(numLocale)}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {post.permalink_url ? (
                      <a
                        href={post.permalink_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1877F2] hover:underline font-semibold"
                      >
                        <span>{t.viewLink}</span>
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
