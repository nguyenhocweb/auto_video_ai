"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FaBan, FaTimes } from "react-icons/fa";
import { useCancelMeeting } from "../hook/useUpdateMeeting";
import { MeetingItem } from "../type/meeting.type";

interface CancelMeetingModalProps {
  meeting: MeetingItem | null;
  onClose: () => void;
}

export const CancelMeetingModal: React.FC<CancelMeetingModalProps> = ({ meeting, onClose }) => {
  const [reason, setReason] = useState("");
  const [mounted, setMounted] = useState(false);
  const { mutate: cancelMeeting, isPending } = useCancelMeeting();

  useEffect(() => {
    setMounted(true);
    setReason("");
  }, [meeting?.id]);

  if (!mounted || !meeting) return null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    cancelMeeting(
      { meetingId: meeting.id, reason: reason.trim() || undefined },
      { onSuccess: () => onClose() }
    );
  };

  return createPortal(
    <div className="fixed inset-0 w-screen h-screen z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 my-auto shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <FaBan />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Hủy cuộc họp</h3>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{meeting.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Lý do hủy cuộc họp (gửi kèm thông báo cho thành viên)
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Thay đổi kế hoạch, dời sang tuần sau..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              Giữ lại lịch
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {isPending ? "Đang hủy..." : "Xác nhận hủy họp"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
