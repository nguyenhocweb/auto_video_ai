import React from "react";
import type { Metadata } from "next";
import { QueryProvider } from "@/src/core/components/providers/QueryProvider";
import { AuthProvider } from "@/src/features/shared/auth/context/auth.context";
import { PublicLangProvider } from "@/src/features/shared/social-connect/context/public-lang.context";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "GN Social Studio — Kết nối & Quản lý Kênh Mạng Xã Hội",
  description:
    "Nền tảng kết nối tài khoản chính thức, đồng bộ dữ liệu và quản lý tập trung Facebook Fanpage & Kênh TikTok qua OAuth 2.0.",
  icons: {
    icon: "/gn-logo.png",
    apple: "/gn-logo.png",
  },
  other: {
    "tiktok-developers-site-verification": "XdyjI5xToVqWAh29lHyxrjKOX9fzgTj2",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="antialiased">
        <QueryProvider>
          <AuthProvider>
            <PublicLangProvider>
              {children}
              <Toaster richColors position="top-right" closeButton />
            </PublicLangProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

