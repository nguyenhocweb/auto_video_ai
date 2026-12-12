"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { SiTiktok } from "react-icons/si";
import {
  FaCheckCircle,
  FaExclamationCircle,
  FaPlus,
  FaSyncAlt,
} from "react-icons/fa";
import { FadeIn } from "@/src/core/components/animation/FadeIn";
import { ConfirmModal } from "@/src/core/components/layout/public-ConfirmModal";
import { TikTokChannelItem } from "@/src/features/creator/tiktok/type/tiktok.type";
import { usePublicTikTokChannels } from "../hook/usePublicTikTokChannels";
import { usePublicTikTokVideos } from "../hook/usePublicTikTokVideos";
import { useConnectPublicTikTok } from "../hook/useConnectPublicTikTok";
import { useDisconnectPublicTikTok } from "../hook/useDisconnectPublicTikTok";
import { usePublicLang } from "../context/public-lang.context";
import { tiktokCopy } from "../i18n/tiktok.i18n";
import { commonCopy } from "../i18n/common.i18n";
import { facebookCopy } from "../i18n/facebook.i18n";
import { PublicNavbar } from "./PublicNavbar";
import { PublicFooter } from "./PublicFooter";
import { SocialLoginGate } from "./SocialLoginGate";
import { PublicTikTokChannelGrid } from "./PublicTikTokChannelGrid";
import { PublicTikTokSelectedBanner } from "./PublicTikTokSelectedBanner";
import { PublicTikTokVideosSection } from "./PublicTikTokVideosSection";

export const PublicTikTokConnectView: React.FC = () => {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { lang } = usePublicLang();
  const t = tiktokCopy[lang];
  const common = commonCopy[lang];
  const modalCancelLabel = facebookCopy[lang].modalCancel;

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
      setNotice({ type: "success", text: t.connectedAlert });
      refetchChannels();
    } else if (searchParams?.get("tiktok_error")) {
      setNotice({
        type: "error",
        text: `${t.errorAlertPrefix} ${searchParams.get("tiktok_error")}`,
      });
    }
  }, [searchParams, refetchChannels, t.connectedAlert, t.errorAlertPrefix]);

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
        text: `${t.disconnectSuccessPre}${channelToDisconnect.display_name}${t.disconnectSuccessPost}`,
      });
      setChannelToDisconnect(null);
      await refetchChannels();
    } catch {
      setNotice({ type: "error", text: t.disconnectFail });
    }
  };

  const isSyncing = isForceSyncing || isFetchingChannels;
  const videos = videoData?.videos || [];

  return (
    <SocialLoginGate redirectTo="/connect/tiktok">
      <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-900">
        <PublicNavbar />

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
                      {t.pageTitle}
                    </h1>
                    {channels.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        {t.connectedPrefix} {channels.length} {t.connectedSuffix}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={connect}
                        disabled={isConnecting}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                      >
                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                        {t.notConnectedPrompt}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 mt-1">{t.pageSubtitle}</p>
                  {channelData?.saved_in_db && channelData?.client_ip && (
                    <p className="text-[11px] text-stone-500 mt-1">
                      {lang === "en"
                        ? `Configuration saved to database for IP: ${channelData.client_ip}`
                        : `Đã lưu cấu hình lên hệ thống theo IP máy: ${channelData.client_ip}`}
                    </p>
                  )}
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
                  <span>{isConnecting ? t.btnOpeningTikTok : t.btnAddChannel}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRefreshAll}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 bg-white border border-stone-200 hover:bg-stone-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FaSyncAlt className={`text-xs ${isSyncing ? "animate-spin text-rose-600" : ""}`} />
                  <span>{isSyncing ? t.btnSyncing : t.btnSync}</span>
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
                  {common.closeBtn}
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
        title={t.confirmTitle}
        message={`${t.confirmMessagePre}${channelToDisconnect?.display_name || ""}${t.confirmMessagePost}`}
        confirmText={t.confirmAction}
        cancelText={modalCancelLabel}
      />
      </div>
    </SocialLoginGate>
  );
};
