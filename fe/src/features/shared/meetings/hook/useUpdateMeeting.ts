import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  cancelMeetingService,
  UpdateMeetingPayload,
  updateMeetingService,
} from "../service/meeting.update.service";

export const useUpdateMeeting = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ meetingId, payload }: { meetingId: string; payload: UpdateMeetingPayload }) =>
      updateMeetingService(meetingId, payload),
    onSuccess: (_, vars) => {
      toast.success("Đã cập nhật lịch họp.");
      queryClient.invalidateQueries({ queryKey: ["shared", "meetings"] });
      queryClient.invalidateQueries({ queryKey: ["shared", "meeting-detail", vars.meetingId] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Cập nhật cuộc họp thất bại.";
      toast.error(msg);
    },
  });
};

export const useCancelMeeting = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ meetingId, reason }: { meetingId: string; reason?: string }) =>
      cancelMeetingService(meetingId, reason),
    onSuccess: (_, vars) => {
      toast.success("Đã hủy cuộc họp và thông báo cho người tham gia.");
      queryClient.invalidateQueries({ queryKey: ["shared", "meetings"] });
      queryClient.invalidateQueries({ queryKey: ["shared", "meeting-detail", vars.meetingId] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Không thể hủy cuộc họp.";
      toast.error(msg);
    },
  });
};
