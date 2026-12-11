"use client";

import React from "react";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { PublicNavbar } from "./PublicNavbar";
import { LandingHero } from "./LandingHero";
import { LandingPlatformSection } from "./LandingPlatformSection";
import { PublicFooter } from "./PublicFooter";

export const LandingView: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-900">
      <PublicNavbar />
      <main className="flex-1">
        <FadeIn duration={300}>
          <LandingHero />
          <LandingPlatformSection />
        </FadeIn>
      </main>
      <PublicFooter />
    </div>
  );
};
