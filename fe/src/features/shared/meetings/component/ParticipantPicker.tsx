"use client";

import React, { useState } from "react";
import { FaCheckCircle, FaExclamationTriangle, FaSearch, FaTimes, FaUserPlus } from "react-icons/fa";
import { useGetDirectoryUsers } from "../hook/useGetMeetings";
import { ConflictWarning } from "../type/meeting.type";

interface ParticipantPickerProps {
  selectedIds: string[];
  currentUserId?: string;
  onChange: (nextIds: string[]) => void;
  conflictWarnings: ConflictWarning[];
}

export const ParticipantPicker: React.FC<ParticipantPickerProps> = ({
  selectedIds,
  currentUserId,
  onChange,
  conflictWarnings,
}) => {
  const [search, setSearch] = useState("");
  const { data: users = [], isLoading } = useGetDirectoryUsers(search);

  const conflictByUser = new Map<string, ConflictWarning>();
  conflictWarnings.forEach((w) => {
    if (w.kind === "PARTICIPANT_CONFLICT" && w.user_id) {
      conflictByUser.set(w.user_id, w);
    }
  });

  const filteredUsers = users.filter((u) => u.id !== currentUserId);
  const selectedSet = new Set(selectedIds);

  const toggleUser = (uid: string) => {
    if (selectedSet.has(uid)) {
      onChange(selectedIds.filter((id) => id !== uid));
    } else {
      onChange([...selectedIds, uid]);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <FaUserPlus className="text-blue-600" />
          Người tham gia ({selectedIds.length} đã chọn)
        </label>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] font-medium text-rose-600 hover:underline"
          >
            Bỏ chọn tất cả
          </button>
        )}
      </div>

      <div className="relative">
        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hoặc email nhân sự..."
          className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
        />
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedIds.map((uid) => {
            const matched = users.find((u) => u.id === uid);
            const conflict = conflictByUser.get(uid);
            return (
              <span
                key={uid}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                  conflict
                    ? "bg-amber-50 text-amber-900 border-amber-300"
                    : "bg-blue-50 text-blue-800 border-blue-200"
                }`}
                title={conflict?.message}
              >
                {conflict && <FaExclamationTriangle className="text-amber-600 text-[10px]" />}
                <span>{matched?.full_name || matched?.email || uid.slice(0, 8)}</span>
                <button
                  type="button"
                  onClick={() => toggleUser(uid)}
                  className="hover:text-rose-600"
                >
                  <FaTimes className="text-[10px]" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
        {isLoading ? (
          <div className="p-3 text-center text-xs text-slate-500">Đang tải danh bạ...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-3 text-center text-xs text-slate-500">Không tìm thấy thành viên phù hợp.</div>
        ) : (
          filteredUsers.map((u) => {
            const isSelected = selectedSet.has(u.id);
            const conflict = conflictByUser.get(u.id);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => toggleUser(u.id)}
                className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors ${
                  isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{u.full_name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {u.email} · {u.role}
                  </p>
                  {conflict && (
                    <p className="text-[10px] text-amber-700 font-medium mt-0.5 truncate">
                      Trùng lịch: {conflict.meeting_title}
                    </p>
                  )}
                </div>
                <span
                  className={`ml-2 shrink-0 text-sm ${
                    isSelected ? "text-blue-600" : "text-slate-300"
                  }`}
                >
                  <FaCheckCircle />
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
