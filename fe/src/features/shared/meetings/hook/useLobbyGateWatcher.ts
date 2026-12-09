import { Dispatch, SetStateAction, useEffect } from "react";
import {
  buildMeetingLobbyWsUrl,
  evaluateRoomAccessService,
  getKnockStatusService,
} from "../service/meeting.room.service";
import { MeetingAccessResponse } from "../type/meeting.type";

interface UseLobbyGateWatcherArgs {
  roomCode: string;
  inviteToken: string | null;
  shareToken: string | null;
  token: string | null;
  access: MeetingAccessResponse | null;
  setAccess: Dispatch<SetStateAction<MeetingAccessResponse | null>>;
  recheckAccess: () => Promise<void>;
  onEnterLive: (resp: MeetingAccessResponse) => void;
}

export const useLobbyGateWatcher = ({
  roomCode,
  inviteToken,
  shareToken,
  token,
  access,
  setAccess,
  recheckAccess,
  onEnterLive,
}: UseLobbyGateWatcherArgs) => {
  useEffect(() => {
    if (!access) return;
    if (access.access_state !== "WAITING_APPROVAL" && access.access_state !== "WAIT_HOST_START") {
      return;
    }
    if (access.is_host && access.access_state === "WAIT_HOST_START") return;

    const wsUrl = buildMeetingLobbyWsUrl(roomCode, {
      knockToken: access.knock_token || undefined,
      accessToken: !access.knock_token ? token : undefined,
    });
    const ws = new WebSocket(wsUrl);

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as Record<string, unknown>;
        if (data.event === "KNOCK_APPROVED") {
          const ticket = String(data.room_join_ticket || "");
          if (data.room_state === "LIVE" && ticket) {
            onEnterLive({
              ...access,
              access_state: "ENTER_LIVE",
              room_join_ticket: ticket,
              can_share_screen: Boolean(data.can_share_screen),
            });
          } else {
            setAccess((prev) =>
              prev
                ? {
                    ...prev,
                    access_state: "WAIT_HOST_START",
                    room_join_ticket: ticket,
                    can_share_screen: Boolean(data.can_share_screen),
                    message: "Chủ phòng đã duyệt bạn! Đang chờ chủ phòng mở phòng họp...",
                  }
                : prev
            );
          }
        } else if (data.event === "KNOCK_REJECTED") {
          setAccess((prev) =>
            prev ? { ...prev, access_state: "REJECTED", message: String(data.message || "") } : prev
          );
        } else if (data.event === "ROOM_OPENED") {
          if (access.room_join_ticket) {
            onEnterLive({ ...access, access_state: "ENTER_LIVE" });
          } else {
            void recheckAccess();
          }
        }
      } catch {
        // Bỏ qua lỗi frame
      }
    };

    const poll = setInterval(async () => {
      if (access.access_state === "WAITING_APPROVAL" && access.knock_id && access.knock_token) {
        try {
          const k = await getKnockStatusService(roomCode, access.knock_id, access.knock_token);
          if (k.status === "APPROVED" && k.room_join_ticket) {
            const fresh = await evaluateRoomAccessService(roomCode, {
              invite_token: inviteToken,
              share_token: shareToken,
            });
            if (fresh.access_state === "ENTER_LIVE") onEnterLive(fresh);
            else {
              onEnterLive({
                ...access,
                access_state: "ENTER_LIVE",
                room_join_ticket: k.room_join_ticket,
                can_share_screen: k.can_share_screen,
              });
            }
          } else if (k.status === "REJECTED") {
            setAccess((prev) => (prev ? { ...prev, access_state: "REJECTED" } : prev));
          }
        } catch {
          // Bỏ qua lỗi poll tạm thời
        }
      } else if (access.access_state === "WAIT_HOST_START") {
        void recheckAccess();
      }
    }, 5000);

    return () => {
      ws.close();
      clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [access?.access_state, access?.knock_id, roomCode]);
};
