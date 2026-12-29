"use client";

import React from "react";
import {
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaRocket,
  FaSave,
  FaSpinner,
} from "react-icons/fa";
import { downloadSegmentsAsSrt } from "../service/dubbing.script.service";
import { SubtitleSegment } from "../type/dubbing.type";

interface ScriptReviewFooterProps {
  jobId: string;
  draftSegments: SubtitleSegment[];
  showPagination: boolean;
  pageSize: number;
  onChangePageSize: (n: number) => void;
  safePage: number;
  totalPages: number;
  onChangePage: (p: number) => void;
  isBusy: boolean;
  isSaving: boolean;
  isResuming: boolean;
  isJobRunning: boolean;
  isAwaitingReview: boolean;
  onSaveOnly: () => void;
  onSaveAndResume: () => void;
}

export const ScriptReviewFooter: React.FC<ScriptReviewFooterProps> = ({
  jobId,
  draftSegments,
  showPagination,
  pageSize,
  onChangePageSize,
  safePage,
  totalPages,
  onChangePage,
  isBusy,
  isSaving,
  isResuming,
  isJobRunning,
  isAwaitingReview,
  onSaveOnly,
  onSaveAndResume,
}) => {
  return (
    <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
      {showPagination ? (
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <select
            value={pageSize}
            onChange={(e) => onChangePageSize(Number(e.target.value))}
            className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value={20}>20 câu / trang</option>
            <option value={50}>50 câu / trang</option>
            <option value={100}>100 câu / trang</option>
          </select>
          <div className="flex items-center gap-1 font-mono tabular-nums">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onChangePage(safePage - 1)}
              className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
            >
              <FaChevronLeft className="text-[10px]" />
            </button>
            <span className="px-1.5">
              {safePage}/{totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onChangePage(safePage + 1)}
              className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
            >
              <FaChevronRight className="text-[10px]" />
            </button>
          </div>
        </div>
      ) : (
        <span className="text-[11px] text-slate-500">
          Mẹo: Sau khi bấm <strong>Áp Dụng</strong> ở ô trên, bấm <strong>Lưu kịch bản</strong> hoặc{" "}
          <strong>Duyệt &amp; Tiếp Tục</strong> bên phải.
        </span>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={draftSegments.length === 0}
          onClick={() => downloadSegmentsAsSrt(draftSegments, `script_${jobId.slice(-6)}.srt`)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold disabled:opacity-40"
        >
          <FaDownload className="text-[11px]" /> Tải .SRT
        </button>
        <button
          type="button"
          disabled={isBusy || draftSegments.length === 0}
          onClick={onSaveOnly}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold disabled:opacity-40"
        >
          {isSaving ? <FaSpinner className="animate-spin" /> : <FaSave />}
          Lưu kịch bản
        </button>
        <button
          type="button"
          disabled={isBusy || isJobRunning || draftSegments.length === 0}
          onClick={onSaveAndResume}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-40"
        >
          {isResuming ? <FaSpinner className="animate-spin" /> : <FaRocket />}
          {isAwaitingReview ? "Duyệt & Tiếp Tục Lồng Tiếng / Render" : "Lưu & Render Lại Video"}
        </button>
      </div>
    </div>
  );
};
