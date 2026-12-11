"use client";

import React from "react";
import Link from "next/link";

export const PublicFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-stone-200/90 bg-white mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <img
            src="/gn-logo.png"
            alt="GN Social Studio"
            className="w-9 h-9 rounded-xl object-cover border border-stone-200"
          />
          <div>
            <p className="text-sm font-bold text-stone-900">GN Social Studio</p>
            <p className="text-xs text-stone-500">
              Công cụ kết nối Fanpage Facebook và Kênh TikTok qua API chính thức.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-stone-600">
          <Link href="/connect/facebook" className="hover:text-stone-900 transition-colors">
            Kết nối Facebook
          </Link>
          <Link href="/connect/tiktok" className="hover:text-stone-900 transition-colors">
            Kết nối TikTok
          </Link>
          <Link href="/privacy" className="hover:text-stone-900 transition-colors">
            Privacy Policy
          </Link>
          <Link href="/privacy#data-deletion" className="hover:text-stone-900 transition-colors">
            Xóa dữ liệu người dùng
          </Link>
          <Link href="/terms" className="hover:text-stone-900 transition-colors">
            Terms of Service
          </Link>
        </div>
      </div>

      <div className="border-t border-stone-100 bg-[#FAF9F5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-stone-500">
          <span>&copy; {currentYear} GN Social Studio. Vận hành tại nguyen-video.vercel.app</span>
          <span>Hỗ trợ kỹ thuật: support@nguyen-video.vercel.app</span>
        </div>
      </div>
    </footer>
  );
};
