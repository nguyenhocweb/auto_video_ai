"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FaArrowLeft, FaLock } from "react-icons/fa";
import { ConfirmModal } from "@/src/core/components/layout/public-ConfirmModal";
import { useMeetingRoomActions } from "../hook/useMeetingRoomActions";
import { useMeetWebRTC } from "../hook/useMeetWebRTC";
import { MeetingAccessResponse, PeerRoomState } from "../type/meeting.type";
import { MeetControlBar } from "./MeetControlBar";
import { MeetSideDrawer } from "./MeetSideDrawer";
import { MeetVideoTile } from "./MeetVideoTile";

interface MeetLiveRoomProps {
  roomCode: string;
  initialAccess: MeetingAccessResponse;
}

export const MeetLiveRoom: React.FC<MeetLiveRoomProps> = ({ roomCode, initialAccess }) => {
  const [drawerTab, setDrawerTab] = useState<"chat" | "people" | "host" | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const meeting = initialAccess.meeting;
  const { endRoom } = useMeetingRoomActions(meeting.id);

  const rtc = useMeetWebRTC({
    roomCode,
    ticket: initialAccess.room_join_ticket || null,
    iceServers: initialAccess.ice_servers,
  });

  const isHost = initialAccess.is_host || rtc.selfPeer?.role === "HOST";
  const allPeers: PeerRoomState[] = rtc.selfPeer ? [rtc.selfPeer, ...rtc.peers] : rtc.peers;

  const canShareScreen =
    isHost ||
    (rtc.roomSettings.allow_screen_share &&
      (rtc.roomSettings.screen_share_policy === "ALL" ||
        (rtc.roomSettings.screen_share_policy === "REQUIRE_APPROVAL" &&
          Boolean(rtc.selfPeer?.can_share_screen))));

  const activeRemoteScreenEntry = Object.entries(rtc.remoteScreens).find(([, s]) => Boolean(s));
  const spotlightScreen = rtc.localScreenStream
    ? { peer: rtc.selfPeer!, stream: rtc.localScreenStream, isLocal: true }
    : activeRemoteScreenEntry
      ? {
          peer:
            allPeers.find((p) => p.participant_key === activeRemoteScreenEntry[0]) || {
              participant_key: activeRemoteScreenEntry[0],
              display_name: "Thành viên đang chia sẻ",
              role: "PARTICIPANT",
              can_share_screen: true,
              mic_on: true,
              cam_on: false,
              screen_sharing: true,
              hand_raised: false,
            },
          stream: activeRemoteScreenEntry[1],
          isLocal: false,
        }
      : null;

  if (rtc.connectionState === "ENDED" || rtc.connectionState === "KICKED") {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center space-y-4">
          <h1 className="text-lg font-bold">{rtc.endReason || "Cuộc họp đã kết thúc"}</h1>
          <Link
            href="/meetings"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold"
          >
            <FaArrowLeft /> Quay về trang Lịch Họp
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-zinc-950 text-white flex flex-col">
      <header className="h-14 px-4 sm:px-6 border-b border-zinc-800 bg-zinc-900/90 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[11px] font-bold shrink-0">
            LIVE
          </span>
          <h1 className="text-sm font-bold truncate">{meeting.title}</h1>
          <span className="hidden sm:inline font-mono text-xs text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded">
            {roomCode}
          </span>
          {rtc.roomSettings.is_locked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
              <FaLock /> Đã khóa
            </span>
          )}
        </div>

        <div className="text-xs text-zinc-400 shrink-0">
          Chia sẻ màn hình:{" "}
          <strong className={canShareScreen ? "text-emerald-400" : "text-zinc-300"}>
            {rtc.roomSettings.allow_screen_share ? rtc.roomSettings.screen_share_policy : "TẮT"}
          </strong>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <main className="flex-1 p-3 sm:p-4 overflow-y-auto">
          {spotlightScreen ? (
            <div className="grid grid-cols-1 xl:grid-cols-4 gap-3 h-full">
              <div className="xl:col-span-3 min-h-[360px]">
                <MeetVideoTile
                  peer={spotlightScreen.peer}
                  stream={spotlightScreen.stream}
                  isLocal={spotlightScreen.isLocal}
                  isScreenTile
                  isViewerHost={isHost}
                  onForceStopScreen={rtc.forceStopPeerScreen}
                />
              </div>
              <div className="space-y-3 overflow-y-auto">
                {rtc.selfPeer && (
                  <MeetVideoTile peer={rtc.selfPeer} stream={rtc.localCamStream} isLocal />
                )}
                {rtc.peers.map((p) => (
                  <MeetVideoTile
                    key={p.participant_key}
                    peer={p}
                    stream={rtc.remoteCameras[p.participant_key] || null}
                    isViewerHost={isHost}
                    onForceMute={rtc.mutePeer}
                    onKick={rtc.kickPeer}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div
              className={`grid gap-3 h-full content-center ${
                allPeers.length <= 1
                  ? "grid-cols-1 max-w-3xl mx-auto"
                  : allPeers.length <= 4
                    ? "grid-cols-1 sm:grid-cols-2"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {rtc.selfPeer && (
                <MeetVideoTile peer={rtc.selfPeer} stream={rtc.localCamStream} isLocal />
              )}
              {rtc.peers.map((p) => (
                <MeetVideoTile
                  key={p.participant_key}
                  peer={p}
                  stream={rtc.remoteCameras[p.participant_key] || null}
                  isViewerHost={isHost}
                  onForceMute={rtc.mutePeer}
                  onKick={rtc.kickPeer}
                />
              ))}
            </div>
          )}
        </main>

        {drawerTab && (
          <MeetSideDrawer
            activeTab={drawerTab}
            meetingId={meeting.id}
            isHost={isHost}
            selfPeer={rtc.selfPeer}
            peers={rtc.peers}
            roomSettings={rtc.roomSettings}
            chatMessages={rtc.chatMessages}
            liveKnocks={rtc.waitingKnocks}
            onRemoveKnock={(kid) =>
              rtc.setWaitingKnocks((prev) => prev.filter((k) => k.id !== kid))
            }
            onSendChat={rtc.sendChat}
            onMuteAll={rtc.muteAll}
            onForceStopScreen={rtc.forceStopPeerScreen}
            onKickPeer={rtc.kickPeer}
            onClose={() => setDrawerTab(null)}
          />
        )}
      </div>

      <MeetControlBar
        selfPeer={rtc.selfPeer}
        totalPeers={allPeers.length}
        canShareScreen={canShareScreen}
        isSharingScreen={Boolean(rtc.localScreenStream)}
        isHost={isHost}
        waitingKnocksCount={rtc.waitingKnocks.length}
        drawerTab={drawerTab}
        onToggleMic={rtc.toggleMic}
        onToggleCamera={rtc.toggleCamera}
        onStartScreenShare={rtc.startScreenShare}
        onStopScreenShare={rtc.stopScreenShare}
        onToggleHand={rtc.toggleHand}
        onToggleDrawer={(tab) => setDrawerTab((prev) => (prev === tab ? null : tab))}
        onHostEndClick={() => setConfirmEndOpen(true)}
      />

      <ConfirmModal
        isOpen={confirmEndOpen}
        onClose={() => setConfirmEndOpen(false)}
        onConfirm={async () => {
          await endRoom.mutateAsync(meeting.id);
          setConfirmEndOpen(false);
        }}
        title="Kết thúc cuộc họp cho tất cả?"
        message="Toàn bộ thành viên đang trong phòng sẽ bị ngắt kết nối và cuộc họp sẽ chuyển sang trạng thái Đã kết thúc."
        confirmText="Kết thúc ngay"
        cancelText="Ở lại"
      />
    </div>
  );
};
