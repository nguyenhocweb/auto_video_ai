import axiosClient from "@/src/core/api/axios-instance";
import { MeetingItem } from "../type/meeting.type";

export interface RespondRsvpPayload {
  status: "ACCEPTED" | "DECLINED" | "TENTATIVE";
  note?: string;
}

export const respondRsvpService = async (
  meetingId: string,
  payload: RespondRsvpPayload
): Promise<MeetingItem> => {
  const { data } = await axiosClient.post<MeetingItem>(`/api/v1/shared/meetings/${meetingId}/rsvp`, payload);
  return data;
};
