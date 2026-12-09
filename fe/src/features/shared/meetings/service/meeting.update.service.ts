import axiosClient from "@/src/core/api/axios-instance";
import { MeetingItem, MeetingMode, ScreenSharePolicy } from "../type/meeting.type";

export interface UpdateMeetingPayload {
  title?: string;
  description?: string;
  meeting_mode?: MeetingMode;
  start_time?: string;
  end_time?: string;
  location?: string | null;
  passcode?: string | null;
  allow_screen_share?: boolean;
  screen_share_policy?: ScreenSharePolicy;
  is_locked?: boolean;
  participant_ids?: string[];
  reschedule_reason?: string;
}

export const updateMeetingService = async (
  meetingId: string,
  payload: UpdateMeetingPayload
): Promise<MeetingItem> => {
  const { data } = await axiosClient.patch<MeetingItem>(`/api/v1/shared/meetings/${meetingId}`, payload);
  return data;
};

export const cancelMeetingService = async (
  meetingId: string,
  reason?: string
): Promise<MeetingItem> => {
  const { data } = await axiosClient.post<MeetingItem>(`/api/v1/shared/meetings/${meetingId}/cancel`, {
    reason: reason || null,
  });
  return data;
};
