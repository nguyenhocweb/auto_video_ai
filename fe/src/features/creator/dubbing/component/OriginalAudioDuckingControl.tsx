"use client";

import React from "react";
import { FaVolumeMute, FaVolumeUp } from "react-icons/fa";

interface OriginalAudioDuckingControlProps {
  keepOrigAudio: boolean;
  onChangeKeepOrigAudio: (v: boolean) => void;
  origAudioVolume: number;
  onChangeOrigAudioVolume: (v: number) => void;
  origAudioDuckVolume: number;
  onChangeOrigAudioDuckVolume: (v: number) => void;
  compact?: boolean;
}

const DUCK_PRESETS = [
  { label: "Chuẩn (90% → 18%)", base: 0.9, duck: 0.18 },
  { label: "Rõ tiếng gốc (100% → 25%)", base: 1.0, duck: 0.25 },
  { label: "Nền êm (70% → 12%)", base: 0.7, duck: 0.12 },
];

export const OriginalAudioDuckingControl: React.FC<OriginalAudioDuckingControlProps> = ({
  keepOrigAudio,
  onChangeKeepOrigAudio,
  origAudioVolume,
  onChangeOrigAudioVolume,
  origAudioDuckVolume,
  onChangeOrigAudioDuckVolume,
  compact = false,
}) => {
  const safeDuck = Math.min(origAudioDuckVolume, origAudioVolume);

  return (
    <div
      className={`rounded-xl border transition-colors ${
        keepOrigAudio ? "border-emerald-300/90 bg-emerald-50/35" : "border-slate-200 bg-white"
      } ${compact ? "p-2.5 space-y-2" : "p-3.5 space-y-3"}`}
    >
      <label className="flex items-center justify-between gap-3 cursor-pointer">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              keepOrigAudio ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
            }`}
          >
            {keepOrigAudio ? <FaVolumeUp className="text-xs" /> : <FaVolumeMute className="text-xs" />}
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-bold text-slate-900">
              Giữ âm thanh gốc video (tự hạ nhỏ khi có giọng đọc)
            </span>
            <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
              {keepOrigAudio
                ? "Đoạn không có lời giữ nguyên tiếng gốc rõ ràng; khi bắt đầu thuyết minh tự hạ êm xuống nền nhỏ, không biến mất."
                : "Đang tắt tiếng video gốc (chỉ phát giọng thuyết minh tiếng Việt & nhạc BGM đã chọn)."}
            </span>
          </div>
        </div>
        <span className="relative inline-flex items-center shrink-0">
          <input
            type="checkbox"
            checked={keepOrigAudio}
            onChange={(e) => onChangeKeepOrigAudio(e.target.checked)}
            className="sr-only peer"
          />
          <span className="w-10 h-5 bg-slate-200 rounded-full peer peer-checked:bg-emerald-600 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5 shadow-inner" />
        </span>
      </label>

      {keepOrigAudio && (
        <div className="pt-2 border-t border-emerald-200/70 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-slate-700 font-semibold">Khi không có thoại (đoạn nghỉ):</span>
                <span className="font-bold text-emerald-700">{Math.round(origAudioVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={origAudioVolume}
                onChange={(e) => {
                  const nextBase = parseFloat(e.target.value);
                  onChangeOrigAudioVolume(nextBase);
                  if (origAudioDuckVolume > nextBase) {
                    onChangeOrigAudioDuckVolume(Math.min(0.6, nextBase));
                  }
                }}
                className="w-full accent-emerald-600 h-1.5 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-slate-700 font-semibold">Khi đang thuyết minh (hạ nhỏ):</span>
                <span className="font-bold text-emerald-700">{Math.round(safeDuck * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.0"
                max={Math.min(0.6, origAudioVolume)}
                step="0.02"
                value={safeDuck}
                onChange={(e) => onChangeOrigAudioDuckVolume(parseFloat(e.target.value))}
                className="w-full accent-emerald-600 h-1.5 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DUCK_PRESETS.map((p) => {
              const active =
                Math.abs(origAudioVolume - p.base) < 0.03 &&
                Math.abs(safeDuck - p.duck) < 0.02;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    onChangeOrigAudioVolume(p.base);
                    onChangeOrigAudioDuckVolume(p.duck);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:border-emerald-300"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
