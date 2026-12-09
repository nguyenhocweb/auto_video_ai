"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FaCalendarAlt, FaDesktop, FaDownload, FaTimes } from "react-icons/fa";
import { formatVietnamTime } from "@/src/core/lib/date-utils";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { useMeetingRoomActions } from "../hook/useMeetingRoomActions";
import { downloadMeetingIcsService } from "../service/meeting.get.service";
import { MeetingItem } from "../type/meeting.type";
import { MeetingDetailRoomCard } from "./MeetingDetailRoomCard";
import { MeetingKnocksCard } from "./MeetingKnocksCard";
import { MeetingRsvpActions } from "./MeetingRsvpActions";

interface MeetingDetailModalProps {
  meeting: MeetingItem | null;
  onClose: () => void;
  onEdit?: (m: MeetingItem) => void;
}

export const MeetingDetailModal: React.FC<MeetingDetailModalProps> = ({
  meeting,
  onClose,
  onEdit,
}) => {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const { toggleUserScreenPermission } = useMeetingRoomActions(meeting?.id);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !meeting) return null;

  const isHost = user?.id === meeting.host_id;
  const isOnlineCapable = meeting.meeting_mode !== "OFFLINE";
  const isEndedOrCancelled = meeting.status === "CANCELLED" || meeting.status === "ENDED";

  return createPortal(
    <div className="fixed inset-0 w-screen h-screen z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 my-auto shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-blue-100 text-blue-800">
                {meeting.meeting_mode}
              </span>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-slate-100 text-slate-700">
                {meeting.status}
              </span>
              {meeting.room_state === "LIVE" && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-emerald-100 text-emerald-800">
                  Phòng đang mở LIVE
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900">{meeting.title}</h2>
            <p className="text-xs text-slate-500 mt-1">
              Chủ trì: <strong className="text-slate-800">{meeting.host_name}</strong> ({meeting.host_email})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <FaTimes />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <p className="text-slate-500 flex items-center gap-1.5 font-medium">
              <FaCalendarAlt className="text-blue-600" /> Thời gian (UTC+7)
            </p>
            <p className="font-semibold text-slate-900 mt-1">
              {formatVietnamTime(meeting.start_time)}
            </p>
            <p className="text-slate-600">đến {formatVietnamTime(meeting.end_time)}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Địa điểm / Mã phòng</p>
            {meeting.location && <p className="font-semibold text-slate-900 mt-1">{meeting.location}</p>}
            {meeting.room_code && (
              <p className="font-mono text-xs text-blue-700 font-semibold mt-1">{meeting.room_code}</p>
            )}
          </div>
        </div>

        {meeting.description && (
          <div className="text-xs text-slate-700 whitespace-pre-wrap bg-white border border-slate-200 rounded-xl p-3.5">
            <p className="font-bold text-slate-900 mb-1">Nội dung cuộc họp:</p>
            {meeting.description}
          </div>
        )}

        <MeetingDetailRoomCard meeting={meeting} isHost={isHost} />

        <MeetingKnocksCard
          meetingId={meeting.id}
          enabled={isHost && isOnlineCapable && !isEndedOrCancelled}
        />

        <MeetingRsvpActions
          meetingId={meeting.id}
          myRsvpStatus={meeting.my_rsvp_status}
          isHost={isHost}
          meetingEndedOrCancelled={isEndedOrCancelled}
        />

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-900">
            Thành viên ({meeting.participants.length}) · {meeting.accepted_count} Tham gia ·{" "}
            {meeting.pending_count} Chờ · {meeting.declined_count} Từ chối
          </p>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-48 overflow-y-auto">
            {meeting.participants.map((p) => (
              <div key={p.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    {p.full_name}{" "}
                    {p.role === "HOST" && (
                      <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">
                        Chủ phòng
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{p.email}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isHost && p.role !== "HOST" && isOnlineCapable && (
                    <button
                      type="button"
                      onClick={() =>
                        toggleUserScreenPermission.mutate({
                          id: meeting.id,
                          targetUserId: p.user_id,
                          canShareScreen: !p.can_share_screen,
                        })
                      }
                      title="Cấp / tắt quyền chia sẻ màn hình"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                        p.can_share_screen
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-slate-50 text-slate-500 border-slate-200"
                      }`}
                    >
                      <FaDesktop /> {p.can_share_screen ? "Share ON" : "Share OFF"}
                    </button>
                  )}
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                    {p.rsvp_status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => downloadMeetingIcsService(meeting.id, meeting.room_code || "meeting")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FaDownload className="text-[11px]" /> Tải lịch .ICS
          </button>
          <div className="flex items-center gap-2">
            {isHost && !isEndedOrCancelled && onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(meeting);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Chỉnh sửa / Dời lịch
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
