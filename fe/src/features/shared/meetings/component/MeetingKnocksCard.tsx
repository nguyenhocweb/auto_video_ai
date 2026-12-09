"use client";

import React from "react";
import { FaCheck, FaTimes, FaUserClock } from "react-icons/fa";
import { formatVietnamShortTime } from "@/src/core/lib/date-utils";
import { useGetWaitingKnocks } from "../hook/useGetMeetings";
import { useMeetingRoomActions } from "../hook/useMeetingRoomActions";

interface MeetingKnocksCardProps {
  meetingId: string;
  enabled: boolean;
}

export const MeetingKnocksCard: React.FC<MeetingKnocksCardProps> = ({ meetingId, enabled }) => {
  const { data: knocks = [] } = useGetWaitingKnocks(meetingId, enabled);
  const { decideKnock } = useMeetingRoomActions(meetingId);

  if (!enabled || knocks.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5">
      <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
        <FaUserClock className="text-amber-600" />
        Đang chờ Chủ phòng duyệt vào ({knocks.length})
      </p>
      <div className="space-y-2">
        {knocks.map((k) => (
          <div
            key={k.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-amber-200 rounded-xl px-3 py-2"
          >
            <div>
              <p className="text-xs font-bold text-slate-900">{k.guest_name}</p>
              <p className="text-[11px] text-slate-500">
                {k.access_via === "UNACCEPTED_INVITE" ? "Chưa xác nhận lịch" : "Link chia sẻ"} ·{" "}
                {formatVietnamShortTime(k.created_at)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={decideKnock.isPending}
                onClick={() =>
                  decideKnock.mutate({ id: meetingId, knockId: k.id, decision: "APPROVE" })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
              >
                <FaCheck className="text-[10px]" /> Duyệt
              </button>
              <button
                type="button"
                disabled={decideKnock.isPending}
                onClick={() =>
                  decideKnock.mutate({ id: meetingId, knockId: k.id, decision: "REJECT" })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold hover:bg-rose-100"
              >
                <FaTimes className="text-[10px]" /> Từ chối
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
