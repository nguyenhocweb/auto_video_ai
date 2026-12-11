"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { SiTiktok } from "react-icons/si";
import {
  FaCheckCircle,
  FaExclamationCircle,
  FaPlus,
  FaShieldAlt,
  FaSyncAlt,
} from "react-icons/fa";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { ConfirmModal } from "@/src/core/components/layout/public-ConfirmModal";
import { TikTokChannelItem } from "@/src/features/creator/tiktok/type/tiktok.type";
import { usePublicTikTokChannels } from "../hook/usePublicTikTokChannels";
import { usePublicTikTokVideos } from "../hook/usePublicTikTokVideos";
import { useConnectPublicTikTok } from "../hook/useConnectPublicTikTok";
import { useDisconnectPublicTikTok } from "../hook/useDisconnectPublicTikTok";
import { PublicNavbar } from "./PublicNavbar";
import { PublicFooter } from "./PublicFooter";
import { PublicTikTokChannelGrid } from "./PublicTikTokChannelGrid";
import { PublicTikTokSelectedBanner } from "./PublicTikTokSelectedBanner";
import { PublicTikTokVideosSection } from "./PublicTikTokVideosSection";

export const PublicTikTokConnectView: React.FC = () => {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  const [selectedChannel, setSelectedChannel] = useState<TikTokChannelItem | null>(null);
  const [channelToDisconnect, setChannelToDisconnect] = useState<TikTokChannelItem | null>(null);
  const [isForceSyncing, setIsForceSyncing] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const {
    data: channelData,
    isLoading: isLoadingChannels,
    isFetching: isFetchingChannels,
    refetch: refetchChannels,
  } = usePublicTikTokChannels();
  const { connect, isConnecting, connectError } = useConnectPublicTikTok();
  const disconnectMutation = useDisconnectPublicTikTok();

  const channels = channelData?.channels || [];

  useEffect(() => {
    if (channels.length > 0) {
      if (!selectedChannel || !channels.some((c) => c.channel_id === selectedChannel.channel_id)) {
        setSelectedChannel(channels[0]);
      }
    } else {
      setSelectedChannel(null);
    }
  }, [channels, selectedChannel]);

  const {
    data: videoData,
    isLoading: isLoadingVideos,
    refetch: refetchVideos,
  } = usePublicTikTokVideos(selectedChannel?.channel_id);

  useEffect(() => {
    if (searchParams?.get("tiktok_connected") === "true") {
      setNotice({
        type: "success",
        text: "Kênh TikTok đã được ủy quyền và thêm thành công vào danh sách quản lý.",
      });
      refetchChannels();
    } else if (searchParams?.get("tiktok_error")) {
      setNotice({
        type: "error",
        text: `Kết nối TikTok chưa hoàn tất: ${searchParams.get("tiktok_error")}`,
      });
    }
  }, [searchParams, refetchChannels]);

  useEffect(() => {
    if (connectError) {
      setNotice({ type: "error", text: connectError });
    }
  }, [connectError]);

  const handleRefreshAll = async () => {
    setIsForceSyncing(true);
    try {
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ["public-tiktok-channels"] }),
        queryClient.invalidateQueries({ queryKey: ["public-tiktok-videos"] }),
      ]);
      await refetchChannels();
      if (selectedChannel?.channel_id) {
        await refetchVideos();
      }
    } finally {
      setIsForceSyncing(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!channelToDisconnect) return;
    try {
      await disconnectMutation.mutateAsync(channelToDisconnect.channel_id);
      setNotice({
        type: "success",
        text: `Đã hủy liên kết kênh "${channelToDisconnect.display_name}" và xóa token thành công.`,
      });
      setChannelToDisconnect(null);
      await refetchChannels();
    } catch {
      setNotice({
        type: "error",
        text: "Không thể hủy liên kết kênh lúc này, vui lòng thử lại.",
      });
    }
  };

  const isSyncing = isForceSyncing || isFetchingChannels;
  const videos = videoData?.videos || [];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-900">
      <PublicNavbar showBackToHome />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <FadeIn duration={300}>
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-stone-900 text-white flex items-center justify-center text-xl shrink-0">
                  <SiTiktok />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                      Kết nối &amp; Quản lý Kênh TikTok
                    </h1>
                    {channels.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Đang kết nối: {channels.length} kênh hoạt động
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={connect}
                        disabled={isConnecting}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                      >
                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                        Chưa kết nối kênh (Bấm để thêm kênh)
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    Liên kết tài khoản TikTok trực tiếp qua TikTok Login Kit OAuth v2, theo dõi số liệu hồ sơ và thu hồi quyền dễ dàng.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={connect}
                  disabled={isConnecting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FaPlus className="text-[11px]" />
                  <span>{isConnecting ? "Đang mở TikTok..." : "Thêm kênh TikTok mới"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRefreshAll}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FaSyncAlt className={`text-xs ${isSyncing ? "animate-spin text-rose-600" : ""}`} />
                  <span>{isSyncing ? "Đang đồng bộ..." : "Đồng bộ"}</span>
                </button>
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
                  {notice.type === "success" ? (
                    <FaCheckCircle className="shrink-0" />
                  ) : (
                    <FaExclamationCircle className="shrink-0" />
                  )}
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

            <PublicTikTokChannelGrid
              channels={channels}
              selectedChannel={selectedChannel}
              onSelectChannel={setSelectedChannel}
              isLoading={isLoadingChannels}
              isFetching={isSyncing}
              onRefresh={handleRefreshAll}
              onConnect={connect}
              isConnecting={isConnecting}
              onRequestDisconnect={setChannelToDisconnect}
              isDisconnecting={disconnectMutation.isPending}
            />

            {selectedChannel && (
              <>
                <PublicTikTokSelectedBanner
                  channel={selectedChannel}
                  syncedVideoCount={videos.length}
                  onRequestDisconnect={setChannelToDisconnect}
                />
                <PublicTikTokVideosSection
                  channel={selectedChannel}
                  videos={videos}
                  isLoading={isLoadingVideos}
                />
              </>
            )}

            <section className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <FaShieldAlt className="text-[#8C6324]" />
                <h2>Minh bạch phạm vi quyền TikTok Open API v2</h2>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                Quá trình thêm kênh diễn ra trực tiếp trên màn hình xác thực chính thức của TikTok (OAuth v2 Login Kit) với các quyền{" "}
                <code className="bg-stone-100 px-1 rounded">user.info.basic</code>,{" "}
                <code className="bg-stone-100 px-1 rounded">user.info.profile</code>,{" "}
                <code className="bg-stone-100 px-1 rounded">user.info.stats</code> và{" "}
                <code className="bg-stone-100 px-1 rounded">video.list</code>. Chủ kênh hoàn toàn chủ động cấp quyền và có thể bấm nút &ldquo;Hủy liên kết&rdquo; để xóa Access Token ngay lập tức.
              </p>
            </section>
          </div>
        </FadeIn>
      </main>

      <PublicFooter />

      <ConfirmModal
        isOpen={Boolean(channelToDisconnect)}
        onClose={() => setChannelToDisconnect(null)}
        onConfirm={handleConfirmDisconnect}
        isLoading={disconnectMutation.isPending}
        isDangerous
        title="Hủy liên kết kênh TikTok?"
        message={`Kênh "${channelToDisconnect?.display_name || ""}" sẽ bị ngắt kết nối và Access Token của phiên này sẽ bị xóa khỏi hệ thống.`}
        confirmText="Hủy liên kết ngay"
      />
    </div>
  );
};
