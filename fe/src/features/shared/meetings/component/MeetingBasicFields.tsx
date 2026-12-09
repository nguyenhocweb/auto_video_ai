"use client";

import React from "react";
import { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from "react-hook-form";
import { FaCalendarPlus, FaExclamationTriangle, FaLaptop, FaMapMarkerAlt } from "react-icons/fa";
import { MeetingCreateFormValues } from "../schema/meeting.schema";
import { ConflictCheckResponse, MeetingMode } from "../type/meeting.type";

interface MeetingBasicFieldsProps {
  register: UseFormRegister<MeetingCreateFormValues>;
  watch: UseFormWatch<MeetingCreateFormValues>;
  setValue: UseFormSetValue<MeetingCreateFormValues>;
  errors: FieldErrors<MeetingCreateFormValues>;
  conflicts: ConflictCheckResponse | null;
}

export const MeetingBasicFields: React.FC<MeetingBasicFieldsProps> = ({
  register,
  watch,
  setValue,
  errors,
  conflicts,
}) => {
  const modeVal = watch("meeting_mode");

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Tên cuộc họp <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          {...register("title")}
          placeholder="Ví dụ: Họp Review Chiến dịch Video Tuần 4"
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {errors.title && <p className="text-[11px] text-rose-600 mt-1">{errors.title.message}</p>}
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1.5">Hình thức cuộc họp</label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: "ONLINE", label: "Online (Meet)", icon: FaLaptop },
              { id: "OFFLINE", label: "Offline (Tại phòng)", icon: FaMapMarkerAlt },
              { id: "HYBRID", label: "Hybrid (Cả hai)", icon: FaCalendarPlus },
            ] as { id: MeetingMode; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((opt) => {
            const Icon = opt.icon;
            const active = modeVal === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setValue("meeting_mode", opt.id, { shouldDirty: true })}
                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                }`}
              >
                <Icon />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Bắt đầu <span className="text-rose-500">*</span>
          </label>
          <input
            type="datetime-local"
            {...register("start_time")}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.start_time && (
            <p className="text-[11px] text-rose-600 mt-1">{errors.start_time.message}</p>
          )}
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Kết thúc <span className="text-rose-500">*</span>
          </label>
          <input
            type="datetime-local"
            {...register("end_time")}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.end_time && (
            <p className="text-[11px] text-rose-600 mt-1">{errors.end_time.message}</p>
          )}
        </div>
      </div>

      {(modeVal === "OFFLINE" || modeVal === "HYBRID") && (
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Phòng họp / Địa điểm <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            {...register("location")}
            placeholder="Ví dụ: Phòng Họp A1 - Tầng 3"
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.location && (
            <p className="text-[11px] text-rose-600 mt-1">{errors.location.message}</p>
          )}
        </div>
      )}

      {conflicts && conflicts.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-1">
          <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <FaExclamationTriangle className="text-amber-600" />
            Cảnh báo trùng lịch ({conflicts.warnings.length})
          </p>
          {conflicts.warnings.map((w, idx) => (
            <p key={idx} className="text-[11px] text-amber-800">
              • {w.message}
            </p>
          ))}
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Nội dung cuộc họp (Agenda)
        </label>
        <textarea
          rows={3}
          {...register("description")}
          placeholder="Mục tiêu, các đầu mục trao đổi, tài liệu cần chuẩn bị..."
          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
    </div>
  );
};
