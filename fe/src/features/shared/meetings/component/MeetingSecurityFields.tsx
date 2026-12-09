"use client";

import React from "react";
import { UseFormRegister, UseFormWatch, UseFormSetValue, FieldErrors } from "react-hook-form";
import { FaDesktop, FaKey, FaLock } from "react-icons/fa";
import { MeetingCreateFormValues } from "../schema/meeting.schema";
import { ScreenSharePolicy } from "../type/meeting.type";

interface MeetingSecurityFieldsProps {
  register: UseFormRegister<MeetingCreateFormValues>;
  watch: UseFormWatch<MeetingCreateFormValues>;
  setValue: UseFormSetValue<MeetingCreateFormValues>;
  errors: FieldErrors<MeetingCreateFormValues>;
  isEditing: boolean;
}

export const MeetingSecurityFields: React.FC<MeetingSecurityFieldsProps> = ({
  register,
  watch,
  setValue,
  errors,
  isEditing,
}) => {
  const mode = watch("meeting_mode");
  const allowScreenShare = watch("allow_screen_share");
  const screenSharePolicy = watch("screen_share_policy");
  const isLocked = watch("is_locked");

  if (mode === "OFFLINE") return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
          <FaKey className="text-blue-600" />
          Bảo mật phòng họp &amp; Quyền chia sẻ màn hình (Google Meet Mode)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Mật khẩu phòng (Passcode)
          </label>
          <input
            type="text"
            {...register("passcode")}
            placeholder={
              isEditing
                ? "Để trống để giữ nguyên mật khẩu hiện tại"
                : "Để trống hệ thống tự tạo 6 số (VD: 889900)"
            }
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.passcode && (
            <p className="text-[11px] text-rose-600 mt-1">{errors.passcode.message}</p>
          )}
          <p className="text-[11px] text-slate-500 mt-1">
            Người đã xác nhận (Tham gia) vào thẳng không cần nhập mật khẩu.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Chế độ chia sẻ màn hình
          </label>
          <select
            value={screenSharePolicy}
            onChange={(e) =>
              setValue("screen_share_policy", e.target.value as ScreenSharePolicy, { shouldDirty: true })
            }
            disabled={!allowScreenShare}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="REQUIRE_APPROVAL">Chờ Chủ phòng cấp quyền từng người</option>
            <option value="ALL">Tất cả người tham gia được chia sẻ</option>
            <option value="HOST_ONLY">Chỉ mình Chủ phòng được chia sẻ</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-1">
        <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allowScreenShare}
            onChange={(e) => setValue("allow_screen_share", e.target.checked, { shouldDirty: true })}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <FaDesktop className="text-slate-500" />
          Cho phép bật chia sẻ màn hình khi họp Online
        </label>

        <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isLocked}
            onChange={(e) => setValue("is_locked", e.target.checked, { shouldDirty: true })}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <FaLock className="text-slate-500" />
          Khóa phòng sẵn (chặn khách ngoài)
        </label>
      </div>
    </div>
  );
};
