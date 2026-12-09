"use client";

import React from "react";
import { FaKey } from "react-icons/fa";

interface MeetPasscodeFormProps {
  message: string;
  hasLoggedUser: boolean;
  guestName: string;
  passcode: string;
  submitting: boolean;
  onGuestNameChange: (val: string) => void;
  onPasscodeChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const MeetPasscodeForm: React.FC<MeetPasscodeFormProps> = ({
  message,
  hasLoggedUser,
  guestName,
  passcode,
  submitting,
  onGuestNameChange,
  onPasscodeChange,
  onSubmit,
}) => {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
        <FaKey className="text-amber-400 mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>

      {!hasLoggedUser && (
        <div>
          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
            Tên hiển thị của bạn <span className="text-rose-400">*</span>
          </label>
          <input
            type="text"
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
            placeholder="Ví dụ: Nguyễn Văn An"
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
          Mật khẩu phòng họp (Passcode) <span className="text-rose-400">*</span>
        </label>
        <input
          type="password"
          value={passcode}
          onChange={(e) => onPasscodeChange(e.target.value)}
          placeholder="Nhập passcode do chủ phòng cung cấp..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors disabled:opacity-50"
      >
        {submitting ? "Đang xác minh..." : "Gửi yêu cầu xin vào phòng"}
      </button>
    </form>
  );
};
