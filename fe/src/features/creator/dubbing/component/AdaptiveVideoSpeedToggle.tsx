"use client";

import React from "react";
import { FaTachometerAlt } from "react-icons/fa";

interface AdaptiveVideoSpeedToggleProps {
  enabled: boolean;
  onChangeEnabled: (value: boolean) => void;
  minVideoSpeed: number;
  onChangeMinVideoSpeed: (speed: number) => void;
  compact?: boolean;
}

const SPEED_PRESETS = [
  { value: 0.75, label: "Mượt (0.75x)", hint: "Ưu tiên giữ nhịp hình ảnh" },
  { value: 0.65, label: "Cân bằng (0.65x)", hint: "Khuyên dùng • Khớp giọng tự nhiên" },
  { value: 0.55, label: "Đọc đủ (0.55x)", hint: "Ưu tiên câu thoại dày chữ" },
];

export const AdaptiveVideoSpeedToggle: React.FC<AdaptiveVideoSpeedToggleProps> = ({
  enabled,
  onChangeEnabled,
  minVideoSpeed,
  onChangeMinVideoSpeed,
  compact = false,
}) => {
  return (
    <div
      className={`rounded-xl border transition-colors ${
        enabled ? "border-blue-300 bg-blue-50/40" : "border-slate-200 bg-white"
      } ${compact ? "p-2.5 space-y-2" : "p-3.5 space-y-3"}`}
    >
      <label className="flex items-center justify-between gap-3 cursor-pointer">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              enabled ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            <FaTachometerAlt className="text-xs" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-bold text-slate-900">
              Tự giảm tốc độ video khớp giọng đọc
            </span>
            <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
              Làm chậm mượt hình ảnh ở câu thoại dài để giọng đọc tự nhiên (1.0x–1.22x), khớp cảnh &amp; không bị cắt chữ.
            </span>
          </div>
        </div>
        <span className="relative inline-flex items-center shrink-0">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onChangeEnabled(e.target.checked)}
            className="sr-only peer"
          />
          <span className="w-10 h-5 bg-slate-200 rounded-full peer peer-checked:bg-blue-600 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5 shadow-inner" />
        </span>
      </label>

      {enabled && (
        <div className="pt-2 border-t border-blue-200/70 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700">
              Sàn tốc độ hình ảnh thấp nhất:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {SPEED_PRESETS.map((preset) => {
                const active = Math.abs(minVideoSpeed - preset.value) < 0.02;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    title={preset.hint}
                    onClick={() => onChangeMinVideoSpeed(preset.value)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      active
                        ? "bg-blue-600 text-white shadow-2xs"
                        : "bg-white border border-slate-200 text-slate-700 hover:border-blue-300"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[10px] text-slate-500">
            Cảnh không thoại vẫn giữ 1.0x; phụ đề Vietsub, dải mờ che chữ gốc và nhạc nền tự đồng bộ theo thời lượng mới.
          </p>
        </div>
      )}
    </div>
  );
};
