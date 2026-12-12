"use client";

import React from "react";
import { SiTiktok } from "react-icons/si";
import {
  FaExternalLinkAlt,
  FaEye,
  FaHeart,
  FaTrash,
  FaUsers,
  FaVideo,
} from "react-icons/fa";
import { TikTokChannelItem } from "@/src/features/creator/tiktok/type/tiktok.type";
import { usePublicLang } from "../context/public-lang.context";
import { tiktokCopy } from "../i18n/tiktok.i18n";

interface PublicTikTokSelectedBannerProps {
  channel: TikTokChannelItem;
  syncedVideoCount: number;
  onRequestDisconnect: (channel: TikTokChannelItem) => void;
}

export const PublicTikTokSelectedBanner: React.FC<PublicTikTokSelectedBannerProps> = ({
  channel,
  syncedVideoCount,
  onRequestDisconnect,
}) => {
  const { lang } = usePublicLang();
  const t = tiktokCopy[lang];
  const numLocale = lang === "en" ? "en-US" : "vi-VN";

  return (
    <div className="bg-gradient-to-r from-stone-950 via-neutral-900 to-black rounded-2xl p-6 text-white shadow-sm space-y-5 border border-stone-800">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full overflow-hidden bg-white/10 border-2 border-white/20 shrink-0 flex items-center justify-center">
            {channel.avatar_url ? (
              <img
                src={channel.avatar_url}
                alt={channel.display_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white text-2xl bg-neutral-800">
                <SiTiktok />
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-bold tracking-tight">{channel.display_name}</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-stone-200">
                {channel.username ? `@${channel.username}` : "TikTok Creator"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                {t.statusConnected}
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-1">
              Channel ID:{" "}
              <code className="font-mono bg-white/10 px-1.5 py-0.5 rounded text-stone-200">
                {channel.channel_id}
              </code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {channel.username && (
            <a
              href={`https://www.tiktok.com/@${channel.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors"
            >
              <FaExternalLinkAlt className="text-[11px]" />
              <span>{t.openTikTok}</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => onRequestDisconnect(channel)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 transition-colors cursor-pointer"
          >
            <FaTrash className="text-[11px]" />
            <span>{t.disconnectBtn}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 tabular-nums">
        <div className="bg-white/5 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-stone-300 text-xs">
            <FaUsers className="text-sm text-sky-400" />
            <span>{t.statFollowers}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">
            {(channel.follower_count || 0).toLocaleString(numLocale)}
          </p>
        </div>

        <div className="bg-white/5 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-stone-300 text-xs">
            <FaHeart className="text-sm text-rose-400" />
            <span>{t.statLikes}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">
            {(channel.likes_count || 0).toLocaleString(numLocale)}
          </p>
        </div>

        <div className="bg-white/5 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-stone-300 text-xs">
            <FaVideo className="text-sm text-emerald-400" />
            <span>{t.statChannelVideos}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">
            {(channel.video_count || 0).toLocaleString(numLocale)}
          </p>
        </div>

        <div className="bg-white/5 rounded-xl p-3 border border-white/10">
          <div className="flex items-center gap-2 text-stone-300 text-xs">
            <FaEye className="text-sm text-amber-400" />
            <span>{t.statSyncedVideos}</span>
          </div>
          <p className="text-xl font-black mt-1 text-white">{syncedVideoCount}</p>
        </div>
      </div>
    </div>
  );
};
