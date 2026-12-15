"use client";

import React from "react";
import Link from "next/link";
import { FaCheckCircle, FaCog, FaExclamationTriangle, FaMicrochip } from "react-icons/fa";
import { useLocalBrainStatus } from "@/src/features/creator/dubbing/hook/useLocalBrainStatus";

const FALLBACK_STYLES = [
  { id: "natural_genz", label: "Tự nhiên đời thường / Khẩu ngữ Douyin" },
  { id: "cinematic_standard", label: "Phim ảnh chuẩn mực & Cảm xúc" },
  { id: "ancient_hanviet", label: "Cổ trang / Tiên hiệp / Đạo sĩ" },
  { id: "fast_review", label: "Review phim / Kể chuyện tốc độ cao" },
];

interface LocalBrainStatusCardProps {
  stylePreset: string;
  onChangeStylePreset: (val: string) => void;
  translationMode: string;
  onChangeTranslationMode: (val: string) => void;
}

export const LocalBrainStatusCard: React.FC<LocalBrainStatusCardProps> = ({
  stylePreset,
  onChangeStylePreset,
  translationMode,
  onChangeTranslationMode,
}) => {
  const { data: statusData } = useLocalBrainStatus();
  const isOnline = statusData?.online ?? false;
  const modelName = statusData?.configured_model || "qwen3:4b";
  const presets = statusData?.style_presets?.length ? statusData.style_presets : FALLBACK_STYLES;

  return (
    <div className="p-3 bg-emerald-50/60 border border-emerald-200/80 rounded-xl space-y-2.5 text-[11px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-950 font-bold">
          <FaMicrochip className="text-emerald-600 text-xs shrink-0" />
          <span>Đầu Não AI Vietsub:</span>
          {translationMode === "local_agent" ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800 text-[10px]">
              {isOnline ? (
                <FaCheckCircle className="text-emerald-500 text-[10px]" />
              ) : (
                <FaExclamationTriangle className="text-amber-500 text-[10px]" />
              )}
              <span>Local {modelName} (0 API Key)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
              Cloud Key Pool (Tùy chọn)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={translationMode}
            onChange={(e) => onChangeTranslationMode(e.target.value)}
            className="px-2 py-1 rounded-lg border border-emerald-200 bg-white text-[11px] font-semibold text-gray-800 outline-none"
          >
            <option value="local_agent">Local Brain (0 Key)</option>
            <option value="cloud_pool">Cloud Keys (Dự phòng)</option>
          </select>
          <Link
            href="/creator/settings"
            className="font-bold text-emerald-700 hover:text-emerald-900 underline inline-flex items-center gap-1"
          >
            <FaCog className="text-[10px]" /> Chi tiết
          </Link>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-emerald-200/60">
        <span className="font-semibold text-gray-700">Văn phong Vietsub:</span>
        <select
          value={stylePreset}
          onChange={(e) => onChangeStylePreset(e.target.value)}
          className="sm:w-72 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-800 outline-none focus:ring-1 focus:ring-emerald-500"
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
