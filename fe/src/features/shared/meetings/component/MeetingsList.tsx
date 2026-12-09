"use client";

import React from "react";
import Link from "next/link";
import {
  FaBan,
  FaCalendarAlt,
  FaClock,
  FaEdit,
  FaEye,
  FaLaptop,
  FaMapMarkerAlt,
  FaPlay,
  FaUsers,
  FaVideo,
} from "react-icons/fa";
import { formatVietnamShortTime } from "@/src/core/lib/date-utils";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { useMeetingRoomActions } from "../hook/useMeetingRoomActions";
import { MeetingItem } from "../type/meeting.type";
import { MeetingPagination } from "./MeetingPagination";
import { MeetingRsvpActions } from "./MeetingRsvpActions";

interface MeetingsListProps {
  items: MeetingItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  isLoading: boolean;
  isError: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSelectDetail: (meeting: MeetingItem) => void;
  onEdit: (meeting: MeetingItem) => void;
  onCancel: (meeting: MeetingItem) => void;
}

const MODE_STYLE: Record<string, { label: string; cls: string }> = {
  ONLINE: { label: "Online", cls: "bg-blue-100 text-blue-800 border-blue-200" },
  OFFLINE: { label: "Offline", cls: "bg-slate-100 text-slate-800 border-slate-200" },
  HYBRID: { label: "Hybrid", cls: "bg-indigo-100 text-indigo-800 border-indigo-200" },
};

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  SCHEDULED: { label: "Đã lên lịch", cls: "bg-slate-100 text-slate-700" },
  LIVE: { label: "Đang họp (LIVE)", cls: "bg-emerald-100 text-emerald-800" },
  ENDED: { label: "Đã kết thúc", cls: "bg-zinc-100 text-zinc-600" },
  CANCELLED: { label: "Đã hủy", cls: "bg-rose-100 text-rose-700" },
};

export const MeetingsList: React.FC<MeetingsListProps> = ({
  items,
  total,
  page,
  pageSize,
  totalPages,
  isLoading,
  isError,
  onPageChange,
  onPageSizeChange,
  onSelectDetail,
  onEdit,
  onCancel,
}) => {
  const { user } = useAuth();
  const { openRoom } = useMeetingRoomActions();

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 rounded-2xl bg-slate-100 animate-pulse border border-slate-200"
          />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-semibold">
        Không tải được danh sách cuộc họp. Vui lòng thử tải lại trang.
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="p-10 text-center bg-white border border-slate-200 rounded-2xl space-y-2">
        <FaCalendarAlt className="mx-auto text-3xl text-slate-300" />
        <p className="text-sm font-bold text-slate-800">Chưa có lịch cuộc họp nào</p>
        <p className="text-xs text-slate-500">
          Nhấn &ldquo;Tạo cuộc họp&rdquo; để lên lịch họp Online hoặc Offline cùng đồng nghiệp.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((m) => {
        const isHost = user?.id === m.host_id;
        const isEndedOrCancelled = m.status === "CANCELLED" || m.status === "ENDED";
        const isOnlineCapable = m.meeting_mode !== "OFFLINE" && Boolean(m.room_code);
        const modeBadge = MODE_STYLE[m.meeting_mode] || MODE_STYLE.ONLINE;
        const statusBadge = STATUS_STYLE[m.status] || STATUS_STYLE.SCHEDULED;
        const joinHref = m.my_join_url
          ? m.my_join_url.replace(/^https?:\/\/[^/]+/, "")
          : `/meet/${m.room_code}`;

        return (
          <div
            key={m.id}
            className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-blue-300 transition-colors space-y-3"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${modeBadge.cls}`}>
                    {modeBadge.label}
                  </span>
                  <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md ${statusBadge.cls}`}>
                    {statusBadge.label}
                  </span>
                  {isHost && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                      Bạn tạo
                    </span>
                  )}
                  {m.my_rsvp_status && !isHost && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                      RSVP: {m.my_rsvp_status}
                    </span>
                  )}
                </div>

                <h3
                  onClick={() => onSelectDetail(m)}
                  className="text-base font-bold text-slate-900 hover:text-blue-600 cursor-pointer truncate"
                >
                  {m.title}
                </h3>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <FaClock className="text-blue-600 text-[11px]" />
                    {formatVietnamShortTime(m.start_time)} - {formatVietnamShortTime(m.end_time)}
                  </span>
                  {m.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <FaMapMarkerAlt className="text-slate-400 text-[11px]" />
                      {m.location}
                    </span>
                  )}
                  {m.room_code && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-blue-700">
                      <FaLaptop className="text-[11px]" />
                      {m.room_code}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <FaUsers className="text-slate-400 text-[11px]" />
                    {m.accepted_count}/{m.participants.length} xác nhận
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isOnlineCapable && !isEndedOrCancelled && isHost && m.room_state !== "LIVE" && (
                  <button
                    type="button"
                    disabled={openRoom.isPending}
                    onClick={() => openRoom.mutate(m.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                  >
                    <FaPlay className="text-[10px]" /> Mở phòng
                  </button>
                )}

                {isOnlineCapable && !isEndedOrCancelled && (
                  <Link
                    href={joinHref}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                  >
                    <FaVideo className="text-[11px]" /> Vào phòng
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => onSelectDetail(m)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  <FaEye className="text-[11px]" /> Chi tiết
                </button>

                {isHost && !isEndedOrCancelled && (
                  <>
                    <button
                      type="button"
                      onClick={() => onEdit(m)}
                      title="Chỉnh sửa / Dời lịch"
                      className="p-2 rounded-xl border border-slate-300 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                    >
                      <FaEdit className="text-xs" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancel(m)}
                      title="Hủy cuộc họp"
                      className="p-2 rounded-xl border border-slate-300 text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <FaBan className="text-xs" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {!isHost && !isEndedOrCancelled && (
              <div className="pt-2 border-t border-slate-100">
                <MeetingRsvpActions
                  meetingId={m.id}
                  myRsvpStatus={m.my_rsvp_status}
                  isHost={isHost}
                  meetingEndedOrCancelled={isEndedOrCancelled}
                  compact
                />
              </div>
            )}
          </div>
        );
      })}

      <MeetingPagination
        page={page}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </div>
  );
};
