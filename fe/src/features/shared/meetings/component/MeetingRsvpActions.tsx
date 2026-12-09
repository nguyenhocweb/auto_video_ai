"use client";

import React, { useState } from "react";
import { FaCheck, FaQuestion, FaTimes } from "react-icons/fa";
import { useRsvpMeeting } from "../hook/useRsvpMeeting";
import { RsvpStatus } from "../type/meeting.type";

interface MeetingRsvpActionsProps {
  meetingId: string;
  myRsvpStatus?: RsvpStatus | null;
  isHost: boolean;
  meetingEndedOrCancelled: boolean;
  compact?: boolean;
}

export const MeetingRsvpActions: React.FC<MeetingRsvpActionsProps> = ({
  meetingId,
  myRsvpStatus,
  isHost,
  meetingEndedOrCancelled,
  compact = false,
}) => {
  const { mutate: respond, isPending } = useRsvpMeeting();
  const [noteMode, setNoteMode] = useState<"DECLINED" | "TENTATIVE" | null>(null);
  const [note, setNote] = useState("");

  if (isHost || meetingEndedOrCancelled || !myRsvpStatus) return null;

  const submitStatus = (status: "ACCEPTED" | "DECLINED" | "TENTATIVE", noteText?: string) => {
    respond(
      { meetingId, payload: { status, note: noteText } },
      {
        onSuccess: () => {
          setNoteMode(null);
          setNote("");
        },
      }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => submitStatus("ACCEPTED")}
          className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors ${
            compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs"
          } ${
            myRsvpStatus === "ACCEPTED"
              ? "bg-emerald-600 text-white"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
          }`}
        >
          <FaCheck className="text-[10px]" />
          Tham gia
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={() => (compact ? submitStatus("TENTATIVE") : setNoteMode("TENTATIVE"))}
          className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors ${
            compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs"
          } ${
            myRsvpStatus === "TENTATIVE"
              ? "bg-amber-600 text-white"
              : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
          }`}
        >
          <FaQuestion className="text-[10px]" />
          Cân nhắc
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={() => (compact ? submitStatus("DECLINED") : setNoteMode("DECLINED"))}
          className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors ${
            compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs"
          } ${
            myRsvpStatus === "DECLINED"
              ? "bg-rose-600 text-white"
              : "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
          }`}
        >
          <FaTimes className="text-[10px]" />
          Từ chối
        </button>
      </div>

      {noteMode && (
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              noteMode === "DECLINED" ? "Lý do từ chối (tùy chọn)..." : "Ghi chú cân nhắc (tùy chọn)..."
            }
            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            disabled={isPending}
            onClick={() => submitStatus(noteMode, note)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            Xác nhận
          </button>
          <button
            type="button"
            onClick={() => setNoteMode(null)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
          >
            Đóng
          </button>
        </div>
      )}
    </div>
  );
};
