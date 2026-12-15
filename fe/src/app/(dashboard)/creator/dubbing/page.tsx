"use client";

import React from "react";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { EditVideoHeaderBanner } from "@/src/features/creator/dubbing/component/EditVideoHeaderBanner";
import { EditVideoStudio } from "@/src/features/creator/dubbing/component/EditVideoStudio";
import { EditFinishedVideosTable } from "@/src/features/creator/dubbing/component/EditFinishedVideosTable";

export default function EditVideoVietsubDubbingPage() {
  return (
    <FadeIn className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      <EditVideoHeaderBanner />
      <EditVideoStudio />
      <EditFinishedVideosTable />
    </FadeIn>
  );
}
