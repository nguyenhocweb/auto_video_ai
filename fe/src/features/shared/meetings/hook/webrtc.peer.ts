import { IceServerConfig } from "../type/meeting.type";

export interface StreamMeta {
  cameraStreamId?: string | null;
  screenStreamId?: string | null;
}

export interface PeerContextHandlers {
  getSelfKey: () => string;
  getIceServers: () => IceServerConfig[];
  getLocalCam: () => MediaStream | null;
  getLocalScreen: () => MediaStream | null;
  sendSignal: (payload: Record<string, unknown>) => void;
  onRemoteStream: (peerKey: string, stream: MediaStream, kind: "camera" | "screen") => void;
  onRemoteStreamRemoved: (peerKey: string) => void;
}

export class WebRTCPeerMesh {
  private pcs = new Map<string, RTCPeerConnection>();
  private makingOffer = new Map<string, boolean>();
  private ignoreOffer = new Map<string, boolean>();
  private remoteMeta = new Map<string, StreamMeta>();
  private handlers: PeerContextHandlers;

  constructor(handlers: PeerContextHandlers) {
    this.handlers = handlers;
  }

  public syncAllLocalTracks() {
    this.pcs.forEach((pc, remoteKey) => {
      this.syncTracksForPeer(pc, remoteKey);
    });
  }

  private syncTracksForPeer(pc: RTCPeerConnection, remoteKey: string) {
    const cam = this.handlers.getLocalCam();
    const screen = this.handlers.getLocalScreen();
    const desired = new Map<string, { track: MediaStreamTrack; stream: MediaStream }>();

    cam?.getTracks().forEach((track) => desired.set(track.id, { track, stream: cam }));
    screen?.getTracks().forEach((track) => desired.set(track.id, { track, stream: screen }));

    pc.getSenders().forEach((sender) => {
      if (sender.track && !desired.has(sender.track.id)) {
        try {
          pc.removeTrack(sender);
        } catch {
          // Bỏ qua lỗi sender đã đóng
        }
      }
    });

    const existingTrackIds = new Set(pc.getSenders().map((s) => s.track?.id).filter(Boolean));
    desired.forEach(({ track, stream }) => {
      if (!existingTrackIds.has(track.id)) {
        pc.addTrack(track, stream);
      }
    });

    if (pc.getTransceivers().length === 0 && desired.size === 0) {
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });
    }
    void remoteKey;
  }

  public getOrCreatePeer(remoteKey: string, initiateOffer = false): RTCPeerConnection {
    const existing = this.pcs.get(remoteKey);
    if (existing) return existing;

    const iceServers = this.handlers.getIceServers();
    const pc = new RTCPeerConnection({
      iceServers: iceServers.length
        ? (iceServers as RTCIceServer[])
        : [{ urls: ["stun:stun.l.google.com:19302"] }],
    });
    this.pcs.set(remoteKey, pc);

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.handlers.sendSignal({
          event: "WEBRTC_ICE",
          target_key: remoteKey,
          candidate: ev.candidate,
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] || new MediaStream([ev.track]);
      const meta = this.remoteMeta.get(remoteKey);
      const isScreen = Boolean(meta?.screenStreamId && stream.id === meta.screenStreamId);
      this.handlers.onRemoteStream(remoteKey, stream, isScreen ? "screen" : "camera");

      ev.track.onended = () => {
        if (isScreen) {
          this.handlers.onRemoteStreamRemoved(`${remoteKey}::screen`);
        }
      };
    };

    pc.onnegotiationneeded = async () => {
      await this.sendOffer(remoteKey, pc);
    };

    this.syncTracksForPeer(pc, remoteKey);
    if (initiateOffer) {
      void this.sendOffer(remoteKey, pc);
    }
    return pc;
  }

  private async sendOffer(remoteKey: string, pc: RTCPeerConnection) {
    try {
      this.makingOffer.set(remoteKey, true);
      const offer = await pc.createOffer();
      if (pc.signalingState !== "stable") return;
      await pc.setLocalDescription(offer);
      this.handlers.sendSignal({
        event: "WEBRTC_OFFER",
        target_key: remoteKey,
        sdp: pc.localDescription,
        camera_stream_id: this.handlers.getLocalCam()?.id || null,
        screen_stream_id: this.handlers.getLocalScreen()?.id || null,
      });
    } catch {
      // Bỏ qua race trong lúc renegotiate
    } finally {
      this.makingOffer.set(remoteKey, false);
    }
  }

  public async handleSignal(data: Record<string, unknown>) {
    const remoteKey = String(data.from_key || "");
    if (!remoteKey) return;
    const event = String(data.event || "");

    if (event === "WEBRTC_ICE" && data.candidate) {
      const pc = this.getOrCreatePeer(remoteKey, false);
      try {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate as RTCIceCandidateInit));
      } catch {
        if (!this.ignoreOffer.get(remoteKey)) {
          // Bỏ qua ICE đến trước remoteDescription
        }
      }
      return;
    }

    if (event === "WEBRTC_OFFER" && data.sdp) {
      this.remoteMeta.set(remoteKey, {
        cameraStreamId: (data.camera_stream_id as string | null) || null,
        screenStreamId: (data.screen_stream_id as string | null) || null,
      });
      const pc = this.getOrCreatePeer(remoteKey, false);
      const polite = this.handlers.getSelfKey() < remoteKey;
      const offerCollision =
        Boolean(this.makingOffer.get(remoteKey)) || pc.signalingState !== "stable";
      const ignore = !polite && offerCollision;
      this.ignoreOffer.set(remoteKey, ignore);
      if (ignore) return;

      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.handlers.sendSignal({
        event: "WEBRTC_ANSWER",
        target_key: remoteKey,
        sdp: pc.localDescription,
        camera_stream_id: this.handlers.getLocalCam()?.id || null,
        screen_stream_id: this.handlers.getLocalScreen()?.id || null,
      });
      return;
    }

    if (event === "WEBRTC_ANSWER" && data.sdp) {
      this.remoteMeta.set(remoteKey, {
        cameraStreamId: (data.camera_stream_id as string | null) || null,
        screenStreamId: (data.screen_stream_id as string | null) || null,
      });
      const pc = this.pcs.get(remoteKey);
      if (pc && pc.signalingState === "have-local-offer") {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
      }
    }
  }

  public removePeer(remoteKey: string) {
    const pc = this.pcs.get(remoteKey);
    if (pc) {
      pc.close();
      this.pcs.delete(remoteKey);
    }
    this.remoteMeta.delete(remoteKey);
    this.handlers.onRemoteStreamRemoved(remoteKey);
  }

  public closeAll() {
    this.pcs.forEach((pc) => pc.close());
    this.pcs.clear();
    this.remoteMeta.clear();
  }
}
