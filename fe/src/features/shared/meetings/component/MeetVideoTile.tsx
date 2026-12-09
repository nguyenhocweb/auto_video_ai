"use client";

import React, { useEffect, useRef } from "react";
import { FaDesktop, FaHandPaper, FaMicrophone, FaMicrophoneSlash, FaUserMinus } from "react-icons/fa";
import { PeerRoomState } from "../type/meeting.type";

interface MeetVideoTileProps {
  peer: PeerRoomState;
  stream: MediaStream | null;
  isLocal?: boolean;
  isScreenTile?: boolean;
  isViewerHost?: boolean;
  onForceMute?: (peerKey: string) => void;
  onForceStopScreen?: (peerKey: string) => void;
  onKick?: (peerKey: string) => void;
}

export const MeetVideoTile: React.FC<MeetVideoTileProps> = ({
  peer,
  stream,
  isLocal = false,
  isScreenTile = false,
  isViewerHost = false,
  onForceMute,
  onForceStopScreen,
  onKick,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const showVideo = Boolean(stream && (isScreenTile || peer.cam_on));
  const initials = (peer.display_name || "U").slice(0, 2).toUpperCase();

  return (
    <div
      className={`relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 flex items-center justify-center group ${
        isScreenTile ? "w-full h-full min-h-[360px]" : "aspect-video min-h-[180px]"
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal || isScreenTile}
        className={`w-full h-full ${isScreenTile ? "object-contain bg-black" : "object-cover"} ${
          showVideo ? "block" : "hidden"
        }`}
      />

      {!showVideo && (
        <div className="flex flex-col items-center gap-2">
          <div className="w-16 h-16 rounded-full bg-blue-600/25 border border-blue-500/40 text-blue-200 flex items-center justify-center text-lg font-black">
            {initials}
          </div>
          <span className="text-xs text-zinc-400 font-medium">{peer.display_name}</span>
        </div>
      )}

      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
        {peer.role === "HOST" && (
          <span className="px-2 py-0.5 rounded-md bg-blue-600/90 text-white text-[10px] font-bold">
            Chủ phòng
          </span>
        )}
        {peer.hand_raised && (
          <span className="px-2 py-0.5 rounded-md bg-amber-500 text-zinc-950 text-[10px] font-bold inline-flex items-center gap-1">
            <FaHandPaper /> Giơ tay
          </span>
        )}
        {isScreenTile && (
          <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold inline-flex items-center gap-1">
            <FaDesktop /> Màn hình
          </span>
        )}
      </div>

      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <span className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-xs font-semibold text-white truncate">
          {peer.display_name} {isLocal ? "(Bạn)" : ""}
        </span>
        <span
          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${
            peer.mic_on ? "bg-black/60 text-emerald-400" : "bg-rose-600/90 text-white"
          }`}
        >
          {peer.mic_on ? <FaMicrophone /> : <FaMicrophoneSlash />}
        </span>
      </div>

      {isViewerHost && !isLocal && (
        <div className="absolute top-2.5 right-2.5 hidden group-hover:flex items-center gap-1">
          {peer.mic_on && onForceMute && (
            <button
              type="button"
              onClick={() => onForceMute(peer.participant_key)}
              title="Tắt mic người này"
              className="p-1.5 rounded-lg bg-black/75 text-white hover:bg-rose-600 text-xs"
            >
              <FaMicrophoneSlash />
            </button>
          )}
          {isScreenTile && onForceStopScreen && (
            <button
              type="button"
              onClick={() => onForceStopScreen(peer.participant_key)}
              title="Dừng chia sẻ màn hình"
              className="p-1.5 rounded-lg bg-black/75 text-white hover:bg-amber-600 text-xs"
            >
              <FaDesktop />
            </button>
          )}
          {onKick && (
            <button
              type="button"
              onClick={() => onKick(peer.participant_key)}
              title="Mời ra khỏi phòng"
              className="p-1.5 rounded-lg bg-black/75 text-rose-400 hover:bg-rose-600 hover:text-white text-xs"
            >
              <FaUserMinus />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
