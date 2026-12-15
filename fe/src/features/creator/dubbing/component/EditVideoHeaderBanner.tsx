"use client";

import React from "react";
import Link from "next/link";
import {
  FaCheckCircle,
  FaCloudUploadAlt,
  FaCog,
  FaExclamationTriangle,
  FaMicrochip,
  FaServer,
} from "react-icons/fa";
import { useLocalBrainStatus } from "@/src/features/creator/dubbing/hook/useLocalBrainStatus";
import { AI_BASE_URL } from "@/src/core/api/axios-instance";

export const EditVideoHeaderBanner: React.FC = () => {
  const { data: statusData, isError } = useLocalBrainStatus();
  const isOnline = Boolean(statusData?.online && !isError);
  const modelName = statusData?.configured_model || "vietsub-qwen2.5-1.5b-lora";
  const vramFreeMb = statusData?.vram?.free_mb;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Edit Video Vietsub &amp; Thuyết Minh
          </h1>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <FaServer className="text-[10px]" /> Server AI Máy Cá Nhân
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <FaCloudUploadAlt className="text-[10px]" /> Tự động lưu Cloudinary
          </span>
        </div>
        <p className="text-xs sm:text-sm text-slate-500">
          Dán link video tải về • Chọn Vietsub / Thuyết minh / Kết hợp cả hai • Giọng đọc AI • Ghép nhiều nhạc nền BGM &amp; Lặp hết video • Đầu não AI Agent Vietsub (0 API Key)
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-xs">
          <FaMicrochip className={isOnline ? "text-emerald-600" : "text-amber-500"} />
          <div>
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              {isOnline ? (
                <FaCheckCircle className="text-emerald-500 text-[11px]" />
              ) : (
                <FaExclamationTriangle className="text-amber-500 text-[11px]" />
              )}
              <span>AI Agent: {modelName}</span>
            </div>
            <div className="text-[10px] text-slate-500">
              Endpoint: {AI_BASE_URL}
              {typeof vramFreeMb === "number" && vramFreeMb > 0 ? ` • VRAM trống ${vramFreeMb} MB` : ""}
            </div>
          </div>
        </div>

        <Link
          href="/creator/settings"
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors"
        >
          <FaCog className="text-slate-500" /> Cấu hình AI
        </Link>
      </div>
    </div>
  );
};
