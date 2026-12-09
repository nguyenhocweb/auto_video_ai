"use client";

import React from "react";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { MeetingsDashboard } from "@/src/features/shared/meetings/component/MeetingsDashboard";

export default function MeetingsPage() {
  return (
    <FadeIn className="max-w-6xl mx-auto px-4 py-8">
      <MeetingsDashboard />
    </FadeIn>
  );
}
