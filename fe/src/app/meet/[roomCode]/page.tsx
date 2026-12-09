"use client";

import React, { Suspense, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { FaSpinner } from "react-icons/fa";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { MeetLiveRoom } from "@/src/features/shared/meetings/component/MeetLiveRoom";
import { MeetLobbyGate } from "@/src/features/shared/meetings/component/MeetLobbyGate";
import { MeetingAccessResponse } from "@/src/features/shared/meetings/type/meeting.type";

const MeetRoomContent: React.FC = () => {
  const params = useParams<{ roomCode: string }>();
  const searchParams = useSearchParams();
  const roomCode = String(params?.roomCode || "");
  const inviteToken = searchParams.get("invite");
  const shareToken = searchParams.get("share");

  const [liveAccess, setLiveAccess] = useState<MeetingAccessResponse | null>(null);

  if (liveAccess && liveAccess.room_join_ticket) {
    return (
      <FadeIn>
        <MeetLiveRoom roomCode={roomCode} initialAccess={liveAccess} />
      </FadeIn>
    );
  }

  return (
    <FadeIn>
      <MeetLobbyGate
        roomCode={roomCode}
        inviteToken={inviteToken}
        shareToken={shareToken}
        onEnterLive={(resp) => setLiveAccess(resp)}
      />
    </FadeIn>
  );
};

export default function MeetRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
          <FaSpinner className="animate-spin text-2xl text-blue-400" />
        </div>
      }
    >
      <MeetRoomContent />
    </Suspense>
  );
}
