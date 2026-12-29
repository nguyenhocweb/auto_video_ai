"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaFileAlt,
  FaRocket,
  FaSave,
  FaSpinner,
  FaSyncAlt,
  FaTimes,
} from "react-icons/fa";
import { ConfirmModal } from "@/src/core/components/layout/public-ConfirmModal";
import { useDubbingScriptReviewState } from "../hook/useDubbingScriptReviewState";
import { downloadSegmentsAsSrt } from "../service/dubbing.script.service";
import { ScriptReviewToolbar } from "./ScriptReviewToolbar";
import { ScriptSegmentRow } from "./ScriptSegmentRow";

interface DubbingScriptReviewModalProps {
  jobId: string | null;
  onClose: () => void;
}

export const DubbingScriptReviewModal: React.FC<DubbingScriptReviewModalProps> = ({ jobId, onClose }) => {
  const [mounted, setMounted] = useState(false);
  const st = useDubbingScriptReviewState(jobId, onClose);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!jobId || !mounted) return null;

  const isJobRunning = st.scriptData?.status === "pending" || st.scriptData?.status === "processing";
  const isAwaitingReview = st.scriptData?.status === "awaiting_review";

  return createPortal(
    <div
      className="fixed inset-0 w-screen h-screen z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={st.handleRequestClose}
    >
      <div
        className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] my-auto overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <FaFileAlt className="text-base" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Xem &amp; Chỉnh Sửa Kịch Bản Sau Dịch
                </h2>
                <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  #{jobId.slice(-6)}
                </span>
                {isAwaitingReview && (
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                    Đang chờ duyệt trước khi render
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">{st.scriptData?.title || "Đang tải kịch bản..."}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => st.refetch()}
              disabled={st.isFetching}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors disabled:opacity-50"
              title="Tải lại kịch bản mới nhất từ máy chủ"
            >
              <FaSyncAlt className={`text-[10px] ${st.isFetching ? "animate-spin" : ""}`} />
              Tải lại
            </button>
            <button
              type="button"
              onClick={st.handleRequestClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 transition-colors"
              title="Đóng trình xem kịch bản"
            >
              <FaTimes className="text-xs" />
            </button>
          </div>
        </div>

        {st.showVideoPreview && st.previewVideoUrl && (
          <div className="bg-slate-950 px-5 py-2.5 border-b border-slate-800 flex items-center justify-center shrink-0">
            <video ref={st.videoRef} controls src={st.previewVideoUrl} className="max-h-48 w-auto rounded-lg" />
          </div>
        )}

        {!st.isLoading && !st.isError && (
          <ScriptReviewToolbar
            totalCount={st.draftSegments.length}
            filteredCount={st.filteredSegments.length}
            issueCount={st.issueCount}
            editedCount={st.editedCount}
            totalDurationSec={st.scriptData?.total_duration_sec || 0}
            searchQuery={st.searchQuery}
            onSearchChange={st.setSearchQuery}
            filterMode={st.filterMode}
            onFilterChange={st.setFilterMode}
            showReplaceBar={st.showReplaceBar}
            onToggleReplaceBar={() => st.setShowReplaceBar((v) => !v)}
            findText={st.findText}
            onFindTextChange={st.setFindText}
            replaceText={st.replaceText}
            onReplaceTextChange={st.setReplaceText}
            onApplyReplaceAll={st.handleApplyReplaceAll}
            canUndoReplace={Boolean(st.undoSnapshot)}
            onUndoReplace={st.handleUndoReplace}
            hasPreviewVideo={Boolean(st.previewVideoUrl)}
            showVideoPreview={st.showVideoPreview}
            onToggleVideoPreview={() => st.setShowVideoPreview((v) => !v)}
          />
        )}

        <div className="flex-1 overflow-y-auto min-h-[260px]">
          {st.isLoading ? (
            <div className="py-20 text-center text-slate-500 space-y-2">
              <FaSpinner className="animate-spin text-2xl text-indigo-600 mx-auto" />
              <p className="text-xs font-medium">Đang tải toàn bộ kịch bản dịch từ hệ thống...</p>
            </div>
          ) : st.isError ? (
            <div className="py-16 px-6 text-center space-y-3">
              <p className="text-sm font-bold text-rose-700">Không thể tải kịch bản của tác vụ này</p>
              <p className="text-xs text-slate-500">{(st.error as any)?.response?.data?.detail || st.error?.message}</p>
              <button
                type="button"
                onClick={() => st.refetch()}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
              >
                Thử tải lại
              </button>
            </div>
          ) : isJobRunning && st.draftSegments.length === 0 ? (
            <div className="py-16 px-6 text-center text-slate-600 space-y-3">
              <FaSpinner className="animate-spin text-2xl text-blue-600 mx-auto" />
              <p className="text-sm font-bold text-slate-900">
                AI đang bóc tách &amp; dịch kịch bản ({st.scriptData?.progress_percent || 0}%)
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {st.scriptData?.progress_step || "Vui lòng đợi quá trình dịch hoàn tất — kịch bản sẽ tự động hiển thị tại đây."}
              </p>
              <button
                type="button"
                onClick={() => st.refetch()}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
              >
                Kiểm tra lại ngay
              </button>
            </div>
          ) : st.draftSegments.length === 0 ? (
            <div className="py-16 px-6 text-center text-slate-500 space-y-2.5">
              <p className="text-sm font-semibold text-slate-700">Chưa có dữ liệu kịch bản cho tác vụ này</p>
              <p className="text-xs">Nếu video vừa dịch xong, hãy bấm Tải lại để nạp toàn bộ các đoạn thoại.</p>
              <button
                type="button"
                onClick={() => st.refetch()}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
              >
                Tải lại kịch bản
              </button>
            </div>
          ) : st.pagedSegments.length === 0 ? (
            <div className="py-16 text-center text-slate-500 space-y-1">
              <p className="text-sm font-semibold text-slate-700">Không có đoạn thoại nào phù hợp bộ lọc</p>
              <p className="text-xs">Hãy đổi bộ lọc sang &ldquo;Tất cả&rdquo; hoặc xóa từ khóa tìm kiếm.</p>
            </div>
          ) : (
            <div>
              {st.pagedSegments.map((seg) => (
                <ScriptSegmentRow
                  key={seg.id}
                  index={st.indexLookup.get(seg.id) ?? seg.id}
                  segment={seg}
                  originalAiText={st.baselineMap[seg.id] ?? ""}
                  canSeekVideo={Boolean(st.previewVideoUrl)}
                  onChangeTranslated={st.handleChangeTranslated}
                  onChangeTiming={st.handleChangeTiming}
                  onRestoreOriginal={st.handleRestoreOriginal}
                  onRequestDelete={st.setDeleteTargetId}
                  onSeekToSec={st.handleSeekToSec}
                />
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <select
              value={st.pageSize}
              onChange={(e) => st.setPageSize(Number(e.target.value))}
              className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value={20}>20 câu / trang</option>
              <option value={50}>50 câu / trang</option>
              <option value={100}>100 câu / trang</option>
            </select>
            <div className="flex items-center gap-1 font-mono tabular-nums">
              <button
                type="button"
                disabled={st.safePage <= 1}
                onClick={() => st.setPage(st.safePage - 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
              >
                <FaChevronLeft className="text-[10px]" />
              </button>
              <span className="px-1.5">
                {st.safePage}/{st.totalPages}
              </span>
              <button
                type="button"
                disabled={st.safePage >= st.totalPages}
                onClick={() => st.setPage(st.safePage + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-100"
              >
                <FaChevronRight className="text-[10px]" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={st.draftSegments.length === 0}
              onClick={() => downloadSegmentsAsSrt(st.draftSegments, `script_${jobId.slice(-6)}.srt`)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold disabled:opacity-40"
            >
              <FaDownload className="text-[11px]" /> Tải .SRT
            </button>
            <button
              type="button"
              disabled={st.isBusy || st.draftSegments.length === 0}
              onClick={st.handleSaveOnly}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold disabled:opacity-40"
            >
              {st.isSaving ? <FaSpinner className="animate-spin" /> : <FaSave />}
              Lưu kịch bản
            </button>
            <button
              type="button"
              disabled={st.isBusy || isJobRunning || st.draftSegments.length === 0}
              onClick={st.handleSaveAndResume}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-40"
            >
              {st.isResuming ? <FaSpinner className="animate-spin" /> : <FaRocket />}
              {isAwaitingReview ? "Duyệt & Tiếp Tục Lồng Tiếng / Render" : "Lưu & Render Lại Video"}
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={st.deleteTargetId !== null}
        onClose={() => st.setDeleteTargetId(null)}
        onConfirm={st.handleConfirmDelete}
        title="Xóa đoạn thoại"
        message="Bạn có chắc chắn muốn xóa đoạn thoại này khỏi kịch bản không?"
        confirmText="Xóa đoạn"
        isDangerous={true}
      />

      <ConfirmModal
        isOpen={st.confirmCloseOpen}
        onClose={() => st.setConfirmCloseOpen(false)}
        onConfirm={() => {
          st.setConfirmCloseOpen(false);
          onClose();
        }}
        title="Chưa lưu thay đổi kịch bản"
        message="Bạn đang có chỉnh sửa kịch bản chưa lưu. Bạn có chắc muốn đóng mà không lưu?"
        confirmText="Đóng không lưu"
        isDangerous={true}
      />
    </div>,
    document.body
  );
};
