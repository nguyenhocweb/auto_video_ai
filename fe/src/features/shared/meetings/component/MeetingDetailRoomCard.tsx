"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FaCopy,
  FaEye,
  FaEyeSlash,
  FaKey,
  FaLink,
  FaPlay,
  FaStopCircle,
  FaVideo,
} from "react-icons/fa";
import { toast } from "sonner";
import { useMeetingRoomActions } from "../hook/useMeetingRoomActions";
import { MeetingItem } from "../type/meeting.type";

interface MeetingDetailRoomCardProps {
  meeting: MeetingItem;
  isHost: boolean;
}

export const MeetingDetailRoomCard: React.FC<MeetingDetailRoomCardProps> = ({
  meeting,
  isHost,
}) => {
  const [showPass, setShowPass] = useState(false);
  const { openRoom, endRoom, updateSettings } = useMeetingRoomActions(meeting.id);

  const isOnlineCapable = meeting.meeting_mode !== "OFFLINE";
  const isEndedOrCancelled = meeting.status === "CANCELLED" || meeting.status === "ENDED";

  if (!isOnlineCapable || isEndedOrCancelled || !meeting.room_code) return null;

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error("Trình duyệt chưa cấp quyền clipboard.");
    }
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
          <FaVideo className="text-blue-600" /> Phòng họp trực tuyến &amp; Liên kết tham gia
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {isHost && meeting.room_state !== "LIVE" && (
            <button
              type="button"
              disabled={openRoom.isPending}
              onClick={() => openRoom.mutate(meeting.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              <FaPlay className="text-[10px]" /> Mở phòng họp
            </button>
          )}
          {isHost && meeting.room_state === "LIVE" && (
            <button
              type="button"
              disabled={endRoom.isPending}
              onClick={() => endRoom.mutate(meeting.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
            >
              <FaStopCircle className="text-[11px]" /> Kết thúc phòng
            </button>
          )}
          <Link
            href={
              meeting.my_join_url
                ? meeting.my_join_url.replace(/^https?:\/\/[^/]+/, "")
                : `/meet/${meeting.room_code}`
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
          >
            <FaVideo className="text-[11px]" /> Vào phòng Meet
          </Link>
        </div>
      </div>

      {isHost && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <FaKey /> Mật khẩu chia sẻ
              </span>
              <p className="font-mono font-bold text-slate-900">
                {showPass ? meeting.passcode || "------" : "••••••"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                {showPass ? <FaEyeSlash /> : <FaEye />}
              </button>
              {meeting.passcode && (
                <button
                  type="button"
                  onClick={() => copyText(meeting.passcode!, "mật khẩu phòng")}
                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md"
                >
                  <FaCopy />
                </button>
              )}
            </div>
          </div>

          {meeting.share_join_url && (
            <button
              type="button"
              onClick={() => copyText(meeting.share_join_url!, "link chia sẻ (kèm passcode)")}
              className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between"
            >
              <span className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                <FaLink className="text-blue-600 shrink-0" /> Sao chép link chia sẻ ngoài
              </span>
              <FaCopy className="text-blue-600 shrink-0" />
            </button>
          )}
        </div>
      )}

      {isHost && (
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
          <label className="inline-flex items-center gap-1.5 font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={meeting.allow_screen_share}
              onChange={(e) =>
                updateSettings.mutate({
                  id: meeting.id,
                  payload: { allow_screen_share: e.target.checked },
                })
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            Cho phép chia sẻ màn hình
          </label>
          <label className="inline-flex items-center gap-1.5 font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={meeting.is_locked}
              onChange={(e) =>
                updateSettings.mutate({
                  id: meeting.id,
                  payload: { is_locked: e.target.checked },
                })
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            Khóa phòng
          </label>
        </div>
      )}

      {!isHost && meeting.my_join_url && (
        <p className="text-[11px] text-slate-600">
          Link cá nhân của bạn sẽ vào thẳng không cần mật khẩu sau khi bạn chọn{" "}
          <strong>Tham gia</strong>.
        </p>
      )}
    </div>
  );
};
