import { z } from "zod";
import { validator } from "@/src/core/lib/validations";

export const meetingCreateSchema = z
  .object({
    title: validator.string("Vui lòng nhập tiêu đề cuộc họp", 200),
    description: validator.optionalString(3000),
    meeting_mode: z.enum(["ONLINE", "OFFLINE", "HYBRID"]),
    start_time: validator.string("Vui lòng chọn thời gian bắt đầu"),
    end_time: validator.string("Vui lòng chọn thời gian kết thúc"),
    location: validator.optionalString(250),
    passcode: validator.optionalString(20),
    allow_screen_share: z.boolean(),
    screen_share_policy: z.enum(["HOST_ONLY", "REQUIRE_APPROVAL", "ALL"]),
    is_locked: z.boolean(),
    participant_ids: z.array(validator.string()),
  })
  .superRefine((data, ctx) => {
    const startMs = new Date(data.start_time).getTime();
    const endMs = new Date(data.end_time).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Thời gian kết thúc phải sau thời gian bắt đầu",
        path: ["end_time"],
      });
    } else {
      const diffMins = (endMs - startMs) / 60000;
      if (diffMins < 5 || diffMins > 720) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Thời lượng cuộc họp hợp lệ từ 5 phút đến 12 giờ",
          path: ["end_time"],
        });
      }
    }

    if ((data.meeting_mode === "OFFLINE" || data.meeting_mode === "HYBRID") && !data.location?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cuộc họp Offline hoặc Hybrid bắt buộc phải nhập phòng / địa điểm",
        path: ["location"],
      });
    }

    if (data.passcode && data.passcode.trim().length > 0 && data.passcode.trim().length < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mật khẩu phòng tối thiểu 4 ký tự",
        path: ["passcode"],
      });
    }
  });

export type MeetingCreateFormValues = z.infer<typeof meetingCreateSchema>;

export const roomPasscodeSchema = z.object({
  passcode: validator.string("Vui lòng nhập mật khẩu phòng họp", 30),
  guest_name: validator.optionalString(80),
});

export type RoomPasscodeFormValues = z.infer<typeof roomPasscodeSchema>;
