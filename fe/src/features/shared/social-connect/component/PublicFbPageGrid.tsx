"use client";

import React from "react";
import {
  FaCheckCircle,
  FaExclamationTriangle,
  FaFacebook,
  FaKey,
  FaPlus,
  FaSyncAlt,
  FaThumbsUp,
  FaUsers,
} from "react-icons/fa";
import { FacebookPage } from "@/src/features/creator/facebook/type/facebook.type";

interface PublicFbPageGridProps {
  pages: FacebookPage[];
  selectedPage: FacebookPage | null;
  onSelectPage: (page: FacebookPage) => void;
  isLoading: boolean;
  isFetching?: boolean;
  onRefresh: () => void;
  onOpenConnectModal: () => void;
  isTokenExpired?: boolean;
}

export const PublicFbPageGrid: React.FC<PublicFbPageGridProps> = ({
  pages,
  selectedPage,
  onSelectPage,
  isLoading,
  isFetching = false,
  onRefresh,
  onOpenConnectModal,
  isTokenExpired = false,
}) => {
  const loadingActive = isLoading || isFetching;

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1877F2] flex items-center justify-center text-lg shrink-0 mt-0.5">
            <FaFacebook />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-stone-900">
                Danh sách Fanpage quản lý ({pages.length})
              </h2>
              {loadingActive && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#1877F2] border border-blue-100">
                  <FaSyncAlt className="animate-spin text-[10px]" />
                  Đang đồng bộ...
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Chọn một Fanpage bên dưới để xem chỉ số tương tác và danh sách bài viết công khai
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenConnectModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-lg transition-colors cursor-pointer"
          >
            <FaKey className="text-amber-700 text-xs" />
            <span>Cập nhật Token</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loadingActive}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:text-[#1877F2] bg-stone-50 hover:bg-blue-50 border border-stone-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <FaSyncAlt className={`text-xs ${loadingActive ? "animate-spin text-[#1877F2]" : ""}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {isTokenExpired && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-amber-950">
            <FaExclamationTriangle className="text-amber-600 text-base shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Access Token hiện tại đã hết hạn hoặc bị thu hồi</p>
              <p className="text-amber-800 text-[11px]">
                Vui lòng cập nhật mã truy cập mới để tiếp tục đồng bộ danh sách Fanpage từ Meta.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenConnectModal}
            className="px-3 py-1.5 bg-amber-700 text-white rounded-lg text-xs font-bold hover:bg-amber-800 shrink-0 cursor-pointer"
          >
            Cập nhật Token ngay
          </button>
        </div>
      )}

      {isLoading && pages.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="p-4 rounded-xl border border-stone-100 bg-stone-50 animate-pulse space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-stone-200" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 bg-stone-200 rounded w-3/4" />
                  <div className="h-3 bg-stone-200 rounded w-1/2" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : pages.length === 0 ? (
        <div className="py-10 px-4 text-center border-2 border-dashed border-stone-200 rounded-xl bg-stone-50/50 space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#1877F2] flex items-center justify-center mx-auto text-lg">
            <FaFacebook />
          </div>
          <div>
            <p className="text-sm font-bold text-stone-800">Chưa có Fanpage nào được kết nối</p>
            <p className="text-xs text-stone-500 mt-1 max-w-md mx-auto">
              Nhấn nút bên dưới để nhập Meta Access Token và tải danh sách Fanpage do bạn quản trị.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenConnectModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] transition-colors cursor-pointer"
          >
            <FaPlus className="text-[11px]" />
            <span>Thêm Fanpage mới</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {pages.map((p) => {
            const isSelected = selectedPage?.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => onSelectPage(p)}
                className={`group relative p-4 rounded-xl border cursor-pointer transition-all duration-200 ${
                  isSelected
                    ? "border-[#1877F2] bg-blue-50/40 shadow-sm ring-2 ring-blue-500/20"
                    : "border-stone-200 bg-white hover:border-blue-300 hover:bg-stone-50/60"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                    {p.picture_url ? (
                      <img src={p.picture_url} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#1877F2] bg-blue-50 font-bold">
                        {p.name.charAt(0)}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h3 className="text-sm font-bold text-stone-900 truncate group-hover:text-[#1877F2] transition-colors">
                        {p.name}
                      </h3>
                      {isSelected && <FaCheckCircle className="text-[#1877F2] text-sm shrink-0" />}
                    </div>

                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <p className="text-[11px] text-stone-500 truncate max-w-[140px]">
                        {p.category || "Trang"} &bull; ID: {p.id}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 border ${
                          isTokenExpired
                            ? "text-rose-700 bg-rose-50 border-rose-200"
                            : "text-emerald-700 bg-emerald-50 border-emerald-200"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isTokenExpired ? "bg-rose-500" : "bg-emerald-500"
                          }`}
                        />
                        {isTokenExpired ? "Hết hạn" : "Đang kết nối"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 mt-2.5 text-xs text-stone-600 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium bg-stone-100 px-2 py-0.5 rounded-md text-[11px]">
                        <FaUsers className="text-stone-400 text-[10px]" />
                        {p.followers_count.toLocaleString("vi-VN")}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium bg-stone-100 px-2 py-0.5 rounded-md text-[11px]">
                        <FaThumbsUp className="text-[#1877F2] text-[10px]" />
                        {p.fan_count.toLocaleString("vi-VN")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
