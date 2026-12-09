"use client";

import React, { useState } from "react";
import { FaPaperPlane, FaTimes } from "react-icons/fa";
import { formatVietnamShortTime } from "@/src/core/lib/date-utils";
import { KnockItem, PeerRoomState, RoomChatMessage, ScreenSharePolicy } from "../type/meeting.type";
import { HostModerationPanel } from "./HostModerationPanel";

interface MeetSideDrawerProps {
  activeTab: "chat" | "people" | "host";
  meetingId: string;
  isHost: boolean;
  selfPeer: PeerRoomState | null;
  peers: PeerRoomState[];
  roomSettings: {
    allow_screen_share: boolean;
    screen_share_policy: ScreenSharePolicy;
    is_locked: boolean;
  };
  chatMessages: RoomChatMessage[];
  liveKnocks: KnockItem[];
  onRemoveKnock: (knockId: string) => void;
  onSendChat: (text: string) => void;
  onMuteAll: () => void;
  onForceStopScreen: (key: string) => void;
  onKickPeer: (key: string) => void;
  onClose: () => void;
}

export const MeetSideDrawer: React.FC<MeetSideDrawerProps> = ({
  activeTab,
  meetingId,
  isHost,
  selfPeer,
  peers,
  roomSettings,
  chatMessages,
  liveKnocks,
  onRemoveKnock,
  onSendChat,
  onMuteAll,
  onForceStopScreen,
  onKickPeer,
  onClose,
}) => {
  const [chatInput, setChatInput] = useState("");
  const allMembers = selfPeer ? [selfPeer, ...peers] : peers;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput("");
  };

  return (
    <aside className="w-full lg:w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col shrink-0 max-h-full">
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">
          {activeTab === "chat"
            ? "Tin nhắn trong cuộc họp"
            : activeTab === "people"
              ? `Thành viên (${allMembers.length})`
              : "Điều hành Chủ phòng"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <FaTimes />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "chat" && (
          <div className="space-y-3">
            {chatMessages.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-6">
                Chưa có tin nhắn nào. Gửi tin nhắn cho mọi người tại đây.
              </p>
            ) : (
              chatMessages.map((msg, idx) => (
                <div key={idx} className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-blue-300">{msg.sender_name}</span>
                    <span className="text-[10px] text-zinc-500">
                      {formatVietnamShortTime(msg.timestamp)}
                    </span>
                  </div>
                  <p className="text-zinc-200 break-words whitespace-pre-wrap">{msg.text}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "people" && (
          <div className="space-y-2">
            {allMembers.map((m) => (
              <div
                key={m.participant_key}
                className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {m.display_name}{" "}
                    {selfPeer?.participant_key === m.participant_key ? "(Bạn)" : ""}
                  </p>
                  <p className="text-[10px] text-zinc-400">{m.role}</p>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold">
                  {m.screen_sharing && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600/20 text-emerald-400">
                      Sharing
                    </span>
                  )}
                  <span className={m.mic_on ? "text-emerald-400" : "text-rose-400"}>
                    {m.mic_on ? "Mic ON" : "Muted"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "host" && isHost && (
          <HostModerationPanel
            meetingId={meetingId}
            roomSettings={roomSettings}
            peers={peers}
            liveKnocks={liveKnocks}
            onRemoveKnock={onRemoveKnock}
            onMuteAll={onMuteAll}
            onForceStopScreen={onForceStopScreen}
            onKickPeer={onKickPeer}
          />
        )}
      </div>

      {activeTab === "chat" && (
        <form onSubmit={handleSend} className="p-3 border-t border-zinc-800 flex items-center gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Nhập tin nhắn..."
            className="flex-1 px-3 py-2 text-xs rounded-xl bg-zinc-950 border border-zinc-700 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs"
          >
            <FaPaperPlane />
          </button>
        </form>
      )}
    </aside>
  );
};
