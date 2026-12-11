import React from "react";
import type { Metadata } from "next";
import { LandingView } from "@/src/features/shared/social-connect/component/LandingView";

export const metadata: Metadata = {
  title: "GN Social Studio — Kết nối & Quản lý Kênh Facebook & TikTok",
  description:
    "Trang chủ giới thiệu nền tảng kết nối tài khoản chính thức và quản lý Fanpage Facebook, Kênh TikTok qua OAuth 2.0.",
};

export default function HomePage() {
  return <LandingView />;
}
