"use client";

import React from "react";
import { FaHashtag, FaListOl, FaLanguage, FaEye, FaCopy, FaFacebook, FaYoutube } from "react-icons/fa";
import { PlatformTitleConfig } from "../type/automation.type";

interface PlatformTitleCardProps {
  platform: "facebook" | "youtube";
  config: PlatformTitleConfig;
  onChange: (next: PlatformTitleConfig) => void;
  onCopyToOther?: () => void;
}

export const PlatformTitleCard: React.FC<PlatformTitleCardProps> = ({
  platform,
  config,
  onChange,
  onCopyToOther,
}) => {
  const isFacebook = platform === "facebook";
  const isAutoNumber = config.title_mode === "auto_number";
  const cleanPrefix = (config.custom_title_prefix || "Bài đăng").trim();
  const cleanTags = (config.hashtags || "").trim();

  const accentBorder = isFacebook ? "border-blue-500 bg-blue-50/50 text-blue-900 ring-blue-500/20" : "border-red-500 bg-red-50/50 text-red-900 ring-red-500/20";
  const accentIcon = isFacebook ? "text-blue-600" : "text-red-600";
  const platformLabel = isFacebook ? "Facebook Reels / Feed" : "YouTube Shorts / Video";
  const otherLabel = isFacebook ? "YouTube" : "Facebook";

  const previewHeading = isAutoNumber ? `${cleanPrefix} 1` : "Bí quyết biến hóa cực đỉnh không thể bỏ qua";
  const previewExtraTag = !isAutoNumber && config.auto_add_title_tag ? "#BiQuyetBienHoaCucDinh" : "";
  const mergedTags = [previewExtraTag, cleanTags].filter(Boolean).join(" ").trim();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[11px] text-gray-800">
          {isFacebook ? (
            <FaFacebook className="text-blue-600 text-sm" />
          ) : (
            <FaYoutube className="text-red-600 text-sm" />
          )}
          <span>Quy cách đặt tiêu đề riêng cho {platformLabel}:</span>
        </div>

        {onCopyToOther && (
          <button
            type="button"
            onClick={onCopyToOther}
            className="text-[10px] font-semibold text-gray-500 hover:text-gray-800 bg-white border border-gray-200 hover:border-gray-300 px-2 py-1 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            title={`Áp dụng nhanh cấu hình này sang ${otherLabel}`}
          >
            <FaCopy className="text-[9px]" />
            <span>Chép sang {otherLabel}</span>
          </button>
        )}
      </div>

      {/* 2 lựa chọn chế độ tiêu đề */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange({ ...config, title_mode: "auto_number" })}
          className={`p-2.5 rounded-xl border text-left flex items-start gap-2 transition-all cursor-pointer ${
            isAutoNumber
              ? `${accentBorder} ring-1`
              : "border-gray-200 bg-white hover:bg-gray-100/80 text-gray-700"
          }`}
        >
          <FaListOl className={`text-xs mt-0.5 shrink-0 ${isAutoNumber ? accentIcon : "text-gray-400"}`} />
          <div>
            <p className="font-bold text-[11px]">Đăng theo thứ tự (Đánh số)</p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              Tự tăng {cleanPrefix} 1, {cleanPrefix} 2... Tránh tên rác, gọn đẹp
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...config, title_mode: "original_title" })}
          className={`p-2.5 rounded-xl border text-left flex items-start gap-2 transition-all cursor-pointer ${
            !isAutoNumber
              ? `${accentBorder} ring-1`
              : "border-gray-200 bg-white hover:bg-gray-100/80 text-gray-700"
          }`}
        >
          <FaLanguage className={`text-xs mt-0.5 shrink-0 ${!isAutoNumber ? accentIcon : "text-gray-400"}`} />
          <div>
            <p className="font-bold text-[11px]">Dịch theo đề tài (Tên Douyin)</p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              Tự động dịch tiêu đề tiếng Trung gốc sang tiếng Việt tự nhiên
            </p>
          </div>
        </button>
      </div>

      {/* Tiền tố hoặc Tự động thêm tag theo tên dịch */}
      {isAutoNumber ? (
        <div>
          <label className="block text-[11px] text-gray-600 mb-1">
            Tiền tố tiêu đề {isFacebook ? "Facebook" : "YouTube"} (tự tăng số: {cleanPrefix} 1, {cleanPrefix} 2...):
          </label>
          <input
            type="text"
            value={config.custom_title_prefix}
            onChange={(e) => onChange({ ...config, custom_title_prefix: e.target.value })}
            placeholder={isFacebook ? "Bài đăng" : "Bài đăng"}
            className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg outline-none focus:border-blue-500 text-xs font-medium"
          />
        </div>
      ) : (
        <label className="flex items-center gap-2 cursor-pointer font-semibold text-gray-800">
          <input
            type="checkbox"
            checked={config.auto_add_title_tag}
            onChange={(e) => onChange({ ...config, auto_add_title_tag: e.target.checked })}
            className="rounded text-blue-600 focus:ring-blue-500"
          />
          <span className="flex items-center gap-1 text-[11px]">
            <FaHashtag className={accentIcon} /> Tự động thêm hashtag theo đề tài đã dịch (vd: #BiQuyetBienHoa)
          </span>
        </label>
      )}

      {/* Hashtags bổ sung riêng cho nền tảng */}
      <div>
        <label className="block text-[11px] text-gray-600 mb-1">
          Hashtags riêng cho {platformLabel}:
        </label>
        <input
          type="text"
          value={config.hashtags}
          onChange={(e) => onChange({ ...config, hashtags: e.target.value })}
          placeholder={isFacebook ? "#Reels #Viral #Douyin" : "#Shorts #Viral #Douyin"}
          className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-lg outline-none focus:border-blue-500 text-xs font-medium"
        />
      </div>

      {/* Live Preview riêng cho nền tảng */}
      <div className="pt-2 border-t border-gray-200/80">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1">
          <FaEye className="text-gray-400" />
          <span>Xem trước hiển thị trên {platformLabel}:</span>
        </div>
        {isFacebook ? (
          <div className="p-2.5 rounded-lg bg-white border border-gray-200 text-gray-900 text-xs space-y-1">
            <p className="font-bold">{previewHeading}</p>
            {mergedTags && <p className="text-blue-600 font-medium text-[11px]">{mergedTags}</p>}
          </div>
        ) : (
          <div className="p-2.5 rounded-lg bg-white border border-gray-200 text-gray-900 font-bold text-xs truncate">
            {`${previewHeading} ${mergedTags}`.trim()}
          </div>
        )}
      </div>
    </div>
  );
};
