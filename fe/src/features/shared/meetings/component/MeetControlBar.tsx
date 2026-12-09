"use client";

import React from "react";
import Link from "next/link";
import {
  FaCommentDots,
  FaDesktop,
  FaHandPaper,
  FaMicrophone,
  FaMicrophoneSlash,
  FaPhoneSlash,
  FaShieldAlt,
  FaUsers,
  FaVideo,
  FaVideoSlash,
} from "react-icons/fa";
import { PeerRoomState } from "../type/meeting.type";

interface MeetControlBarProps {
  selfPeer: PeerRoomState | null;
  totalPeers: number;
  canShareScreen: boolean;
  isSharingScreen: boolean;
  isHost: boolean;
  waitingKnocksCount: number;
  drawerTab: "chat" | "people" | "host" | null;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
  onToggleHand: () => void;
  onToggleDrawer: (tab: "chat" | "people" | "host") => void;
  onHostEndClick: () => void;
}

export const MeetControlBar: React.FC<MeetControlBarProps> = ({
  selfPeer,
  totalPeers,
  canShareScreen,
  isSharingScreen,
  isHost,
  waitingKnocksCount,
  drawerTab,
  onToggleMic,
  onToggleCamera,
  onStartScreenShare,
  onStopScreenShare,
  onToggleHand,
  onToggleDrawer,
  onHostEndClick,
}) => {
  return (
    <footer className="h-20 px-4 bg-zinc-900 border-t border-zinc-800 flex items-center justify-center gap-2 sm:gap-3 shrink-0">
      <button
        type="button"
        onClick={onToggleMic}
        className={`w-12 h-12 rounded-full flex items-center justify-center text-base transition-colors ${
          selfPeer?.mic_on
            ? "bg-zinc-800 hover:bg-zinc-700 text-white"
            : "bg-rose-600 hover:bg-rose-700 text-white"
        }`}
        title="Bật / Tắt Micro"
      >
        {selfPeer?.mic_on ? <FaMicrophone /> : <FaMicrophoneSlash />}
      </button>

      <button
        type="button"
        onClick={onToggleCamera}
        className={`w-12 h-12 rounded-full flex items-center justify-center text-base transition-colors ${
          selfPeer?.cam_on
            ? "bg-zinc-800 hover:bg-zinc-700 text-white"
            : "bg-rose-600 hover:bg-rose-700 text-white"
        }`}
        title="Bật / Tắt Camera"
      >
        {selfPeer?.cam_on ? <FaVideo /> : <FaVideoSlash />}
      </button>

      <button
        type="button"
        onClick={isSharingScreen ? onStopScreenShare : onStartScreenShare}
        disabled={!isSharingScreen && !canShareScreen}
        className={`h-12 px-4 rounded-full flex items-center gap-2 text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
          isSharingScreen
            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
            : "bg-zinc-800 hover:bg-zinc-700 text-white"
        }`}
        title={
          canShareScreen
            ? "Chia sẻ màn hình"
            : "Chủ phòng chưa cho phép chia sẻ màn hình"
        }
      >
        <FaDesktop className="text-sm" />
        <span className="hidden sm:inline">
          {isSharingScreen ? "Dừng chia sẻ" : "Chia sẻ màn hình"}
        </span>
      </button>

      <button
        type="button"
        onClick={onToggleHand}
        className={`w-12 h-12 rounded-full flex items-center justify-center text-base transition-colors ${
          selfPeer?.hand_raised
            ? "bg-amber-500 text-zinc-950"
            : "bg-zinc-800 hover:bg-zinc-700 text-white"
        }`}
        title="Giơ tay phát biểu"
      >
        <FaHandPaper />
      </button>

      <button
        type="button"
        onClick={() => onToggleDrawer("chat")}
        className={`w-12 h-12 rounded-full flex items-center justify-center text-base ${
          drawerTab === "chat"
            ? "bg-blue-600 text-white"
            : "bg-zinc-800 hover:bg-zinc-700 text-white"
        }`}
        title="Trò chuyện"
      >
        <FaCommentDots />
      </button>

      <button
        type="button"
        onClick={() => onToggleDrawer("people")}
        className={`w-12 h-12 rounded-full flex items-center justify-center text-base relative ${
          drawerTab === "people"
            ? "bg-blue-600 text-white"
            : "bg-zinc-800 hover:bg-zinc-700 text-white"
        }`}
        title="Danh sách thành viên"
      >
        <FaUsers />
        <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full bg-zinc-700 text-[10px] font-bold">
          {totalPeers}
        </span>
      </button>

      {isHost && (
        <button
          type="button"
          onClick={() => onToggleDrawer("host")}
          className={`w-12 h-12 rounded-full flex items-center justify-center text-base relative ${
            drawerTab === "host"
              ? "bg-blue-600 text-white"
              : "bg-zinc-800 hover:bg-zinc-700 text-white"
          }`}
          title="Bảng điều hành Chủ phòng"
        >
          <FaShieldAlt />
          {waitingKnocksCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-black flex items-center justify-center">
              {waitingKnocksCount}
            </span>
          )}
        </button>
      )}

      {isHost ? (
        <button
          type="button"
          onClick={onHostEndClick}
          className="h-12 px-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2"
          title="Kết thúc cuộc họp"
        >
          <FaPhoneSlash />
          <span className="hidden sm:inline">Kết thúc</span>
        </button>
      ) : (
        <Link
          href="/meetings"
          className="h-12 px-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2"
          title="Rời khỏi phòng họp"
        >
          <FaPhoneSlash />
          <span className="hidden sm:inline">Rời phòng</span>
        </Link>
      )}
    </footer>
  );
};
