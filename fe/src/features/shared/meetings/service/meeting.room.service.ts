import axiosClient from "@/src/core/api/axios-instance";
import {
  KnockItem,
  MeetingAccessResponse,
  RoomSummary,
  ScreenSharePolicy,
} from "../type/meeting.type";

export interface RoomAccessPayload {
  invite_token?: string | null;
  share_token?: string | null;
  passcode?: string | null;
  guest_name?: string | null;
}

export const evaluateRoomAccessService = async (
  roomCode: string,
  payload: RoomAccessPayload
): Promise<MeetingAccessResponse> => {
  const { data } = await axiosClient.post<MeetingAccessResponse>(
    `/api/v1/shared/meetings/rooms/${roomCode}/access`,
    payload
  );
  return data;
};

export const getKnockStatusService = async (
  roomCode: string,
  knockId: string,
  knockToken: string
): Promise<KnockItem> => {
  const { data } = await axiosClient.get<KnockItem>(
    `/api/v1/shared/meetings/rooms/${roomCode}/knock-status/${knockId}`,
    { params: { knock_token: knockToken } }
  );
  return data;
};

export const openMeetingRoomService = async (meetingId: string): Promise<RoomSummary> => {
  const { data } = await axiosClient.post<RoomSummary>(`/api/v1/shared/meetings/${meetingId}/room/open`);
  return data;
};

export const endMeetingRoomService = async (meetingId: string): Promise<RoomSummary> => {
  const { data } = await axiosClient.post<RoomSummary>(`/api/v1/shared/meetings/${meetingId}/room/end`);
  return data;
};

export const updateRoomSettingsService = async (
  meetingId: string,
  payload: { allow_screen_share?: boolean; screen_share_policy?: ScreenSharePolicy; is_locked?: boolean }
): Promise<RoomSummary> => {
  const { data } = await axiosClient.patch<RoomSummary>(`/api/v1/shared/meetings/${meetingId}/room/settings`, payload);
  return data;
};

export const listWaitingKnocksService = async (meetingId: string): Promise<KnockItem[]> => {
  const { data } = await axiosClient.get<KnockItem[]>(`/api/v1/shared/meetings/${meetingId}/room/knocks`);
  return data;
};

export const decideKnockService = async (
  meetingId: string,
  knockId: string,
  decision: "APPROVE" | "REJECT",
  allowScreenShare = false
): Promise<KnockItem> => {
  const { data } = await axiosClient.post<KnockItem>(
    `/api/v1/shared/meetings/${meetingId}/room/knocks/${knockId}/decision`,
    { decision, allow_screen_share: allowScreenShare }
  );
  return data;
};

export const updateParticipantPermissionService = async (
  meetingId: string,
  targetUserId: string,
  canShareScreen: boolean
): Promise<{ user_id: string; can_share_screen: boolean }> => {
  const { data } = await axiosClient.patch<{ user_id: string; can_share_screen: boolean }>(
    `/api/v1/shared/meetings/${meetingId}/participants/${targetUserId}/permissions`,
    { can_share_screen: canShareScreen }
  );
  return data;
};

const getWsBaseUrl = (): string => {
  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8001";
  return apiBase.replace(/^http/i, "ws").replace(/\/+$/, "");
};

export const buildMeetingRoomWsUrl = (roomCode: string, ticket: string): string =>
  `${getWsBaseUrl()}/api/v1/ws/meetings/room/${encodeURIComponent(roomCode)}?ticket=${encodeURIComponent(ticket)}`;

export const buildMeetingLobbyWsUrl = (
  roomCode: string,
  opts: { knockToken?: string | null; accessToken?: string | null }
): string => {
  const params = new URLSearchParams({ room_code: roomCode });
  if (opts.knockToken) params.set("knock_token", opts.knockToken);
  if (opts.accessToken) params.set("access_token", opts.accessToken);
  return `${getWsBaseUrl()}/api/v1/ws/meetings/lobby?${params.toString()}`;
};
