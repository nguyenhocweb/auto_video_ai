import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { respondRsvpService, RespondRsvpPayload } from "../service/meeting.rsvp.service";

export const useRsvpMeeting = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ meetingId, payload }: { meetingId: string; payload: RespondRsvpPayload }) =>
      respondRsvpService(meetingId, payload),
    onSuccess: (_, vars) => {
      const label =
        vars.payload.status === "ACCEPTED"
          ? "Bạn đã xác nhận tham gia cuộc họp."
          : vars.payload.status === "DECLINED"
            ? "Bạn đã từ chối cuộc họp."
            : "Bạn đã chọn trạng thái Cân nhắc.";
      toast.success(label);
      queryClient.invalidateQueries({ queryKey: ["shared", "meetings"] });
      queryClient.invalidateQueries({ queryKey: ["shared", "meeting-detail", vars.meetingId] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Không thể gửi phản hồi tham gia.";
      toast.error(msg);
    },
  });
};
