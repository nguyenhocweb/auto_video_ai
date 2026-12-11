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
            <span>Thước phim &amp; Video ({videos.length})</span>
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
            <span>Bài viết đã đăng ({posts.length})</span>
          </button>
        </div>

        <span className="text-xs text-stone-500">
          Dữ liệu đọc trực tiếp từ Meta Graph API
        </span>
      </div>

      {activeTab === "videos" ? (
        isLoadingVideos ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-xs text-stone-500">
            Đang tải danh sách Video từ Fanpage...
          </div>
        ) : videos.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-200 p-10 text-center space-y-2">
            <FaVideo className="text-2xl text-stone-300 mx-auto" />
            <p className="text-sm font-bold text-stone-800">Chưa có video nào được đồng bộ</p>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Fanpage này chưa đăng video công khai nào hoặc token chưa bao gồm quyền đọc nội dung Trang.
            </p>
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
                  <th className="py-3 px-4">Nội dung video</th>
                  <th className="py-3 px-4">Thời gian đăng</th>
                  <th className="py-3 px-4 text-right">Lượt xem</th>
                  <th className="py-3 px-4 text-right">Tương tác</th>
                  <th className="py-3 px-4 text-center">Liên kết</th>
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
                        {(v.views || 0).toLocaleString("vi-VN")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-stone-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <FaHeart className="text-rose-500" />
                          {(v.reactions_count || 0).toLocaleString("vi-VN")}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FaComment className="text-stone-400" />
                          {(v.comments_count || 0).toLocaleString("vi-VN")}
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
                          <span>Xem</span>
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
          Đang tải danh sách bài viết từ Fanpage...
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-200 p-10 text-center space-y-2">
          <FaFileAlt className="text-2xl text-stone-300 mx-auto" />
          <p className="text-sm font-bold text-stone-800">Chưa có bài viết nào được đồng bộ</p>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Trang này hiện chưa có bài viết công khai hoặc chưa cấp quyền đọc nội dung bài viết.
          </p>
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
                <th className="py-3 px-4">Nội dung bài viết</th>
                <th className="py-3 px-4">Thời gian đăng</th>
                <th className="py-3 px-4 text-right">Tương tác</th>
                <th className="py-3 px-4 text-center">Liên kết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {pagedPosts.map((post) => (
                <tr key={post.id} className="hover:bg-stone-50/70">
                  <td className="py-3 px-4 font-medium text-stone-900 max-w-sm truncate">
                    {post.message || `Bài viết #${post.id}`}
                  </td>
                  <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                    {formatVietnamTime(post.created_time)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-stone-700 whitespace-nowrap">
                    <span className="inline-flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <FaHeart className="text-rose-500" />
                        {(post.reactions_count || 0).toLocaleString("vi-VN")}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FaComment className="text-stone-400" />
                        {(post.comments_count || 0).toLocaleString("vi-VN")}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FaShareAlt className="text-stone-400" />
                        {(post.shares_count || 0).toLocaleString("vi-VN")}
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
                        <span>Xem</span>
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
