"use client";

import React from "react";
import {
  FaClosedCaptioning,
  FaDownload,
  FaEye,
  FaFileAlt,
  FaFireAlt,
  FaMicrophoneAlt,
  FaMusic,
  FaRedo,
  FaTrash,
  FaVideo,
} from "react-icons/fa";
import { toast } from "sonner";
import { downloadFileWithPicker } from "@/src/core/lib/file-downloader";
import { formatVietnamTime } from "@/src/core/lib/date-utils";
import { DubbingHistoryItem } from "@/src/features/creator/dubbing/type/dubbing.type";
import { resolveDubbingMediaUrl } from "@/src/features/creator/dubbing/service/dubbing.service";
import { DubbingStatusBadge } from "@/src/features/creator/video/component/DubbingStatusBadge";

interface EditFinishedVideoRowProps {
  item: DubbingHistoryItem;
  isRetrying: boolean;
  onSelectDetail: (item: DubbingHistoryItem) => void;
  onOpenScript: (jobId: string) => void;
  onWatchNow: (url: string) => void;
  onRetry: (id: string) => void;
  onDelete: (id: string) => void;
}

export const EditFinishedVideoRow: React.FC<EditFinishedVideoRowProps> = ({
  item,
  isRetrying,
  onSelectDetail,
  onOpenScript,
  onWatchNow,
  onRetry,
  onDelete,
}) => {
  const fullVideoUrl = resolveDubbingMediaUrl(item.cloudinary_url || item.output_video_url);
  const bgmList = item.bgm_names || [];
  const canOpenScript =
    item.status === "awaiting_review" ||
    item.status === "completed" ||
    (item.status === "failed" && ((item.segments_count ?? 0) > 0 || Boolean(item.subtitle_srt_url)));

  return (
    <tr className="hover:bg-slate-50/80 transition-colors">
      <td className="py-3 px-3 max-w-[280px]">
        <div onClick={() => onSelectDetail(item)} className="flex items-center gap-3 cursor-pointer group">
          {item.cover_url ? (
            <img
              src={item.cover_url}
              alt=""
              className="w-11 h-11 rounded-lg object-cover shrink-0 bg-slate-100 border border-slate-200"
            />
          ) : (
            <div className="w-11 h-11 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 text-blue-600">
              <FaVideo className="text-sm" />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-bold text-slate-900 truncate group-hover:text-blue-600 transition-colors" title={item.title}>
              {item.title || "Video Edit AI"}
            </div>
            <div className="text-[10px] text-slate-400 truncate max-w-[200px]">
              {item.source_url || item.video_url}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
              #{item.id.slice(-6)} • {formatVietnamTime(item.created_at)}
            </div>
          </div>
        </div>
      </td>

      <td className="py-3 px-3">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md">
            {item.mode === "both" && <FaFireAlt className="text-amber-500" />}
            {item.mode === "vietsub" && <FaClosedCaptioning className="text-blue-600" />}
            {item.mode === "dubbing" && <FaMicrophoneAlt className="text-purple-600" />}
            {item.mode === "both"
              ? "Vietsub + Thuyết minh"
              : item.mode === "vietsub"
              ? "Chỉ Vietsub"
              : item.mode === "dubbing"
              ? "Chỉ Thuyết minh"
              : item.mode}
          </span>

          {item.mode !== "vietsub" && item.mode !== "download_only" && (
            <div className="text-[10px] text-slate-600 truncate max-w-[180px]">
              Giọng: <span className="font-semibold">{item.voice_name || item.voice_preset}</span>
            </div>
          )}

          {bgmList.length > 0 ? (
            <div className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md max-w-[220px]">
              <FaMusic className="text-[9px] shrink-0" />
              <span className="truncate" title={bgmList.join(", ")}>
                {bgmList.length} bài ({item.bgm_loop !== false ? "Lặp hết" : "1 lượt"})
              </span>
            </div>
          ) : (
            <div className="text-[10px] text-slate-400">Không ghép thêm BGM</div>
          )}
        </div>
      </td>

      <td className="py-3 px-3">
        <DubbingStatusBadge item={item} />
      </td>

      <td className="py-3 px-3 text-right">
        <div className="flex items-center justify-end gap-1.5 flex-wrap">
          {canOpenScript && item.mode !== "download_only" && (
            <button
              type="button"
              onClick={() => onOpenScript(item.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg transition-colors ${
                item.status === "awaiting_review"
                  ? "text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs"
                  : "text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200"
              }`}
              title="Xem & chỉnh sửa kịch bản sau dịch (mốc giây, thoại gốc, bản dịch)"
            >
              <FaFileAlt className="text-[10px]" />
              {item.status === "awaiting_review" ? "Duyệt & Sửa kịch bản" : "Xem kịch bản"}
            </button>
          )}

          {fullVideoUrl && item.status === "completed" && (
            <>
              <button
                type="button"
                onClick={() => onWatchNow(fullVideoUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                title="Xem ngay video thành phẩm"
              >
                <FaEye className="text-[11px]" /> Xem ngay
              </button>
              <button
                type="button"
                onClick={() => {
                  toast.info("Đang chuẩn bị tải video thành phẩm...");
                  downloadFileWithPicker(fullVideoUrl, `vietsub_edit_${item.id.slice(-6)}.mp4`, "mp4");
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                title="Tải video MP4 về máy"
              >
                <FaDownload className="text-[11px]" /> Tải về
              </button>
            </>
          )}

          {item.subtitle_srt_url && item.status === "completed" && (
            <button
              type="button"
              onClick={() =>
                downloadFileWithPicker(
                  resolveDubbingMediaUrl(item.subtitle_srt_url),
                  `sub_${item.id.slice(-6)}.srt`,
                  "srt"
                )
              }
              className="p-1.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              title="Tải phụ đề .SRT"
            >
              <FaFileAlt className="text-xs" />
            </button>
          )}

          {(item.status === "failed" || item.status === "processing") && (
            <button
              type="button"
              disabled={isRetrying}
              onClick={() => onRetry(item.id)}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg"
              title="Thử lại tác vụ"
            >
              <FaRedo className={`text-[10px] ${isRetrying ? "animate-spin" : ""}`} /> Thử lại
            </button>
          )}

          <button
            type="button"
            onClick={() => onDelete(item.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
            title="Xóa video thành phẩm (cả DB & Cloudinary)"
          >
            <FaTrash className="text-[10px]" /> Xóa
          </button>
        </div>
      </td>
    </tr>
  );
};
