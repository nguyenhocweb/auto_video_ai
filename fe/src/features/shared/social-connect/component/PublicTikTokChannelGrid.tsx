"use client";

import React from "react";
import { SiTiktok } from "react-icons/si";
import {
  FaCheckCircle,
  FaExternalLinkAlt,
  FaHeart,
  FaPlus,
  FaSyncAlt,
  FaTrash,
  FaUsers,
} from "react-icons/fa";
import { TikTokChannelItem } from "@/src/features/creator/tiktok/type/tiktok.type";

interface PublicTikTokChannelGridProps {
  channels: TikTokChannelItem[];
  selectedChannel: TikTokChannelItem | null;
  onSelectChannel: (channel: TikTokChannelItem) => void;
  isLoading: boolean;
  isFetching?: boolean;
  onRefresh: () => void;
  onConnect: () => void;
  isConnecting: boolean;
  onRequestDisconnect: (channel: TikTokChannelItem) => void;
  isDisconnecting?: boolean;
}

export const PublicTikTokChannelGrid: React.FC<PublicTikTokChannelGridProps> = ({
  channels,
  selectedChannel,
  onSelectChannel,
  isLoading,
  isFetching = false,
  onRefresh,
  onConnect,
  isConnecting,
  onRequestDisconnect,
  isDisconnecting = false,
}) => {
  const loadingActive = isLoading || isFetching;

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-stone-900 text-white flex items-center justify-center text-base shrink-0 mt-0.5">
            <SiTiktok />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-stone-900">
                Danh sách Kênh TikTok quản lý ({channels.length})
              </h2>
              {loadingActive && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  <FaSyncAlt className="animate-spin text-[10px]" />
                  Đang đồng bộ...
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Chọn một kênh để kiểm tra chỉ số tương tác hoặc ngắt kết nối ủy quyền TikTok OAuth v2
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onConnect}
            disabled={isConnecting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            <FaPlus className="text-[11px]" />
            <span>{isConnecting ? "Đang chuyển sang TikTok..." : "Thêm kênh TikTok mới"}</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loadingActive}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            <FaSyncAlt className={`text-xs ${loadingActive ? "animate-spin text-rose-600" : ""}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {isLoading && channels.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2].map((idx) => (
            <div key={idx} className="p-4 rounded-xl border border-stone-100 bg-stone-50 animate-pulse space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-stone-200" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 bg-stone-200 rounded w-3/4" />
                  <div className="h-3 bg-stone-200 rounded w-1/2" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : channels.length === 0 ? (
        <div className="py-10 px-4 text-center border-2 border-dashed border-stone-200 rounded-xl bg-stone-50/50 space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-stone-900 text-white flex items-center justify-center mx-auto text-lg">
            <SiTiktok />
          </div>
          <div>
            <p className="text-sm font-bold text-stone-800">Chưa có kênh TikTok nào được liên kết</p>
            <p className="text-xs text-stone-500 mt-1 max-w-md mx-auto">
              Nhấn nút &ldquo;Thêm kênh TikTok mới&rdquo; để đăng nhập qua cổng TikTok Login Kit chính thức và đồng bộ hồ sơ kênh của bạn.
            </p>
          </div>
          <button
            type="button"
            onClick={onConnect}
            disabled={isConnecting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FaPlus className="text-[11px]" />
            <span>{isConnecting ? "Đang chuyển hướng..." : "Thêm kênh TikTok mới"}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {channels.map((channel) => {
            const isSelected = selectedChannel?.channel_id === channel.channel_id;
            return (
              <div
                key={channel.channel_id}
                onClick={() => onSelectChannel(channel)}
                className={`group p-4 rounded-xl border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                  isSelected
                    ? "border-stone-900 bg-stone-50 shadow-sm ring-2 ring-stone-900/10"
                    : "border-stone-200 bg-white hover:border-stone-400 hover:bg-stone-50/50"
                }`}
              >
                <div className="flex items-start gap-3.5 mb-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                    {channel.avatar_url ? (
                      <img
                        src={channel.avatar_url}
                        alt={channel.display_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white bg-stone-900">
                        <SiTiktok />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h3 className="text-sm font-bold text-stone-900 truncate">
                        {channel.display_name}
                      </h3>
                      {isSelected && <FaCheckCircle className="text-stone-900 text-sm shrink-0" />}
                    </div>

                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <p className="text-[11px] text-stone-500 truncate">
                        {channel.username ? `@${channel.username}` : `ID: ${channel.channel_id.slice(0, 10)}...`}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full shrink-0 border border-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Đang kết nối
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 mt-2 text-xs text-stone-600 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium bg-stone-100 px-2 py-0.5 rounded-md text-[11px]">
                        <FaUsers className="text-stone-400 text-[10px]" />
                        {(channel.follower_count || 0).toLocaleString("vi-VN")}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium bg-stone-100 px-2 py-0.5 rounded-md text-[11px]">
                        <FaHeart className="text-rose-500 text-[10px]" />
                        {(channel.likes_count || 0).toLocaleString("vi-VN")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2.5 border-t border-stone-100">
                  {channel.username ? (
                    <a
                      href={`https://www.tiktok.com/@${channel.username}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-stone-900 text-white hover:bg-stone-800 transition-colors"
                    >
                      <FaExternalLinkAlt className="text-[10px]" />
                      <span>Mở kênh</span>
                    </a>
                  ) : (
                    <span className="flex-1 text-center text-[11px] text-stone-500 font-medium">
                      Đang chọn kênh này
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={isDisconnecting}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestDisconnect(channel);
                    }}
                    title="Hủy liên kết kênh"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FaTrash className="text-[10px]" />
                    <span>Gỡ kênh</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
