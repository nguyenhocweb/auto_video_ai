"use client";

import React from "react";
import {
  FaAlignLeft,
  FaExchangeAlt,
  FaExclamationTriangle,
  FaListUl,
  FaSearch,
  FaTimes,
  FaUndo,
  FaVideo,
} from "react-icons/fa";
import { ScriptViewMode } from "../hook/useDubbingScriptReviewState";

export type ScriptFilterMode = "all" | "issues" | "edited";

interface ScriptReviewToolbarProps {
  viewMode: ScriptViewMode;
  onChangeViewMode: (mode: ScriptViewMode) => void;
  totalCount: number;
  filteredCount: number;
  issueCount: number;
  editedCount: number;
  totalDurationSec: number;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  filterMode: ScriptFilterMode;
  onFilterChange: (mode: ScriptFilterMode) => void;
  showReplaceBar: boolean;
  onToggleReplaceBar: () => void;
  findText: string;
  onFindTextChange: (val: string) => void;
  replaceText: string;
  onReplaceTextChange: (val: string) => void;
  onApplyReplaceAll: () => void;
  canUndoReplace: boolean;
  onUndoReplace: () => void;
  hasPreviewVideo: boolean;
  showVideoPreview: boolean;
  onToggleVideoPreview: () => void;
}

export const ScriptReviewToolbar: React.FC<ScriptReviewToolbarProps> = ({
  viewMode,
  onChangeViewMode,
  totalCount,
  filteredCount,
  issueCount,
  editedCount,
  totalDurationSec,
  searchQuery,
  onSearchChange,
  filterMode,
  onFilterChange,
  showReplaceBar,
  onToggleReplaceBar,
  findText,
  onFindTextChange,
  replaceText,
  onReplaceTextChange,
  onApplyReplaceAll,
  canUndoReplace,
  onUndoReplace,
  hasPreviewVideo,
  showVideoPreview,
  onToggleVideoPreview,
}) => {
  const mins = Math.floor(totalDurationSec / 60);
  const secs = Math.floor(totalDurationSec % 60);
  const durLabel = `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;

  return (
    <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 space-y-2.5 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Chuyển đổi nhanh Chỉnh từng dòng vs Toàn bộ (Copy / Dán 1 lượt) */}
          <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewMode("rows")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                viewMode === "rows"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FaListUl className="text-[10px]" /> Từng dòng
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode("bulk")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                viewMode === "bulk"
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-indigo-700 hover:text-indigo-900"
              }`}
            >
              <FaAlignLeft className="text-[10px]" /> Toàn bộ (Copy / Dán 1 lượt)
            </button>
          </div>

          {viewMode === "rows" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onFilterChange("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filterMode === "all"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                Tất cả ({totalCount})
              </button>
              <button
                type="button"
                onClick={() => onFilterChange("issues")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filterMode === "issues"
                    ? "bg-amber-600 text-white"
                    : "bg-white text-amber-700 border border-amber-200 hover:bg-amber-50"
                }`}
              >
                <FaExclamationTriangle className="text-[11px]" />
                Cần rà soát ({issueCount})
              </button>
              <button
                type="button"
                onClick={() => onFilterChange("edited")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filterMode === "edited"
                    ? "bg-blue-600 text-white"
                    : "bg-white text-blue-700 border border-blue-200 hover:bg-blue-50"
                }`}
              >
                Đã sửa ({editedCount})
              </button>
            </div>
          )}

          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            Tổng: {totalCount} câu • {durLabel}
            {viewMode === "rows" ? ` • Hiển thị ${filteredCount}/${totalCount}` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "rows" && (
            <>
              <div className="relative">
                <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Tìm thoại gốc / tiếng Việt..."
                  className="pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 w-52"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title="Xóa từ khóa tìm kiếm"
                  >
                    <FaTimes className="text-[10px]" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleReplaceBar}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  showReplaceBar
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <FaExchangeAlt className="text-[11px]" /> Tìm &amp; Thay thế
              </button>
            </>
          )}

          {hasPreviewVideo && (
            <button
              type="button"
              onClick={onToggleVideoPreview}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                showVideoPreview
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <FaVideo className="text-[11px]" /> {showVideoPreview ? "Ẩn Video" : "Xem Video"}
            </button>
          )}
        </div>
      </div>

      {viewMode === "rows" && showReplaceBar && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
          <input
            type="text"
            value={findText}
            onChange={(e) => onFindTextChange(e.target.value)}
            placeholder="Cụm từ cần thay (VD: Vương Trăng)"
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 flex-1 min-w-[170px]"
          />
          <span className="text-xs text-slate-400 font-semibold">→</span>
          <input
            type="text"
            value={replaceText}
            onChange={(e) => onReplaceTextChange(e.target.value)}
            placeholder="Thay thành (VD: Vương Tranh)"
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 flex-1 min-w-[170px]"
          />
          <button
            type="button"
            disabled={!findText.trim()}
            onClick={onApplyReplaceAll}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors disabled:opacity-40"
          >
            Thay tất cả
          </button>
          {canUndoReplace && (
            <button
              type="button"
              onClick={onUndoReplace}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              <FaUndo className="text-[10px]" /> Hoàn tác
            </button>
          )}
        </div>
      )}
    </div>
  );
};
