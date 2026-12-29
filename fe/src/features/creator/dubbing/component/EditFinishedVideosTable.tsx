"use client";

import React, { useState } from "react";
import { FaChevronLeft, FaChevronRight, FaSpinner, FaVideo } from "react-icons/fa";
import { toast } from "sonner";
import { useDubbingHistory } from "@/src/features/creator/dubbing/hook/useDubbingHistory";
import { useDeleteDubbingJob } from "@/src/features/creator/dubbing/hook/useDeleteDubbingJob";
import { useRetryDubbingJob } from "@/src/features/creator/dubbing/hook/useRetryDubbingJob";
import { useNotificationSocket } from "@/src/features/shared/ws/useNotificationSocket";
import { ConfirmModal } from "@/src/core/components/layout/public-ConfirmModal";
import { DubbingHistoryItem } from "@/src/features/creator/dubbing/type/dubbing.type";
import { DubbingVideoPreviewModal } from "@/src/features/creator/video/component/DubbingVideoPreviewModal";
import { DubbingJobDetailModal } from "@/src/features/creator/video/component/DubbingJobDetailModal";
import { DubbingScriptReviewModal } from "./DubbingScriptReviewModal";
import { EditFinishedVideoRow } from "./EditFinishedVideoRow";

export const EditFinishedVideosTable: React.FC = () => {
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(5);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);
  const [selectedDetailJob, setSelectedDetailJob] = useState<DubbingHistoryItem | null>(null);
  const [scriptReviewJobId, setScriptReviewJobId] = useState<string | null>(null);

  useNotificationSocket();
  const { data, isLoading, isError, error, refetch } = useDubbingHistory(page, limit);
  const deleteMutation = useDeleteDubbingJob();
  const retryMutation = useRetryDubbingJob();

  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / limit));

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FaVideo className="text-blue-600" /> Danh Sách Video Thành Phẩm &amp; Tiến Trình Edit
          </h2>
          <p className="text-xs text-slate-500">
            Đồng bộ Cloudinary CDN • Xem ngay, tải MP4/SRT về máy hoặc xóa vĩnh viễn
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Hiển thị:</span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value={5}>5 video / trang</option>
            <option value={10}>10 video / trang</option>
            <option value={20}>20 video / trang</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-slate-400">
          <FaSpinner className="animate-spin text-2xl text-blue-600 mx-auto mb-2" />
          <p className="text-xs">Đang tải danh sách video thành phẩm...</p>
        </div>
      ) : isError ? (
        <div className="py-8 text-center bg-rose-50/50 rounded-xl border border-rose-200 p-5 space-y-2">
          <p className="text-xs font-bold text-rose-700">
            Chưa kết nối được Server AI máy cá nhân để lấy danh sách video
          </p>
          <p className="text-[11px] text-slate-600">
            {(error as any)?.message || "Kiểm tra lại server be_ai (cổng 8002)."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            Thử kết nối lại
          </button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="py-12 text-center text-slate-400">
          <p className="text-sm font-semibold text-slate-700">Chưa có video thành phẩm nào</p>
          <p className="text-xs mt-1">Gửi link video ở khung phía trên để AI Agent Vietsub &amp; Thuyết minh ngay.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Video Thành Phẩm</th>
                <th className="py-3 px-3">Chế Độ, Giọng &amp; Nhạc Nền</th>
                <th className="py-3 px-3">Trạng Thái</th>
                <th className="py-3 px-3 text-right">Xem Ngay / Tải Về / Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((item) => (
                <EditFinishedVideoRow
                  key={item.id}
                  item={item}
                  isRetrying={retryMutation.isPending}
                  onSelectDetail={setSelectedDetailJob}
                  onOpenScript={setScriptReviewJobId}
                  onWatchNow={setPreviewVideoUrl}
                  onRetry={(id) => retryMutation.mutate(id)}
                  onDelete={setDeleteTargetId}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
          <span>
            Trang {page} / {totalPages} (Tổng {data?.total || 0} video)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              <FaChevronLeft className="text-xs" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              <FaChevronRight className="text-xs" />
            </button>
          </div>
        </div>
      )}

      <DubbingVideoPreviewModal url={previewVideoUrl} onClose={() => setPreviewVideoUrl(null)} />
      <DubbingJobDetailModal
        job={selectedDetailJob}
        onClose={() => setSelectedDetailJob(null)}
        onOpenScript={(id) => {
          setSelectedDetailJob(null);
          setScriptReviewJobId(id);
        }}
      />
      <DubbingScriptReviewModal jobId={scriptReviewJobId} onClose={() => setScriptReviewJobId(null)} />

      <ConfirmModal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTargetId) {
            deleteMutation.mutate(deleteTargetId, {
              onSuccess: () => {
                toast.success("Đã xóa video thành phẩm và dọn dữ liệu trên Cloudinary!");
                setDeleteTargetId(null);
              },
              onError: (err: any) => {
                toast.error(`Lỗi khi xóa: ${err?.response?.data?.detail || err.message}`);
              },
            });
          }
        }}
        title="Xóa Video Thành Phẩm"
        message="Bạn có chắc chắn muốn xóa video thành phẩm này? Hệ thống sẽ xóa cả file lưu trên Cloudinary và lịch sử xử lý."
        confirmText="Xác nhận xóa"
        isDangerous={true}
      />
    </div>
  );
};
