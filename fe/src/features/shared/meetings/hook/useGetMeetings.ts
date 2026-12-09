import { useQuery } from "@tanstack/react-query";
import {
  getDirectoryUsersService,
  getMeetingDetailService,
  getMeetingsService,
  GetMeetingsParams,
} from "../service/meeting.get.service";
import { listWaitingKnocksService } from "../service/meeting.room.service";

export const useGetMeetings = (params: GetMeetingsParams) => {
  return useQuery({
    queryKey: ["shared", "meetings", params],
    queryFn: () => getMeetingsService(params),
    staleTime: 60 * 1000,
  });
};

export const useGetMeetingDetail = (meetingId: string | null, enabled = true) => {
  return useQuery({
    queryKey: ["shared", "meeting-detail", meetingId],
    queryFn: () => getMeetingDetailService(meetingId!),
    enabled: Boolean(meetingId) && enabled,
    staleTime: 60 * 1000,
  });
};

export const useGetDirectoryUsers = (search?: string) => {
  return useQuery({
    queryKey: ["shared", "meeting-directory", search || ""],
    queryFn: () => getDirectoryUsersService(search),
    staleTime: 60 * 1000,
  });
};

export const useGetWaitingKnocks = (meetingId: string | null, enabled = false) => {
  return useQuery({
    queryKey: ["shared", "meeting-knocks", meetingId],
    queryFn: () => listWaitingKnocksService(meetingId!),
    enabled: Boolean(meetingId) && enabled,
    staleTime: 60 * 1000,
  });
};
