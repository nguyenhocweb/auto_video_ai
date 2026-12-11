"use client";

import React, { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  FaCheckCircle,
  FaFacebook,
  FaKey,
  FaShieldAlt,
  FaSyncAlt,
  FaTrash,
} from "react-icons/fa";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { ConfirmModal } from "@/src/core/components/layout/public-ConfirmModal";
import { FacebookPage } from "@/src/features/creator/facebook/type/facebook.type";
import { usePublicFbStatus } from "../hook/usePublicFbStatus";
import { usePublicFbPages } from "../hook/usePublicFbPages";
import {
  usePublicFbPagePosts,
  usePublicFbPageVideos,
} from "../hook/usePublicFbPageMedia";
import { useDisconnectPublicFb } from "../hook/useDisconnectPublicFb";
import { publicSocialService } from "../service/public-social.service";
import { PublicNavbar } from "./PublicNavbar";
import { PublicFooter } from "./PublicFooter";
import { PublicFbPageGrid } from "./PublicFbPageGrid";
import { PublicFbSelectedOverview } from "./PublicFbSelectedOverview";
import { PublicFbMediaTabs } from "./PublicFbMediaTabs";
import { PublicFbTokenModal } from "./PublicFbTokenModal";

export const PublicFbConnectView: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedPage, setSelectedPage] = useState<FacebookPage | null>(null);
  const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isForceSyncing, setIsForceSyncing] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const { data: tokenStatus, refetch: refetchStatus } = usePublicFbStatus();
  const { data: pages = [], isLoading: isLoadingPages, isFetching: isFetchingPages, refetch: refetchPages } =
    usePublicFbPages();
  const disconnectMutation = useDisconnectPublicFb();

  useEffect(() => {
    if (pages.length > 0) {
      if (!selectedPage || !pages.some((p) => p.id === selectedPage.id)) {
        setSelectedPage(pages[0]);
      }
    } else {
      setSelectedPage(null);
    }
  }, [pages, selectedPage]);

  const { data: videos = [], isLoading: isLoadingVideos } = usePublicFbPageVideos(selectedPage?.id);
  const { data: posts = [], isLoading: isLoadingPosts } = usePublicFbPagePosts(selectedPage?.id);

  const handleRefreshAll = async () => {
    setIsForceSyncing(true);
    try {
      const freshPages = await publicSocialService.getFbPages(true);
      queryClient.setQueryData(["public-fb-pages"], freshPages);
      await Promise.allSettled([
        refetchStatus(),
        queryClient.invalidateQueries({ queryKey: ["public-fb-page-videos"] }),
        queryClient.invalidateQueries({ queryKey: ["public-fb-page-posts"] }),
      ]);
      await refetchPages();
    } finally {
      setIsForceSyncing(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    try {
      const res = await disconnectMutation.mutateAsync();
      setIsConfirmOpen(false);
      setSelectedPage(null);
      setNotice({ type: "success", text: res.message });
    } catch {
      setNotice({
        type: "error",
        text: "Không thể ngắt kết nối phiên Facebook lúc này, vui lòng thử lại.",
      });
    }
  };

  const isSyncing = isForceSyncing || isFetchingPages;
  const hasConnectedSession = Boolean(tokenStatus?.has_token || pages.length > 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-900">
      <PublicNavbar showBackToHome />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <FadeIn duration={300}>
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#1877F2] text-white flex items-center justify-center text-xl shrink-0">
                  <FaFacebook />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                      Kết nối &amp; Quản lý Facebook Fanpage
                    </h1>
                    {tokenStatus?.is_valid ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        {tokenStatus.token_type_label || "Token Đang Hoạt Động"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsTokenModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 cursor-pointer"
                      >
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                        {tokenStatus?.has_token ? "Token cần cập nhật" : "Chưa kết nối Token (Bấm để thêm Fanpage)"}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    Liên kết Fanpage Facebook thông qua Meta Graph API v20.0, đồng bộ thông số trang và thu hồi quyền bất cứ lúc nào.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsTokenModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#1877F2] hover:bg-[#1465D1] rounded-xl transition-colors cursor-pointer"
                >
                  <FaKey className="text-xs" />
                  <span>Cập nhật Token</span>
                </button>

                <button
                  type="button"
                  onClick={handleRefreshAll}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FaSyncAlt className={`text-xs ${isSyncing ? "animate-spin text-[#1877F2]" : ""}`} />
                  <span>{isSyncing ? "Đang đồng bộ..." : "Đồng bộ"}</span>
                </button>

                {hasConnectedSession && (
                  <button
                    type="button"
                    onClick={() => setIsConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer"
                  >
                    <FaTrash className="text-[11px]" />
                    <span>Ngắt kết nối</span>
                  </button>
                )}
              </div>
            </div>

            {notice && (
              <div
                className={`p-4 rounded-xl text-xs border flex items-center justify-between gap-3 ${
                  notice.type === "success"
                    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                    : "bg-rose-50 text-rose-900 border-rose-200"
                }`}
              >
                <div className="flex items-center gap-2">
                  <FaCheckCircle className="shrink-0" />
                  <span>{notice.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="font-bold opacity-70 hover:opacity-100 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            )}

            <PublicFbPageGrid
              pages={pages}
              selectedPage={selectedPage}
              onSelectPage={setSelectedPage}
              isLoading={isLoadingPages}
              isFetching={isSyncing}
              onRefresh={handleRefreshAll}
              onOpenConnectModal={() => setIsTokenModalOpen(true)}
              isTokenExpired={Boolean(tokenStatus?.has_token && tokenStatus?.is_valid === false)}
            />

            {selectedPage && (
              <>
                <PublicFbSelectedOverview
                  page={selectedPage}
                  videoCount={videos.length}
                  postCount={posts.length}
                  isTokenValid={tokenStatus?.is_valid !== false}
                />
                <PublicFbMediaTabs
                  videos={videos}
                  posts={posts}
                  isLoadingVideos={isLoadingVideos}
                  isLoadingPosts={isLoadingPosts}
                />
              </>
            )}

            <section className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <FaShieldAlt className="text-[#8C6324]" />
                <h2>Minh bạch phạm vi quyền Meta Graph API</h2>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Trang kết nối này cho phép quản trị viên Fanpage kiểm tra luồng liên kết tài khoản trực tiếp không cần đăng nhập hệ thống nội bộ. Các quyền{" "}
                <code className="bg-stone-100 px-1 rounded">pages_show_list</code>,{" "}
                <code className="bg-stone-100 px-1 rounded">pages_read_engagement</code>,{" "}
                <code className="bg-stone-100 px-1 rounded">pages_read_user_content</code> và{" "}
                <code className="bg-stone-100 px-1 rounded">pages_manage_posts</code> chỉ được sử dụng cho các Trang được bạn ủy quyền rõ ràng. Bạn có thể bấm nút &ldquo;Ngắt kết nối&rdquo; để xóa hoàn toàn mã truy cập khỏi phiên hiện tại.
              </p>
            </section>
          </div>
        </FadeIn>
      </main>

      <PublicFooter />

      <PublicFbTokenModal
        isOpen={isTokenModalOpen}
        onClose={() => setIsTokenModalOpen(false)}
        onSuccessReload={handleRefreshAll}
      />

      <ConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmDisconnect}
        isLoading={disconnectMutation.isPending}
        isDangerous
        title="Ngắt kết nối phiên Facebook?"
        message="Hệ thống sẽ xóa Access Token và danh sách Fanpage đã đồng bộ trong phiên trình duyệt này."
        confirmText="Ngắt kết nối ngay"
      />
    </div>
  );
};
