import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  decideKnockService,
  endMeetingRoomService,
  openMeetingRoomService,
  updateParticipantPermissionService,
  updateRoomSettingsService,
} from "../service/meeting.room.service";
import { ScreenSharePolicy } from "../type/meeting.type";

const extractErr = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || fallback;

export const useMeetingRoomActions = (meetingId?: string | null) => {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["shared", "meetings"] });
    if (meetingId) {
      queryClient.invalidateQueries({ queryKey: ["shared", "meeting-detail", meetingId] });
      queryClient.invalidateQueries({ queryKey: ["shared", "meeting-knocks", meetingId] });
    }
  };

  const openRoom = useMutation({
    mutationFn: (id: string) => openMeetingRoomService(id),
    onSuccess: () => {
      toast.success("Phòng họp trực tuyến đã được mở!");
      invalidate();
    },
    onError: (err) => toast.error(extractErr(err, "Không thể mở phòng họp.")),
  });

  const endRoom = useMutation({
    mutationFn: (id: string) => endMeetingRoomService(id),
    onSuccess: () => {
      toast.success("Đã kết thúc cuộc họp cho tất cả.");
      invalidate();
    },
    onError: (err) => toast.error(extractErr(err, "Không thể kết thúc phòng họp.")),
  });

  const updateSettings = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { allow_screen_share?: boolean; screen_share_policy?: ScreenSharePolicy; is_locked?: boolean };
    }) => updateRoomSettingsService(id, payload),
    onSuccess: () => {
      toast.success("Đã cập nhật cấu hình điều hành phòng.");
      invalidate();
    },
    onError: (err) => toast.error(extractErr(err, "Không thể cập nhật cài đặt phòng.")),
  });

  const decideKnock = useMutation({
    mutationFn: ({
      id,
      knockId,
      decision,
      allowScreenShare = false,
    }: {
      id: string;
      knockId: string;
      decision: "APPROVE" | "REJECT";
      allowScreenShare?: boolean;
    }) => decideKnockService(id, knockId, decision, allowScreenShare),
    onSuccess: (_, vars) => {
      toast.success(vars.decision === "APPROVE" ? "Đã duyệt cho vào phòng." : "Đã từ chối yêu cầu.");
      invalidate();
    },
    onError: (err) => toast.error(extractErr(err, "Xử lý yêu cầu thất bại.")),
  });

  const toggleUserScreenPermission = useMutation({
    mutationFn: ({
      id,
      targetUserId,
      canShareScreen,
    }: {
      id: string;
      targetUserId: string;
      canShareScreen: boolean;
    }) => updateParticipantPermissionService(id, targetUserId, canShareScreen),
    onSuccess: (_, vars) => {
      toast.success(
        vars.canShareScreen ? "Đã cấp quyền chia sẻ màn hình." : "Đã tắt quyền chia sẻ màn hình."
      );
      invalidate();
    },
    onError: (err) => toast.error(extractErr(err, "Không thể cập nhật quyền thành viên.")),
  });

  return { openRoom, endRoom, updateSettings, decideKnock, toggleUserScreenPermission };
};
