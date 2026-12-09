"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FaArrowLeft,
  FaBan,
  FaClock,
  FaHourglassHalf,
  FaLock,
  FaPlay,
  FaSpinner,
  FaVideo,
} from "react-icons/fa";
import { toast } from "sonner";
import { formatVietnamTime } from "@/src/core/lib/date-utils";
import { useAuth } from "@/src/features/shared/auth/hook/useAuth";
import { useLobbyGateWatcher } from "../hook/useLobbyGateWatcher";
import { useMeetingRoomActions } from "../hook/useMeetingRoomActions";
import { evaluateRoomAccessService } from "../service/meeting.room.service";
import { MeetingAccessResponse } from "../type/meeting.type";
import { MeetPasscodeForm } from "./MeetPasscodeForm";

interface MeetLobbyGateProps {
  roomCode: string;
  inviteToken: string | null;
  shareToken: string | null;
  onEnterLive: (access: MeetingAccessResponse) => void;
}

export const MeetLobbyGate: React.FC<MeetLobbyGateProps> = ({
  roomCode,
  inviteToken,
  shareToken,
  onEnterLive,
}) => {
  const { user, token, isLoading: authLoading } = useAuth();
  const { openRoom } = useMeetingRoomActions();
  const [access, setAccess] = useState<MeetingAccessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [passcode, setPasscode] = useState("");
  const [guestName, setGuestName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const checkAccess = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await evaluateRoomAccessService(roomCode, {
        invite_token: inviteToken,
        share_token: shareToken,
      });
      if (resp.access_state === "ENTER_LIVE" && resp.room_join_ticket) {
        onEnterLive(resp);
        return;
      }
      setAccess(resp);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Không thể kiểm tra phòng họp.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [roomCode, inviteToken, shareToken, onEnterLive]);

  useEffect(() => {
    if (!authLoading && roomCode) {
      void checkAccess();
    }
  }, [authLoading, roomCode, checkAccess]);

  useLobbyGateWatcher({
    roomCode,
    inviteToken,
    shareToken,
    token,
    access,
    setAccess,
    recheckAccess: checkAccess,
    onEnterLive,
  });

  const submitPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      toast.error("Vui lòng nhập mật khẩu phòng.");
      return;
    }
    if (!user && !guestName.trim()) {
      toast.error("Vui lòng nhập tên hiển thị của bạn.");
      return;
    }
    setSubmitting(true);
    try {
      const resp = await evaluateRoomAccessService(roomCode, {
        invite_token: inviteToken,
        share_token: shareToken,
        passcode: passcode.trim(),
        guest_name: guestName.trim() || undefined,
      });
      if (resp.access_state === "ENTER_LIVE" && resp.room_join_ticket) {
        onEnterLive(resp);
      } else {
        setAccess(resp);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Xác minh mật khẩu thất bại.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <FaSpinner className="animate-spin text-3xl text-blue-400 mx-auto" />
          <p className="text-sm font-medium text-zinc-300">
            Đang kiểm tra quyền truy cập phòng họp...
          </p>
        </div>
      </div>
    );
  }

  if (errorMsg || !access) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center space-y-4">
          <FaBan className="text-3xl text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold">{errorMsg || "Không tìm thấy phòng họp"}</h1>
          <Link
            href="/meetings"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
          >
            <FaArrowLeft /> Quay về Lịch Họp
          </Link>
        </div>
      </div>
    );
  }

  const m = access.meeting;

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-[11px] font-bold">
              <FaVideo /> Phòng họp {roomCode}
            </span>
            <h1 className="text-xl font-bold text-white mt-2">{m.title}</h1>
            <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
              <FaClock /> {formatVietnamTime(m.start_time)} · Chủ trì: {m.host_name}
            </p>
          </div>
          <Link href="/meetings" className="text-xs text-zinc-400 hover:text-white">
            Thoát
          </Link>
        </div>

        {access.access_state === "PASSCODE_REQUIRED" && (
          <MeetPasscodeForm
            message={access.message}
            hasLoggedUser={Boolean(user)}
            guestName={guestName}
            passcode={passcode}
            submitting={submitting}
            onGuestNameChange={setGuestName}
            onPasscodeChange={setPasscode}
            onSubmit={submitPasscode}
          />
        )}

        {access.access_state === "WAITING_APPROVAL" && (
          <div className="text-center py-6 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto text-2xl">
              <FaHourglassHalf className="animate-pulse" />
            </div>
            <h2 className="text-base font-bold text-white">Đang chờ chủ phòng duyệt...</h2>
            <p className="text-xs text-zinc-400">{access.message}</p>
          </div>
        )}

        {access.access_state === "WAIT_HOST_START" && (
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center mx-auto text-2xl">
              <FaVideo />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {access.is_host ? "Phòng họp sẵn sàng mở" : "Bạn đã được phép vào thẳng!"}
              </h2>
              <p className="text-xs text-zinc-400 mt-1">{access.message}</p>
            </div>
            {access.is_host && (
              <button
                type="button"
                disabled={openRoom.isPending}
                onClick={async () => {
                  await openRoom.mutateAsync(m.id);
                  await checkAccess();
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
              >
                <FaPlay /> {openRoom.isPending ? "Đang mở phòng..." : "Bắt đầu & Mở phòng họp"}
              </button>
            )}
          </div>
        )}

        {["REJECTED", "LOCKED", "OFFLINE_ONLY", "CANCELLED", "ENDED"].includes(
          access.access_state
        ) && (
          <div className="text-center py-6 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto text-2xl">
              {access.access_state === "LOCKED" ? <FaLock /> : <FaBan />}
            </div>
            <h2 className="text-base font-bold text-white">{access.message}</h2>
            <Link
              href="/meetings"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold"
            >
              <FaArrowLeft /> Quay về Lịch Họp
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
