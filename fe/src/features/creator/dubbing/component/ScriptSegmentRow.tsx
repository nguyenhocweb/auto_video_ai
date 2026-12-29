"use client";

import React from "react";
import { FaClock, FaCopy, FaPlay, FaTrash, FaUndo } from "react-icons/fa";
import { toast } from "sonner";
import { computeSegmentWps, formatSecToMmSs } from "../service/dubbing.script.service";
import { SubtitleSegment } from "../type/dubbing.type";

interface ScriptSegmentRowProps {
  index: number;
  segment: SubtitleSegment;
  originalAiText: string;
  canSeekVideo: boolean;
  onChangeTranslated: (id: number, value: string) => void;
  onChangeTiming: (id: number, field: "start" | "end", value: number) => void;
  onRestoreOriginal: (id: number) => void;
  onRequestDelete: (id: number) => void;
  onSeekToSec: (sec: number) => void;
}

const SOURCE_LABELS: Record<string, string> = {
  ocr_groundtruth: "OCR",
  ocr_asr_repaired: "OCR+ASR",
  asr_voiceover: "ASR",
};

export const ScriptSegmentRow: React.FC<ScriptSegmentRowProps> = ({
  index,
  segment,
  originalAiText,
  canSeekVideo,
  onChangeTranslated,
  onChangeTiming,
  onRestoreOriginal,
  onRequestDelete,
  onSeekToSec,
}) => {
  const translated = segment.text_translated || "";
  const isEdited = translated.trim() !== originalAiText.trim();
  const isEmpty = translated.trim().length === 0;
  const wordCount = translated.trim() ? translated.trim().split(/\s+/).length : 0;
  const wps = computeSegmentWps(segment);
  const isTooFast = wps > 4.2 && !isEmpty;
  const duration = Math.max(0.1, Number((segment.end - segment.start).toFixed(2)));
  const sourceBadge = segment.source ? SOURCE_LABELS[segment.source] || segment.source : null;

  const handleCopyOrigin = () => {
    if (!segment.text_origin) return;
    navigator.clipboard.writeText(segment.text_origin);
    toast.success("Đã sao chép văn bản gốc!");
  };

  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-12 gap-3 px-4 py-3 border-b border-slate-100 transition-colors ${
        isEmpty
          ? "bg-rose-50/40"
          : isEdited
          ? "bg-blue-50/35"
          : "bg-white hover:bg-slate-50/70"
      }`}
    >
      {/* Cột 1: STT & Mốc thời gian giây */}
      <div className="lg:col-span-3 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center justify-center min-w-[30px] px-1.5 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold font-mono tabular-nums">
              #{index + 1}
            </span>
            {sourceBadge && (
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                {sourceBadge}
              </span>
            )}
            {segment.speaker_cue && (
              <span
                className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold truncate max-w-[115px]"
                title={segment.speaker_cue}
              >
                {segment.speaker_cue.split("(")[0].trim()}
              </span>
            )}
          </div>
          {canSeekVideo && (
            <button
              type="button"
              onClick={() => onSeekToSec(segment.start)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-semibold"
              title={`Tua video đến ${formatSecToMmSs(segment.start)}`}
            >
              <FaPlay className="text-[8px]" /> Phát
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-700">
            <FaClock className="text-slate-400 text-[10px] shrink-0" />
            <input
              type="number"
              step="0.1"
              min="0"
              value={segment.start}
              onChange={(e) => onChangeTiming(segment.id, "start", parseFloat(e.target.value) || 0)}
              aria-label={`Giây bắt đầu câu ${index + 1}`}
              className="w-16 px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-800 focus:outline-none focus:border-blue-500"
            />
            <span className="text-slate-400">→</span>
            <input
              type="number"
              step="0.1"
              min="0"
              value={segment.end}
              onChange={(e) => onChangeTiming(segment.id, "end", parseFloat(e.target.value) || 0)}
              aria-label={`Giây kết thúc câu ${index + 1}`}
              className="w-16 px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-800 focus:outline-none focus:border-blue-500"
            />
            <span className="text-[10px] text-slate-500">s</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono tabular-nums">
            <span className="text-slate-500">
              {formatSecToMmSs(segment.start)} ({duration}s)
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-semibold ${
                isEmpty
                  ? "bg-rose-100 text-rose-700"
                  : isTooFast
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {isEmpty ? "Trống" : `${wps} từ/s`}
            </span>
          </div>
        </div>
      </div>

      {/* Cột 2: Văn bản gốc (Tiếng Trung) */}
      <div className="lg:col-span-4 flex flex-col justify-between gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Văn bản gốc
          </span>
          {segment.text_origin && (
            <button
              type="button"
              onClick={handleCopyOrigin}
              className="text-slate-400 hover:text-slate-700 p-1 rounded"
              title="Sao chép văn bản gốc"
            >
              <FaCopy className="text-[10px]" />
            </button>
          )}
        </div>
        <div className="flex-1 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs text-slate-800 leading-relaxed break-words">
          {segment.text_origin || (
            <span className="text-slate-400 italic">Không có dữ liệu thoại gốc (từ file SRT)</span>
          )}
        </div>
      </div>

      {/* Cột 3: Bản đã dịch tiếng Việt (chỉnh sửa trực tiếp) */}
      <div className="lg:col-span-5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-blue-700">
              Bản đã dịch (Tiếng Việt)
            </span>
            {isEdited && (
              <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-semibold">
                Đã sửa
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono tabular-nums">
            <span>{wordCount} từ</span>
            {isEdited && (
              <button
                type="button"
                onClick={() => onRestoreOriginal(segment.id)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-sans font-semibold"
                title="Khôi phục bản dịch AI ban đầu"
              >
                <FaUndo className="text-[9px]" /> Gốc AI
              </button>
            )}
            <button
              type="button"
              onClick={() => onRequestDelete(segment.id)}
              className="p-1 rounded text-rose-500 hover:bg-rose-100 hover:text-rose-700"
              title="Xóa đoạn thoại này"
            >
              <FaTrash className="text-[10px]" />
            </button>
          </div>
        </div>
        <textarea
          rows={2}
          value={translated}
          onChange={(e) => onChangeTranslated(segment.id, e.target.value)}
          placeholder="Nhập hoặc chỉnh sửa lời thoại tiếng Việt..."
          className={`w-full rounded-lg border px-3 py-2 text-xs text-slate-900 leading-relaxed resize-y focus:outline-none focus:ring-2 transition-colors ${
            isEmpty
              ? "border-rose-300 bg-white focus:border-rose-500 focus:ring-rose-500/15"
              : isEdited
              ? "border-blue-400 bg-white focus:border-blue-600 focus:ring-blue-500/15"
              : "border-slate-200 bg-white focus:border-blue-500 focus:ring-blue-500/15"
          }`}
        />
      </div>
    </div>
  );
};
