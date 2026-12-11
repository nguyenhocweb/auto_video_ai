import React, { Suspense } from "react";
import type { Metadata } from "next";
import { PublicTikTokConnectView } from "@/src/features/shared/social-connect/component/PublicTikTokConnectView";

export const metadata: Metadata = {
  title: "Kết nối Kênh TikTok — GN Social Studio",
  description:
    "Ủy quyền và quản lý Kênh TikTok chính chủ thông qua TikTok Login Kit OAuth v2 mà không cần đăng nhập tài khoản nội bộ.",
};

export default function PublicTikTokConnectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F5] text-xs text-stone-500">
          Đang tải trang kết nối Kênh TikTok...
        </div>
      }
    >
      <PublicTikTokConnectView />
    </Suspense>
  );
}
