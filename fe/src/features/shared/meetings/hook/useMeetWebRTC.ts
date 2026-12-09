import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { buildMeetingRoomWsUrl } from "../service/meeting.room.service";
import {
  IceServerConfig,
  KnockItem,
  PeerRoomState,
  RoomChatMessage,
  ScreenSharePolicy,
} from "../type/meeting.type";
import { stopMediaStreamTracks, useMeetMediaControls } from "./useMeetMediaControls";
import { WebRTCPeerMesh } from "./webrtc.peer";

interface UseMeetWebRTCArgs {
  roomCode: string;
  ticket: string | null;
  iceServers: IceServerConfig[];
}

export const useMeetWebRTC = ({ roomCode, ticket, iceServers }: UseMeetWebRTCArgs) => {
  const [selfPeer, setSelfPeer] = useState<PeerRoomState | null>(null);
  const [peers, setPeers] = useState<PeerRoomState[]>([]);
  const [roomSettings, setRoomSettings] = useState<{
    allow_screen_share: boolean;
    screen_share_policy: ScreenSharePolicy;
    is_locked: boolean;
  }>({ allow_screen_share: false, screen_share_policy: "REQUIRE_APPROVAL", is_locked: false });
  const [remoteCameras, setRemoteCameras] = useState<Record<string, MediaStream>>({});
  const [remoteScreens, setRemoteScreens] = useState<Record<string, MediaStream>>({});
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [waitingKnocks, setWaitingKnocks] = useState<KnockItem[]>([]);
  const [connectionState, setConnectionState] = useState<
    "CONNECTING" | "CONNECTED" | "ENDED" | "KICKED" | "ERROR"
  >("CONNECTING");
  const [endReason, setEndReason] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const meshRef = useRef<WebRTCPeerMesh | null>(null);
  const selfKeyRef = useRef<string>("");
  const localCamRef = useRef<MediaStream | null>(null);
  const localScreenRef = useRef<MediaStream | null>(null);
  const iceRef = useRef<IceServerConfig[]>(iceServers);
  iceRef.current = iceServers;

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const media = useMeetMediaControls({
    selfPeer,
    roomSettings,
    localCamRef,
    localScreenRef,
    meshRef,
    sendWs,
  });

  useEffect(() => {
    if (!ticket || !roomCode) return;
    setConnectionState("CONNECTING");

    const mesh = new WebRTCPeerMesh({
      getSelfKey: () => selfKeyRef.current,
      getIceServers: () => iceRef.current,
      getLocalCam: () => localCamRef.current,
      getLocalScreen: () => localScreenRef.current,
      sendSignal: sendWs,
      onRemoteStream: (peerKey, stream, kind) => {
        if (kind === "screen") setRemoteScreens((prev) => ({ ...prev, [peerKey]: stream }));
        else setRemoteCameras((prev) => ({ ...prev, [peerKey]: stream }));
      },
      onRemoteStreamRemoved: (keyOrTag) => {
        if (keyOrTag.endsWith("::screen")) {
          const pKey = keyOrTag.replace("::screen", "");
          setRemoteScreens((prev) => {
            const next = { ...prev };
            delete next[pKey];
            return next;
          });
          return;
        }
        setRemoteCameras((prev) => {
          const next = { ...prev };
          delete next[keyOrTag];
          return next;
        });
        setRemoteScreens((prev) => {
          const next = { ...prev };
          delete next[keyOrTag];
          return next;
        });
      },
    });
    meshRef.current = mesh;

    const ws = new WebSocket(buildMeetingRoomWsUrl(roomCode, ticket));
    wsRef.current = ws;

    ws.onmessage = async (msgEvent) => {
      try {
        const data = JSON.parse(msgEvent.data) as Record<string, unknown>;
        const evt = String(data.event || "");

        if (evt === "ROOM_WELCOME") {
          const me = data.self as PeerRoomState;
          selfKeyRef.current = me.participant_key;
          setSelfPeer(me);
          const remotePeers = (data.peers as PeerRoomState[]) || [];
          setPeers(remotePeers);
          if (data.settings) {
            setRoomSettings(
              data.settings as {
                allow_screen_share: boolean;
                screen_share_policy: ScreenSharePolicy;
                is_locked: boolean;
              }
            );
          }
          setConnectionState("CONNECTED");
          remotePeers.forEach((rp) => {
            mesh.getOrCreatePeer(rp.participant_key, me.participant_key < rp.participant_key);
          });
        } else if (evt === "PEER_JOINED") {
          const peer = data.peer as PeerRoomState;
          setPeers((prev) => [...prev.filter((p) => p.participant_key !== peer.participant_key), peer]);
          mesh.getOrCreatePeer(peer.participant_key, selfKeyRef.current < peer.participant_key);
        } else if (evt === "PEER_LEFT") {
          const pKey = String(data.participant_key || "");
          setPeers((prev) => prev.filter((p) => p.participant_key !== pKey));
          mesh.removePeer(pKey);
        } else if (evt === "PEER_STATE_UPDATED") {
          const updated = data.peer as PeerRoomState;
          if (updated.participant_key === selfKeyRef.current) setSelfPeer(updated);
          else {
            setPeers((prev) =>
              prev.map((p) => (p.participant_key === updated.participant_key ? updated : p))
            );
          }
          if (!updated.screen_sharing) {
            setRemoteScreens((prev) => {
              if (!prev[updated.participant_key]) return prev;
              const next = { ...prev };
              delete next[updated.participant_key];
              return next;
            });
          }
        } else if (evt === "ROOM_SETTINGS_UPDATED") {
          setRoomSettings({
            allow_screen_share: Boolean(data.allow_screen_share),
            screen_share_policy: data.screen_share_policy as ScreenSharePolicy,
            is_locked: Boolean(data.is_locked),
          });
        } else if (evt === "FORCE_STOP_SCREEN_SHARE") {
          stopMediaStreamTracks(localScreenRef.current);
          localScreenRef.current = null;
          media.setLocalScreenStream(null);
          mesh.syncAllLocalTracks();
          toast.error(String(data.reason || "Chia sẻ màn hình đã bị tắt bởi chủ phòng."));
        } else if (evt === "FORCE_MUTE") {
          localCamRef.current?.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
          toast.info("Chủ phòng đã tắt micro của bạn.");
        } else if (evt === "ROOM_CHAT") {
          setChatMessages((prev) => [...prev, data as unknown as RoomChatMessage]);
        } else if (evt === "KNOCK_NEW") {
          const knock = data.knock as KnockItem;
          setWaitingKnocks((prev) => [knock, ...prev.filter((k) => k.id !== knock.id)]);
          toast.warning(`${knock.guest_name} đang chờ duyệt vào phòng họp!`);
        } else if (evt === "MEETING_ENDED") {
          setConnectionState("ENDED");
          setEndReason("Chủ phòng đã kết thúc cuộc họp.");
        } else if (evt === "ROOM_KICKED") {
          setConnectionState("KICKED");
          setEndReason(String(data.reason || "Bạn đã bị mời rời khỏi phòng họp."));
        } else if (evt.startsWith("WEBRTC_")) {
          await mesh.handleSignal(data);
        }
      } catch {
        // Bỏ qua lỗi parse frame
      }
    };

    ws.onclose = (ev) => {
      if (ev.code === 4403) {
        setConnectionState("KICKED");
        setEndReason("Bạn không còn quyền truy cập phòng họp.");
      } else if (ev.code === 4410) {
        setConnectionState("ENDED");
        setEndReason("Phòng họp đã đóng hoặc chưa mở.");
      }
    };

    return () => {
      ws.close();
      mesh.closeAll();
      stopMediaStreamTracks(localCamRef.current);
      stopMediaStreamTracks(localScreenRef.current);
      localCamRef.current = null;
      localScreenRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, ticket, sendWs]);

  return {
    selfPeer,
    peers,
    roomSettings,
    localCamStream: media.localCamStream,
    localScreenStream: media.localScreenStream,
    remoteCameras,
    remoteScreens,
    chatMessages,
    waitingKnocks,
    setWaitingKnocks,
    connectionState,
    endReason,
    toggleMic: media.toggleMic,
    toggleCamera: media.toggleCamera,
    startScreenShare: media.startScreenShare,
    stopScreenShare: () => media.stopScreenShare(true),
    toggleHand: () => sendWs({ event: "MEDIA_STATE", hand_raised: !(selfPeer?.hand_raised ?? false) }),
    sendChat: (text: string) => {
      if (text.trim()) sendWs({ event: "ROOM_CHAT", text: text.trim() });
    },
    mutePeer: (targetKey: string) => sendWs({ event: "HOST_FORCE_MUTE", target_key: targetKey }),
    muteAll: () => sendWs({ event: "HOST_MUTE_ALL" }),
    forceStopPeerScreen: (targetKey: string) =>
      sendWs({ event: "HOST_FORCE_STOP_SCREEN", target_key: targetKey }),
    kickPeer: (targetKey: string) => sendWs({ event: "HOST_KICK_PEER", target_key: targetKey }),
  };
};
