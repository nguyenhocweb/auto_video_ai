import axiosClient from "@/src/core/api/axios-instance";
import { DirectoryUser, MeetingItem, MeetingListResponse } from "../type/meeting.type";

export interface GetMeetingsParams {
  filter_tab?: string;
  search?: string;
  status?: string;
  mode?: string;
  page?: number;
  page_size?: number;
}

export const getMeetingsService = async (params: GetMeetingsParams): Promise<MeetingListResponse> => {
  const { data } = await axiosClient.get<MeetingListResponse>("/api/v1/shared/meetings", { params });
  return data;
};

export const getMeetingDetailService = async (meetingId: string): Promise<MeetingItem> => {
  const { data } = await axiosClient.get<MeetingItem>(`/api/v1/shared/meetings/${meetingId}`);
  return data;
};

export const getDirectoryUsersService = async (search?: string): Promise<DirectoryUser[]> => {
  const { data } = await axiosClient.get<DirectoryUser[]>("/api/v1/shared/meetings/directory/users", {
    params: { search: search || undefined, limit: 50 },
  });
  return data;
};

export const downloadMeetingIcsService = async (meetingId: string, filenamePrefix = "meeting"): Promise<void> => {
  const res = await axiosClient.get(`/api/v1/shared/meetings/${meetingId}/ics`, {
    responseType: "blob",
  });
  const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.setAttribute("download", `${filenamePrefix}.ics`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};
