"use client";

import React, { useState, useEffect } from "react";
import { FaFacebook, FaYoutube } from "react-icons/fa";
import { toast } from "sonner";
import { AutomationCampaign, PlatformTitleConfig } from "../type/automation.type";
import { PlatformTitleCard } from "./PlatformTitleCard";

export const DEFAULT_FB_TITLE_CONFIG: PlatformTitleConfig = {
  title_mode: "auto_number",
  custom_title_prefix: "Bài đăng",
  hashtags: "#Reels #Viral #Douyin",
  auto_add_title_tag: true,
};

export const DEFAULT_YT_TITLE_CONFIG: PlatformTitleConfig = {
  title_mode: "auto_number",
  custom_title_prefix: "Bài đăng",
  hashtags: "#Shorts #Viral #Douyin",
  auto_add_title_tag: true,
};

export function resolveInitialPlatformTitleConfig(
  initialData: AutomationCampaign | null | undefined,
  platform: "facebook" | "youtube"
): PlatformTitleConfig {
  const defaults = platform === "facebook" ? DEFAULT_FB_TITLE_CONFIG : DEFAULT_YT_TITLE_CONFIG;
  if (!initialData) return { ...defaults };

  const specific = platform === "facebook" ? initialData.fb_title_config : initialData.yt_title_config;
  if (specific) {
    return {
      title_mode: specific.title_mode || "auto_number",
      custom_title_prefix: specific.custom_title_prefix || "Bài đăng",
      hashtags: specific.hashtags ?? defaults.hashtags,
      auto_add_title_tag: specific.auto_add_title_tag ?? true,
    };
  }

  return {
    title_mode: initialData.title_mode || "auto_number",
    custom_title_prefix: initialData.custom_title_prefix || "Bài đăng",
    hashtags: initialData.hashtags ?? defaults.hashtags,
    auto_add_title_tag: initialData.auto_add_title_tag ?? true,
  };
}

interface HashtagConfigSectionProps {
  fbConfig: PlatformTitleConfig;
  onChangeFbConfig: (val: PlatformTitleConfig) => void;
  ytConfig: PlatformTitleConfig;
  onChangeYtConfig: (val: PlatformTitleConfig) => void;
  fbTargetsCount?: number;
  ytTargetsCount?: number;
}

export const HashtagConfigSection: React.FC<HashtagConfigSectionProps> = ({
  fbConfig,
  onChangeFbConfig,
  ytConfig,
  onChangeYtConfig,
  fbTargetsCount = 0,
  ytTargetsCount = 0,
}) => {
  const [activeTab, setActiveTab] = useState<"facebook" | "youtube">("facebook");

  // Nếu chỉ chọn YouTube mà chưa chọn Facebook -> tự mở tab YouTube cho tiện
  useEffect(() => {
    if (fbTargetsCount === 0 && ytTargetsCount > 0) {
      setActiveTab("youtube");
    } else if (fbTargetsCount > 0 && ytTargetsCount === 0) {
      setActiveTab("facebook");
    }
  }, [fbTargetsCount, ytTargetsCount]);

  const modeLabel = (cfg: PlatformTitleConfig) =>
    cfg.title_mode === "auto_number" ? "Theo thứ tự" : "Dịch đề tài";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block font-bold text-gray-800 text-xs">
          Tiêu đề bài đăng &amp; Hashtags (Cấu hình riêng từng nền tảng):
        </label>
        <span className="text-[10px] font-medium text-gray-500">
          Mỗi mạng xã hội chọn độc lập: Đánh số hoặc Dịch theo đề tài
        </span>
      </div>

      <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 space-y-3.5 text-xs">
        {/* Thanh chuyển nền tảng Facebook / YouTube */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-white rounded-xl border border-gray-200">
          <button
            type="button"
            onClick={() => setActiveTab("facebook")}
            className={`px-3 py-2 rounded-lg flex items-center justify-between gap-2 transition-all cursor-pointer ${
              activeTab === "facebook"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <span className="flex items-center gap-1.5 font-bold text-xs">
              <FaFacebook className={activeTab === "facebook" ? "text-white" : "text-blue-600"} />
              <span>Facebook{fbTargetsCount > 0 ? ` (${fbTargetsCount})` : ""}</span>
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                activeTab === "facebook" ? "bg-white/20 text-white" : "bg-blue-50 text-blue-700"
              }`}
            >
              {modeLabel(fbConfig)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("youtube")}
            className={`px-3 py-2 rounded-lg flex items-center justify-between gap-2 transition-all cursor-pointer ${
              activeTab === "youtube"
                ? "bg-red-600 text-white shadow-xs"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <span className="flex items-center gap-1.5 font-bold text-xs">
              <FaYoutube className={activeTab === "youtube" ? "text-white" : "text-red-600"} />
              <span>YouTube{ytTargetsCount > 0 ? ` (${ytTargetsCount})` : ""}</span>
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                activeTab === "youtube" ? "bg-white/20 text-white" : "bg-red-50 text-red-700"
              }`}
            >
              {modeLabel(ytConfig)}
            </span>
          </button>
        </div>

        {/* Nội dung cấu hình riêng cho nền tảng đang chọn */}
        {activeTab === "facebook" ? (
          <PlatformTitleCard
            platform="facebook"
            config={fbConfig}
            onChange={onChangeFbConfig}
            onCopyToOther={() => {
              onChangeYtConfig({ ...fbConfig });
              toast.success("Đã sao chép cấu hình tiêu đề Facebook sang YouTube!");
            }}
          />
        ) : (
          <PlatformTitleCard
            platform="youtube"
            config={ytConfig}
            onChange={onChangeYtConfig}
            onCopyToOther={() => {
              onChangeFbConfig({ ...ytConfig });
              toast.success("Đã sao chép cấu hình tiêu đề YouTube sang Facebook!");
            }}
          />
        )}
      </div>
    </div>
  );
};
