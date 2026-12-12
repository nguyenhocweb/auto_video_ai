import React from "react";
import type { Metadata } from "next";
import { TermsOfServiceView } from "@/src/features/shared/social-connect/component/TermsOfServiceView";

export const metadata: Metadata = {
  title: "Terms of Service — GN Social Studio",
  description:
    "Terms of Service governing official Meta Facebook Pages and TikTok channel connection and management on GN Social Studio.",
};

export default function TermsOfServicePage() {
  return <TermsOfServiceView />;
}
