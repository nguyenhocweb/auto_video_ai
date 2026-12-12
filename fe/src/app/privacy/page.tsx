import React from "react";
import type { Metadata } from "next";
import { PrivacyPolicyView } from "@/src/features/shared/social-connect/component/PrivacyPolicyView";

export const metadata: Metadata = {
  title: "Privacy Policy — GN Social Studio",
  description:
    "Privacy Policy, API permission disclosures, and Data Deletion instructions for GN Social Studio (Meta Facebook Pages & TikTok Open API).",
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyView />;
}
