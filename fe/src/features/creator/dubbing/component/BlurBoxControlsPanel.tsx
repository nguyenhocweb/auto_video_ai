"use client";

import React from "react";
import { FaMagic, FaPlus, FaRobot, FaSlidersH, FaTrash, FaVectorSquare } from "react-icons/fa";
import { BlurMode, ManualBlurBox } from "../type/dubbing.type";

interface BlurBoxControlsPanelProps {
  blurMode: BlurMode;
  onChangeBlurMode: (mode: BlurMode) => void;
  blurRadius: number;
  onChangeBlurRadius: (r: number) => void;
  boxes: ManualBlurBox[];
  selectedBoxId: string;
  onSelectBox: (id: string) => void;
  onAddBox: () => void;
  onApplyAiSuggestions: () => void;
  onUpdateBox: (id: string, patch: Partial<ManualBlurBox>) => void;
  onRemoveBox: (id: string) => void;
  onClearAll: () => void;
  hasPreviewLoaded: boolean;
  currentVideoSec?: number;
}

export const BlurBoxControlsPanel: React.FC<BlurBoxControlsPanelProps> = ({
  blurMode,
  onChangeBlurMode,
  blurRadius,
  onChangeBlurRadius,
  boxes,
  selectedBoxId,
  onSelectBox,
  onAddBox,
  onApplyAiSuggestions,
  onUpdateBox,
  onRemoveBox,
  onClearAll,
  hasPreviewLoaded,
  currentVideoSec = 0,
}) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
      {/* Chọn giữa Kéo thả thủ công vs Tự động */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5">
          <button
            type="button"
            onClick={() => onChangeBlurMode("manual")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
              blurMode === "manual" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FaVectorSquare className="text-amber-600" /> Kéo Thả Khung Thủ Công
          </button>
          <button
            type="button"
            onClick={() => onChangeBlurMode("auto")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
              blurMode === "auto" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FaRobot className="text-blue-600" /> AI Tự Động Dò Khung
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-600 flex items-center gap-1">
            <FaSlidersH className="text-[10px]" /> Độ mờ:
          </span>
          <input
            type="range"
            min={10}
            max={42}
            step={2}
            value={blurRadius}
            onChange={(e) => onChangeBlurRadius(parseInt(e.target.value, 10))}
            className="w-24 accent-amber-600 h-1.5 cursor-pointer"
          />
          <span className="font-bold text-slate-800 w-7 text-right">{blurRadius}</span>
        </div>
      </div>

      {blurMode === "auto" ? (
        <div className="rounded-lg bg-blue-50/70 border border-blue-200/70 px-3 py-2 text-[11px] text-blue-900">
          AI tự động quét nét chữ (hỗ trợ cả chữ trắng lẫn chữ vàng/cam anime) và gom cụm vị trí phụ đề gốc trước khi ghép Vietsub.
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onAddBox}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1"
              >
                <FaPlus className="text-[10px]" /> Thêm Khung Mờ
              </button>
              {hasPreviewLoaded && (
                <button
                  type="button"
                  onClick={onApplyAiSuggestions}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-[11px] font-semibold flex items-center gap-1"
                >
                  <FaMagic className="text-indigo-600 text-[10px]" /> Lấy Khung Gợi Ý AI
                </button>
              )}
              {boxes.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold flex items-center gap-1"
                >
                  <FaTrash className="text-[10px]" /> Xóa Hết
                </button>
              )}
            </div>
            <span className="text-[11px] text-slate-500">
              {boxes.length}/8 khung • Kéo chuột trực tiếp trên video để vẽ thêm
            </span>
          </div>

          {boxes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2 text-[11px] text-amber-900">
              {hasPreviewLoaded
                ? "Chưa có khung nào. Hãy bấm '+ Thêm Khung Mờ' hoặc kéo chuột trực tiếp lên vùng chữ trên video ở trên."
                : "Hãy bấm 'Tải Video & Xem Khung' ở ô Link phía trên để hiện video ra kéo thả chính xác, hoặc bấm '+ Thêm Khung Mờ' tạo khung mặc định."}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {boxes.map((box, idx) => {
                const isTimed = box.start_sec != null || box.end_sec != null;
                return (
                  <div
                    key={box.id}
                    onClick={() => onSelectBox(box.id)}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 cursor-pointer ${
                      box.id === selectedBoxId
                        ? "bg-white border-amber-400 ring-1 ring-amber-300"
                        : "bg-white/80 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-mono text-slate-700">
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">#{idx + 1}</span>
                      <span>
                        X:{Math.round(box.xmin * 100)}–{Math.round(box.xmax * 100)}% • Y:{Math.round(box.ymin * 100)}–{Math.round(box.ymax * 100)}%
                      </span>
                    </div>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={isTimed ? "timed" : "all"}
                        onChange={(e) => {
                          if (e.target.value === "all") {
                            onUpdateBox(box.id, { start_sec: null, end_sec: null, always_on: true });
                          } else {
                            const st = Math.max(0, +currentVideoSec.toFixed(1));
                            onUpdateBox(box.id, { start_sec: st, end_sec: +(st + 5).toFixed(1), always_on: true });
                          }
                        }}
                        className="border border-slate-200 rounded px-1.5 py-0.5 bg-slate-50 text-[11px]"
                      >
                        <option value="all">Che toàn video</option>
                        <option value="timed">Chỉ khoảng giây</option>
                      </select>
                      {isTimed && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            value={box.start_sec ?? 0}
                            onChange={(e) => onUpdateBox(box.id, { start_sec: Math.max(0, parseFloat(e.target.value) || 0) })}
                            className="w-14 border border-slate-200 rounded px-1 py-0.5 text-center"
                          />
                          <span>→</span>
                          <input
                            type="number"
                            min={0.5}
                            step={0.5}
                            value={box.end_sec ?? 5}
                            onChange={(e) => onUpdateBox(box.id, { end_sec: Math.max(0.5, parseFloat(e.target.value) || 0.5) })}
                            className="w-14 border border-slate-200 rounded px-1 py-0.5 text-center"
                          />
                          <span>s</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveBox(box.id)}
                        className="text-rose-600 hover:text-rose-800 px-1 font-bold"
                        title="Xóa khung"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
