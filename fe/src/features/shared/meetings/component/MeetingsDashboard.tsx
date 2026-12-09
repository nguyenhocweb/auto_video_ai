"use client";

import React, { useState } from "react";
import { FaCalendarAlt, FaPlus, FaSearch, FaVideo } from "react-icons/fa";
import { useNotificationSocket } from "@/src/features/shared/ws/useNotificationSocket";
import { useGetMeetingDetail, useGetMeetings } from "../hook/useGetMeetings";
import { MeetingItem } from "../type/meeting.type";
import { CancelMeetingModal } from "./CancelMeetingModal";
import { CreateMeetingModal } from "./CreateMeetingModal";
import { MeetingDetailModal } from "./MeetingDetailModal";
import { MeetingsList } from "./MeetingsList";

const TABS = [
  { id: "all", label: "Tất cả" },
  { id: "upcoming", label: "Sắp diễn ra" },
  { id: "created", label: "Tôi tạo" },
  { id: "invited", label: "Được mời" },
  { id: "pending", label: "Chờ phản hồi" },
  { id: "history", label: "Lịch sử" },
];

export const MeetingsDashboard: React.FC = () => {
  useNotificationSocket();

  const [filterTab, setFilterTab] = useState("all");
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<MeetingItem | null>(null);
  const [detailMeeting, setDetailMeeting] = useState<MeetingItem | null>(null);
  const [cancellingMeeting, setCancellingMeeting] = useState<MeetingItem | null>(null);

  const { data, isLoading, isError } = useGetMeetings({
    filter_tab: filterTab,
    search: search.trim() || undefined,
    mode: modeFilter || undefined,
    page,
    page_size: pageSize,
  });

  const { data: liveDetail } = useGetMeetingDetail(
    detailMeeting?.id || null,
    Boolean(detailMeeting)
  );

  const items = data?.items || [];
  const liveCount = items.filter((m) => m.room_state === "LIVE").length;
  const pendingCount = items.filter((m) => m.my_rsvp_status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center text-sm">
              <FaVideo />
            </span>
            Lịch Họp &amp; Phòng Họp Trực Tuyến
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Lên lịch họp Online / Offline theo giờ Việt Nam (UTC+7), mời thành viên, kiểm soát phòng chờ bằng Passcode và chia sẻ màn hình như Google Meet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingMeeting(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-colors shrink-0"
        >
          <FaPlus /> Tạo lịch họp mới
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Tổng cuộc họp đang lọc</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{data?.total ?? 0}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <FaCalendarAlt />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Phòng đang Live</p>
            <p className="text-2xl font-black text-emerald-600 mt-1">{liveCount}</p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
            LIVE
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Chờ bạn phản hồi RSVP</p>
            <p className="text-2xl font-black text-amber-600 mt-1">{pendingCount}</p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
            PENDING
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => {
            const active = filterTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setFilterTab(t.id);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên cuộc họp, phòng hoặc mã phòng (xxx-xxxx-xxx)..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />
          </div>
          <select
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc hình thức họp"
            className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Tất cả hình thức</option>
            <option value="ONLINE">Online (Google Meet)</option>
            <option value="OFFLINE">Offline (Tại phòng)</option>
            <option value="HYBRID">Hybrid</option>
          </select>
        </div>

        <MeetingsList
          items={items}
          total={data?.total ?? 0}
          page={data?.page ?? page}
          pageSize={data?.page_size ?? pageSize}
          totalPages={data?.total_pages ?? 1}
          isLoading={isLoading}
          isError={isError}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
          onSelectDetail={(m) => setDetailMeeting(m)}
          onEdit={(m) => {
            setEditingMeeting(m);
            setCreateOpen(true);
          }}
          onCancel={(m) => setCancellingMeeting(m)}
        />
      </div>

      <CreateMeetingModal
        isOpen={createOpen}
        editingMeeting={editingMeeting}
        onClose={() => {
          setCreateOpen(false);
          setEditingMeeting(null);
        }}
      />

      <MeetingDetailModal
        meeting={liveDetail || detailMeeting}
        onClose={() => setDetailMeeting(null)}
        onEdit={(m) => {
          setEditingMeeting(m);
          setCreateOpen(true);
        }}
      />

      <CancelMeetingModal
        meeting={cancellingMeeting}
        onClose={() => setCancellingMeeting(null)}
      />
    </div>
  );
};
