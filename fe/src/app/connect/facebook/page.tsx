import React, { Suspense } from "react";
import type { Metadata } from "next";
import { PublicFbConnectView } from "@/src/features/shared/social-connect/component/PublicFbConnectView";

export const metadata: Metadata = {
  title: "Kết nối Facebook Fanpage — GN Social Studio",
  description:
    "Liên kết và quản lý danh sách Facebook Fanpage chính chủ qua Meta Graph API mà không cần đăng nhập tài khoản nội bộ.",
};

export default function PublicFacebookConnectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F5] text-xs text-stone-500">
          Đang tải trang kết nối Facebook Fanpage...
        </div>
      }
    >
      <PublicFbConnectView />
    </Suspense>
  );
}
