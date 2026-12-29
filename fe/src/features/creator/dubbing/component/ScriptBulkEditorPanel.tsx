"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  FaCheck,
  FaClipboard,
  FaCopy,
  FaExclamationTriangle,
  FaMagic,
  FaUndo,
} from "react-icons/fa";
import { toast } from "sonner";
import { SubtitleSegment } from "../type/dubbing.type";
import {
  buildBulkChunkRanges,
  buildExternalAiTranslationPrompt,
  formatSegmentsForBulkText,
  parseBulkTranslatedText,
} from "../service/dubbing.script.bulk";

interface ScriptBulkEditorPanelProps {
  segments: SubtitleSegment[];
  videoTitle?: string;
  onApplyBulkUpdates: (updatesBySegId: Record<number, string>, matchedCount: number) => void;
  canUndoBulk: boolean;
  onUndoBulk: () => void;
}

export const ScriptBulkEditorPanel: React.FC<ScriptBulkEditorPanelProps> = ({
  segments,
  videoTitle,
  onApplyBulkUpdates,
  canUndoBulk,
  onUndoBulk,
}) => {
  const ranges = useMemo(() => buildBulkChunkRanges(segments.length, 150), [segments.length]);
  const [rangeIdx, setRangeIdx] = useState(0);
  const [includeTiming, setIncludeTiming] = useState(true);
  const activeRange = ranges[Math.min(rangeIdx, ranges.length - 1)] || ranges[0];

  const originText = useMemo(
    () => formatSegmentsForBulkText(segments, "text_origin", activeRange, includeTiming),
    [segments, activeRange, includeTiming]
  );

  const syncedTranslatedText = useMemo(
    () => formatSegmentsForBulkText(segments, "text_translated", activeRange, false),
    [segments, activeRange]
  );

  const [bulkInput, setBulkInput] = useState(syncedTranslatedText);

  useEffect(() => {
    setBulkInput(syncedTranslatedText);
  }, [syncedTranslatedText]);

  const parseResult = useMemo(
    () => parseBulkTranslatedText(bulkInput, segments, activeRange),
    [bulkInput, segments, activeRange]
  );

  const rangeTotal = activeRange ? activeRange.endIdx - activeRange.startIdx : segments.length;

  const copyText = async (content: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(content);
      toast.success(successMsg);
    } catch {
      toast.error("Trình duyệt không cho phép sao chép tự động, hãy bôi đen và nhấn Ctrl+C.");
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.warning("Clipboard đang trống.");
        return;
      }
      setBulkInput(text);
      toast.info("Đã dán toàn bộ nội dung từ clipboard — kiểm tra số dòng khớp rồi bấm Áp dụng.");
    } catch {
      toast.error("Không đọc được clipboard, hãy bấm vào ô bên phải và nhấn Ctrl+V.");
    }
  };

  const handleApply = () => {
    if (parseResult.matchedCount === 0) {
      toast.warning("Chưa nhận diện được dòng nào hợp lệ để áp dụng.");
      return;
    }
    onApplyBulkUpdates(parseResult.updatesBySegId, parseResult.matchedCount);
  };

  return (
    <div className="p-4 sm:p-5 space-y-3 bg-slate-50/40">
      {/* Thanh chọn phạm vi khúc & thao tác nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-700 mr-1">Phạm vi:</span>
          {ranges.map((r, idx) => (
            <button
              key={r.label}
              type="button"
              onClick={() => setRangeIdx(idx)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                rangeIdx === idx
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeTiming}
            onChange={(e) => setIncludeTiming(e.target.checked)}
            className="w-3.5 h-3.5 accent-indigo-600"
          />
          Kèm mốc giây &amp; thời lượng khi copy gốc
        </label>
      </div>

      {/* 2 cột toàn văn: Trái = Gốc Tiếng Trung | Phải = Ô dán/sửa toàn bộ Tiếng Việt */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* CỘT TRÁI: TOÀN BỘ VĂN BẢN GỐC */}
        <div className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900">
                Toàn Bộ Văn Bản Gốc ({rangeTotal} dòng)
              </h3>
              <p className="text-[10px] text-slate-500">
                Copy 1 lượt đưa ChatGPT / Gemini / Claude để dịch liền mạch toàn tập
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    buildExternalAiTranslationPrompt(segments, videoTitle, activeRange, includeTiming),
                    `Đã copy ${rangeTotal} dòng gốc + Prompt chuẩn dịch AI! Dán thẳng vào ChatGPT/Gemini.`
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-colors"
                title="Copy toàn bộ thoại gốc kèm sẵn câu lệnh yêu cầu AI giữ nguyên mã [#số]"
              >
                <FaMagic className="text-[10px]" /> Copy Gốc + Prompt AI
              </button>
              <button
                type="button"
                onClick={() => copyText(originText, `Đã copy ${rangeTotal} dòng văn bản gốc!`)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
              >
                <FaCopy className="text-[10px]" /> Copy Gốc
              </button>
            </div>
          </div>

          <textarea
            readOnly
            value={originText}
            rows={15}
            spellCheck={false}
            className="w-full flex-1 min-h-[340px] p-3 text-xs font-mono leading-relaxed text-slate-800 bg-slate-50/30 focus:outline-none resize-y"
          />
        </div>

        {/* CỘT PHẢI: Ô CHỈNH SỬA / DÁN TOÀN BỘ BẢN DỊCH TIẾNG VIỆT */}
        <div className="bg-white border border-blue-200 rounded-xl flex flex-col overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-blue-100 bg-blue-50/50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-blue-950">
                Toàn Bộ Bản Dịch Tiếng Việt (Sửa hoặc Dán 1 Lượt)
              </h3>
              <p className="text-[10px] text-blue-700/80">
                Giữ mã [#1], [#2]... đầu mỗi dòng (hoặc dán đúng thứ tự dòng) rồi bấm Áp dụng
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => copyText(bulkInput, "Đã copy toàn bộ bản dịch tiếng Việt!")}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold"
              >
                <FaCopy className="text-[10px]" /> Copy Việt
              </button>
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
              >
                <FaClipboard className="text-[10px]" /> Dán Toàn Bộ
              </button>
            </div>
          </div>

          <textarea
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            rows={15}
            spellCheck={false}
            placeholder="[#1] Câu dịch tiếng Việt dòng 1&#10;[#2] Câu dịch tiếng Việt dòng 2..."
            className="w-full flex-1 min-h-[340px] p-3 text-xs font-mono leading-relaxed text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500/20 resize-y"
          />
        </div>
      </div>

      {/* Thanh đối soát khớp dòng realtime + nút Áp dụng & Hoàn tác */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {parseResult.missingNumbers.length === 0 && parseResult.matchedCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <FaCheck className="text-emerald-600" />
              Khớp chuẩn {parseResult.matchedCount}/{rangeTotal} dòng (
              {parseResult.mode === "numbered" ? "khớp mã [#số]" : "khớp theo thứ tự dòng"})
              {parseResult.changedCount > 0 && ` • ${parseResult.changedCount} câu thay đổi`}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
              <FaExclamationTriangle className="text-amber-500 shrink-0" />
              Nhận diện {parseResult.matchedCount}/{rangeTotal} dòng
              {parseResult.missingNumbers.length > 0 && (
                <span className="font-normal text-amber-800">
                  (còn thiếu {parseResult.missingNumbers.length} dòng:{" "}
                  {parseResult.missingNumbers.slice(0, 6).map((n) => `#${n}`).join(", ")}
                  {parseResult.missingNumbers.length > 6 ? "..." : ""} — sẽ giữ nguyên bản cũ)
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {canUndoBulk && (
            <button
              type="button"
              onClick={onUndoBulk}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              <FaUndo className="text-[10px]" /> Hoàn tác áp dụng
            </button>
          )}
          <button
            type="button"
            disabled={parseResult.matchedCount === 0 || parseResult.changedCount === 0}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors disabled:opacity-40"
          >
            <FaCheck className="text-[11px]" />
            Áp Dụng {parseResult.changedCount > 0 ? `${parseResult.changedCount} Câu Đã Sửa` : "Vào Kịch Bản"}
          </button>
        </div>
      </div>
    </div>
  );
};
