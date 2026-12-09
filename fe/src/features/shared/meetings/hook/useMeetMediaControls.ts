import { MutableRefObject, useCallback, useState } from "react";
import { toast } from "sonner";
import { PeerRoomState, ScreenSharePolicy } from "../type/meeting.type";
import { WebRTCPeerMesh } from "./webrtc.peer";

export const stopMediaStreamTracks = (stream: MediaStream | null) => {
  stream?.getTracks().forEach((t) => t.stop());
};

interface UseMeetMediaControlsArgs {
  selfPeer: PeerRoomState | null;
  roomSettings: {
    allow_screen_share: boolean;
    screen_share_policy: ScreenSharePolicy;
    is_locked: boolean;
  };
  localCamRef: MutableRefObject<MediaStream | null>;
  localScreenRef: MutableRefObject<MediaStream | null>;
  meshRef: MutableRefObject<WebRTCPeerMesh | null>;
  sendWs: (payload: Record<string, unknown>) => void;
}

export const useMeetMediaControls = ({
  selfPeer,
  roomSettings,
  localCamRef,
  localScreenRef,
  meshRef,
  sendWs,
}: UseMeetMediaControlsArgs) => {
  const [localCamStream, setLocalCamStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);

  const stopScreenShare = useCallback(
    (notifyServer = true) => {
      if (localScreenRef.current) {
        stopMediaStreamTracks(localScreenRef.current);
        localScreenRef.current = null;
        setLocalScreenStream(null);
        meshRef.current?.syncAllLocalTracks();
      }
      if (notifyServer) {
        sendWs({ event: "SCREEN_SHARE_STOP" });
      }
    },
    [localScreenRef, meshRef, sendWs]
  );

  const toggleMic = useCallback(async () => {
    try {
      const nextMic = !(selfPeer?.mic_on ?? false);
      if (!localCamRef.current) {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localCamRef.current = s;
        setLocalCamStream(s);
        meshRef.current?.syncAllLocalTracks();
      } else {
        const audioTracks = localCamRef.current.getAudioTracks();
        if (audioTracks.length === 0 && nextMic) {
          const aud = await navigator.mediaDevices.getUserMedia({ audio: true });
          aud.getAudioTracks().forEach((t) => localCamRef.current?.addTrack(t));
          meshRef.current?.syncAllLocalTracks();
        } else {
          audioTracks.forEach((t) => {
            t.enabled = nextMic;
          });
        }
      }
      sendWs({ event: "MEDIA_STATE", mic_on: nextMic });
    } catch {
      toast.error("Không thể truy cập Micro trên thiết bị của bạn.");
    }
  }, [localCamRef, meshRef, selfPeer?.mic_on, sendWs]);

  const toggleCamera = useCallback(async () => {
    try {
      const nextCam = !(selfPeer?.cam_on ?? false);
      if (!localCamRef.current) {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        s.getVideoTracks().forEach((t) => {
          t.enabled = nextCam;
        });
        localCamRef.current = s;
        setLocalCamStream(s);
        meshRef.current?.syncAllLocalTracks();
      } else {
        const videoTracks = localCamRef.current.getVideoTracks();
        if (videoTracks.length === 0 && nextCam) {
          const vid = await navigator.mediaDevices.getUserMedia({ video: true });
          vid.getVideoTracks().forEach((t) => localCamRef.current?.addTrack(t));
          meshRef.current?.syncAllLocalTracks();
        } else {
          videoTracks.forEach((t) => {
            t.enabled = nextCam;
          });
        }
      }
      sendWs({ event: "MEDIA_STATE", cam_on: nextCam });
    } catch {
      toast.error("Không thể bật Camera trên thiết bị của bạn.");
    }
  }, [localCamRef, meshRef, selfPeer?.cam_on, sendWs]);

  const startScreenShare = useCallback(async () => {
    const canShare =
      selfPeer?.role === "HOST" ||
      (roomSettings.allow_screen_share &&
        (roomSettings.screen_share_policy === "ALL" ||
          (roomSettings.screen_share_policy === "REQUIRE_APPROVAL" && selfPeer?.can_share_screen)));
    if (!canShare) {
      toast.error("Chủ phòng chưa cho phép bạn chia sẻ màn hình.");
      return;
    }
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = screen.getVideoTracks()[0];
      if (track) {
        track.onended = () => stopScreenShare(true);
      }
      localScreenRef.current = screen;
      setLocalScreenStream(screen);
      meshRef.current?.syncAllLocalTracks();
      sendWs({ event: "SCREEN_SHARE_START" });
    } catch {
      toast.info("Bạn đã hủy chọn màn hình chia sẻ.");
    }
  }, [localScreenRef, meshRef, roomSettings, selfPeer, sendWs, stopScreenShare]);

  return {
    localCamStream,
    localScreenStream,
    setLocalCamStream,
    setLocalScreenStream,
    toggleMic,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
  };
};
