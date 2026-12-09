"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FaCalendarPlus, FaTimes } from "react-icons/fa";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { useCheckMeetingConflicts, useCreateMeeting } from "../hook/useCreateMeeting";
import { useUpdateMeeting } from "../hook/useUpdateMeeting";
import { meetingCreateSchema, MeetingCreateFormValues } from "../schema/meeting.schema";
import { ConflictCheckResponse, MeetingItem } from "../type/meeting.type";
import {
  fromVnDatetimeLocalToIso,
  getDefaultMeetingWindow,
  toVnDatetimeLocalValue,
} from "./meeting.date-helpers";
import { MeetingBasicFields } from "./MeetingBasicFields";
import { MeetingSecurityFields } from "./MeetingSecurityFields";
import { ParticipantPicker } from "./ParticipantPicker";

interface CreateMeetingModalProps {
  isOpen: boolean;
  editingMeeting?: MeetingItem | null;
  onClose: () => void;
}

export const CreateMeetingModal: React.FC<CreateMeetingModalProps> = ({
  isOpen,
  editingMeeting,
  onClose,
}) => {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [conflicts, setConflicts] = useState<ConflictCheckResponse | null>(null);
  const { mutate: createMeeting, isPending: isCreating } = useCreateMeeting();
  const { mutate: updateMeeting, isPending: isUpdating } = useUpdateMeeting();
  const { mutate: checkConflicts } = useCheckMeetingConflicts();

  const isEditing = Boolean(editingMeeting);
  const defaults = getDefaultMeetingWindow();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<MeetingCreateFormValues>({
    resolver: zodResolver(meetingCreateSchema),
    defaultValues: {
      title: "",
      description: "",
      meeting_mode: "ONLINE",
      start_time: defaults.startLocal,
      end_time: defaults.endLocal,
      location: "",
      passcode: "",
      allow_screen_share: false,
      screen_share_policy: "REQUIRE_APPROVAL",
      is_locked: false,
      participant_ids: [],
    },
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (editingMeeting) {
      reset({
        title: editingMeeting.title,
        description: editingMeeting.description || "",
        meeting_mode: editingMeeting.meeting_mode,
        start_time: toVnDatetimeLocalValue(editingMeeting.start_time),
        end_time: toVnDatetimeLocalValue(editingMeeting.end_time),
        location: editingMeeting.location || "",
        passcode: "",
        allow_screen_share: editingMeeting.allow_screen_share,
        screen_share_policy: editingMeeting.screen_share_policy,
        is_locked: editingMeeting.is_locked,
        participant_ids: editingMeeting.participants
          .filter((p) => p.user_id !== editingMeeting.host_id)
          .map((p) => p.user_id),
      });
    } else {
      const win = getDefaultMeetingWindow();
      reset({
        title: "",
        description: "",
        meeting_mode: "ONLINE",
        start_time: win.startLocal,
        end_time: win.endLocal,
        location: "",
        passcode: "",
        allow_screen_share: false,
        screen_share_policy: "REQUIRE_APPROVAL",
        is_locked: false,
        participant_ids: [],
      });
    }
    setConflicts(null);
  }, [isOpen, editingMeeting, reset]);

  const startVal = watch("start_time");
  const endVal = watch("end_time");
  const modeVal = watch("meeting_mode");
  const locVal = watch("location");
  const participantIds = watch("participant_ids");

  useEffect(() => {
    if (!isOpen || !startVal || !endVal) return;
    const startMs = new Date(fromVnDatetimeLocalToIso(startVal)).getTime();
    const endMs = new Date(fromVnDatetimeLocalToIso(endVal)).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return;

    const timer = setTimeout(() => {
      checkConflicts(
        {
          start_time: fromVnDatetimeLocalToIso(startVal),
          end_time: fromVnDatetimeLocalToIso(endVal),
          participant_ids: participantIds,
          location: locVal || null,
          meeting_mode: modeVal,
          exclude_meeting_id: editingMeeting?.id,
        },
        { onSuccess: (res) => setConflicts(res) }
      );
    }, 350);

    return () => clearTimeout(timer);
  }, [isOpen, startVal, endVal, modeVal, locVal, participantIds, editingMeeting?.id, checkConflicts]);

  if (!mounted || !isOpen) return null;

  const onSubmit = (values: MeetingCreateFormValues) => {
    const startIso = fromVnDatetimeLocalToIso(values.start_time);
    const endIso = fromVnDatetimeLocalToIso(values.end_time);
    const payload = {
      title: values.title,
      description: values.description || "",
      meeting_mode: values.meeting_mode,
      start_time: startIso,
      end_time: endIso,
      location: values.location || null,
      passcode: values.passcode?.trim() || undefined,
      allow_screen_share: values.allow_screen_share,
      screen_share_policy: values.screen_share_policy,
      is_locked: values.is_locked,
      participant_ids: values.participant_ids,
    };

    if (editingMeeting) {
      updateMeeting({ meetingId: editingMeeting.id, payload }, { onSuccess: () => onClose() });
      return;
    }
    createMeeting(payload, { onSuccess: () => onClose() });
  };

  const isBusy = isCreating || isUpdating;

  return createPortal(
    <div className="fixed inset-0 w-screen h-screen z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 my-auto shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <FaCalendarPlus />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isEditing ? "Chỉnh sửa / Dời lịch cuộc họp" : "Tạo lịch cuộc họp mới"}
              </h2>
              <p className="text-xs text-slate-500">
                Múi giờ chuẩn Việt Nam (UTC+7 · Asia/Ho_Chi_Minh)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
          <MeetingBasicFields
            register={register}
            watch={watch}
            setValue={setValue}
            errors={errors}
            conflicts={conflicts}
          />

          <MeetingSecurityFields
            register={register}
            watch={watch}
            setValue={setValue}
            errors={errors}
            isEditing={isEditing}
          />

          <ParticipantPicker
            selectedIds={participantIds}
            currentUserId={user?.id}
            onChange={(ids) => setValue("participant_ids", ids, { shouldDirty: true })}
            conflictWarnings={conflicts?.warnings || []}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={isBusy || Boolean(conflicts?.has_room_conflict)}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isBusy ? "Đang lưu..." : isEditing ? "Cập nhật lịch họp" : "Tạo & Gửi lời mời"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
