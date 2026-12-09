import axiosClient from "@/src/core/api/axios-instance";
import { ConflictCheckResponse, MeetingItem, MeetingMode, ScreenSharePolicy } from "../type/meeting.type";

export interface CreateMeetingPayload {
  title: string;
  description?: string;
  meeting_mode: MeetingMode;
  start_time: string;
  end_time: string;
  location?: string | null;
  passcode?: string | null;
  allow_screen_share: boolean;
  screen_share_policy: ScreenSharePolicy;
  is_locked: boolean;
  participant_ids: string[];
}

export interface ConflictCheckPayload {
  start_time: string;
  end_time: string;
  participant_ids: string[];
  location?: string | null;
  meeting_mode: MeetingMode;
  exclude_meeting_id?: string;
}

export const createMeetingService = async (payload: CreateMeetingPayload): Promise<MeetingItem> => {
  const { data } = await axiosClient.post<MeetingItem>("/api/v1/shared/meetings", payload);
  return data;
};

export const checkMeetingConflictsService = async (
  payload: ConflictCheckPayload
): Promise<ConflictCheckResponse> => {
  const { data } = await axiosClient.post<ConflictCheckResponse>(
    "/api/v1/shared/meetings/conflicts/check",
    payload
  );
  return data;
};
