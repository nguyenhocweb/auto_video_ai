"use client";

import React, { useState } from "react";
import {
  FaCheck,
  FaCopy,
  FaDesktop,
  FaKey,
  FaLink,
  FaLock,
  FaMicrophoneSlash,
  FaTimes,
  FaUserClock,
} from "react-icons/fa";
import { toast } from "sonner";
import { useGetMeetingDetail, useGetWaitingKnocks } from "../hook/useGetMeetings";
import { useMeetingRoomActions } from "../hook/useMeetingRoomActions";
import { KnockItem, PeerRoomState, ScreenSharePolicy } from "../type/meeting.type";

interface HostModerationPanelProps {
  meetingId: string;
  roomSettings: {
    allow_screen_share: boolean;
    screen_share_policy: ScreenSharePolicy;
    is_locked: boolean;
  };
  peers: PeerRoomState[];
  liveKnocks: KnockItem[];
  onRemoveKnock: (knockId: string) => void;
  onMuteAll: () => void;
  onForceStopScreen: (peerKey: string) => void;
  onKickPeer: (peerKey: string) => void;
}

export const HostModerationPanel: React.FC<HostModerationPanelProps> = ({
  meetingId,
  roomSettings,
  peers,
  liveKnocks,
  onRemoveKnock,
  onMuteAll,
  onForceStopScreen,
  onKickPeer,
}) => {
  const { data: detail } = useGetMeetingDetail(meetingId, true);
  const { data: fetchedKnocks = [] } = useGetWaitingKnocks(meetingId, true);
  const { updateSettings, decideKnock, toggleUserScreenPermission } =
    useMeetingRoomActions(meetingId);
  const [allowShareOnAdmit, setAllowShareOnAdmit] = useState(false);

  const knockMap = new Map<string, KnockItem>();
  fetchedKnocks.forEach((k) => knockMap.set(k.id, k));
  liveKnocks.forEach((k) => knockMap.set(k.id, k));
  const combinedKnocks = Array.from(knockMap.values());

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error("Không thể sao chép vào clipboard.");
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {detail && (
        <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
          <p className="font-bold text-zinc-200 flex items-center gap-1.5">
            <FaKey className="text-blue-400" /> Chia sẻ nhanh cho khách ngoài
          </p>
          <div className="flex items-center justify-between gap-2 bg-zinc-900 rounded-lg px-2.5 py-1.5 border border-zinc-800">
            <span className="text-zinc-400">
              Passcode: <strong className="text-white font-mono">{detail.passcode || "------"}</strong>
            </span>
            {detail.passcode && (
              <button
                type="button"
                onClick={() => copyText(detail.passcode!, "mật khẩu phòng")}
                className="text-blue-400 hover:text-blue-300"
              >
                <FaCopy />
              </button>
            )}
          </div>
          {detail.share_join_url && (
            <button
              type="button"
              onClick={() => copyText(detail.share_join_url!, "link chia sẻ")}
              className="w-full py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center gap-1.5 font-semibold"
            >
              <FaLink className="text-blue-400" /> Sao chép Link chia sẻ
            </button>
          )}
        </div>
      )}

      <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
        <p className="font-bold text-zinc-200">Quyền điều hành phòng</p>

        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="text-zinc-300 flex items-center gap-1.5">
            <FaDesktop className="text-emerald-400" /> Bật chia sẻ màn hình
          </span>
          <input
            type="checkbox"
            checked={roomSettings.allow_screen_share}
            onChange={(e) =>
              updateSettings.mutate({
                id: meetingId,
                payload: { allow_screen_share: e.target.checked },
              })
            }
            className="w-4 h-4 rounded text-blue-600"
          />
        </label>

        <div>
          <label className="block text-[11px] text-zinc-400 mb-1">Chế độ chia sẻ màn hình</label>
          <select
            value={roomSettings.screen_share_policy}
            onChange={(e) =>
              updateSettings.mutate({
                id: meetingId,
                payload: { screen_share_policy: e.target.value as ScreenSharePolicy },
              })
            }
            disabled={!roomSettings.allow_screen_share}
            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 disabled:opacity-40"
          >
            <option value="REQUIRE_APPROVAL">Phải được Chủ phòng cấp quyền</option>
            <option value="ALL">Tất cả mọi người</option>
            <option value="HOST_ONLY">Chỉ Chủ phòng</option>
          </select>
        </div>

        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="text-zinc-300 flex items-center gap-1.5">
            <FaLock className="text-amber-400" /> Khóa phòng (chặn người mới)
          </span>
          <input
            type="checkbox"
            checked={roomSettings.is_locked}
            onChange={(e) =>
              updateSettings.mutate({
                id: meetingId,
                payload: { is_locked: e.target.checked },
              })
            }
            className="w-4 h-4 rounded text-blue-600"
          />
        </label>

        <button
          type="button"
          onClick={onMuteAll}
          className="w-full py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold flex items-center justify-center gap-1.5"
        >
          <FaMicrophoneSlash className="text-rose-400" /> Tắt mic tất cả mọi người
        </button>
      </div>

      <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="font-bold text-amber-300 flex items-center gap-1.5">
            <FaUserClock /> Phòng chờ duyệt ({combinedKnocks.length})
          </p>
          <label className="text-[10px] text-zinc-400 flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={allowShareOnAdmit}
              onChange={(e) => setAllowShareOnAdmit(e.target.checked)}
              className="rounded"
            />
            Kèm share
          </label>
        </div>

        {combinedKnocks.length === 0 ? (
          <p className="text-[11px] text-zinc-500">Hiện không có ai đang chờ duyệt.</p>
        ) : (
          <div className="space-y-2">
            {combinedKnocks.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between gap-2 bg-zinc-900 border border-zinc-800 rounded-lg p-2"
              >
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{k.guest_name}</p>
                  <p className="text-[10px] text-zinc-400">
                    {k.access_via === "UNACCEPTED_INVITE" ? "Chưa RSVP" : "Link chia sẻ"}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      decideKnock.mutate(
                        {
                          id: meetingId,
                          knockId: k.id,
                          decision: "APPROVE",
                          allowScreenShare: allowShareOnAdmit,
                        },
                        { onSuccess: () => onRemoveKnock(k.id) }
                      )
                    }
                    className="p-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white"
                    title="Duyệt vào"
                  >
                    <FaCheck />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      decideKnock.mutate(
                        { id: meetingId, knockId: k.id, decision: "REJECT" },
                        { onSuccess: () => onRemoveKnock(k.id) }
                      )
                    }
                    className="p-1.5 rounded-md bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white"
                    title="Từ chối"
                  >
                    <FaTimes />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
        <p className="font-bold text-zinc-200">Thành viên đang online ({peers.length})</p>
        {peers.map((p) => (
          <div
            key={p.participant_key}
            className="flex items-center justify-between gap-2 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2"
          >
            <div className="min-w-0">
              <p className="font-semibold text-white truncate">{p.display_name}</p>
              <p className="text-[10px] text-zinc-400">
                {p.can_share_screen ? "Có quyền share màn hình" : "Chưa cấp quyền share"}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {p.user_id && p.role !== "HOST" && (
                <button
                  type="button"
                  onClick={() =>
                    toggleUserScreenPermission.mutate({
                      id: meetingId,
                      targetUserId: p.user_id!,
                      canShareScreen: !p.can_share_screen,
                    })
                  }
                  className={`px-2 py-1 rounded text-[10px] font-bold ${
                    p.can_share_screen ? "bg-blue-600 text-white" : "bg-zinc-800 text-zinc-300"
                  }`}
                >
                  {p.can_share_screen ? "Tắt Share" : "Cấp Share"}
                </button>
              )}
              {p.screen_sharing && (
                <button
                  type="button"
                  onClick={() => onForceStopScreen(p.participant_key)}
                  className="px-2 py-1 rounded bg-amber-600 text-white text-[10px] font-bold"
                >
                  Dừng
                </button>
              )}
              {p.role !== "HOST" && (
                <button
                  type="button"
                  onClick={() => onKickPeer(p.participant_key)}
                  className="px-2 py-1 rounded bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white text-[10px] font-bold"
                >
                  Đuổi
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
