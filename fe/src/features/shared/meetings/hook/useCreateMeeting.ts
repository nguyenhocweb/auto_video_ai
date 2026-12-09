import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  checkMeetingConflictsService,
  ConflictCheckPayload,
  CreateMeetingPayload,
  createMeetingService,
} from "../service/meeting.create.service";

export const useCreateMeeting = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateMeetingPayload) => createMeetingService(payload),
    onSuccess: () => {
      toast.success("Tạo cuộc họp thành công và đã gửi lời mời!");
      queryClient.invalidateQueries({ queryKey: ["shared", "meetings"] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Không thể tạo cuộc họp. Vui lòng kiểm tra lại thông tin.";
      toast.error(msg);
    },
  });
};

export const useCheckMeetingConflicts = () => {
  return useMutation({
    mutationFn: (payload: ConflictCheckPayload) => checkMeetingConflictsService(payload),
  });
};
