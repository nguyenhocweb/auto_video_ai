"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  FaMusic,
  FaPlay,
  FaPause,
  FaCheck,
  FaSearch,
  FaPlusCircle,
} from "react-icons/fa";
import { useGetBgmTracks } from "@/src/features/creator/bgm/hook/useGetBgmTracks";
import { BgmTrack } from "@/src/features/creator/bgm/type/bgm.type";
import { BASE_URL } from "@/src/core/api/axios-instance";
import { BgmPlaylistSummaryBar } from "./BgmPlaylistSummaryBar";

interface BgmMultiPlaylistPickerProps {
  selectedBgmIds: string[];
  onChangeSelectedBgmIds: (ids: string[]) => void;
  bgmLoop: boolean;
  onChangeBgmLoop: (loop: boolean) => void;
  bgmVolume: number;
  onChangeBgmVolume: (vol: number) => void;
}

const MOOD_FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "chill", label: "Chill" },
  { id: "upbeat", label: "Sôi động" },
  { id: "funny", label: "Hài hước" },
  { id: "asmr", label: "ASMR" },
  { id: "cinematic", label: "Cinematic" },
];

export const BgmMultiPlaylistPicker: React.FC<BgmMultiPlaylistPickerProps> = ({
  selectedBgmIds,
  onChangeSelectedBgmIds,
  bgmLoop,
  onChangeBgmLoop,
  bgmVolume,
  onChangeBgmVolume,
}) => {
  const [mood, setMood] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { data, isLoading } = useGetBgmTracks(mood === "all" ? undefined : mood);
  const allTracks = data?.items || [];

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allTracks;
    return allTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.mood.toLowerCase().includes(q) ||
        t.tags?.some((tag) => tag.toLowerCase().includes(q))
    );
  }, [allTracks, search]);

  const trackById = useMemo(() => {
    const map = new Map<string, BgmTrack>();
    allTracks.forEach((t) => map.set(t.id, t));
    return map;
  }, [allTracks]);

  const selectedTracks = useMemo(() => {
    return selectedBgmIds
      .map((id) => trackById.get(id))
      .filter((t): t is BgmTrack => Boolean(t));
  }, [selectedBgmIds, trackById]);

  const totalSelectedDuration = useMemo(
    () => selectedTracks.reduce((acc, t) => acc + (t.duration || 0), 0),
    [selectedTracks]
  );

  const resolveAudioUrl = (url: string) =>
    url.startsWith("http") ? url : `${BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;

  const togglePlay = (track: BgmTrack) => {
    if (playingId === track.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(resolveAudioUrl(track.audio_url));
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    audioRef.current = audio;
    setPlayingId(track.id);
  };

  const toggleSelectTrack = (trackId: string) => {
    if (selectedBgmIds.includes(trackId)) {
      onChangeSelectedBgmIds(selectedBgmIds.filter((id) => id !== trackId));
    } else {
      onChangeSelectedBgmIds([...selectedBgmIds, trackId]);
    }
  };

  const moveTrack = (index: number, delta: number) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= selectedBgmIds.length) return;
    const next = [...selectedBgmIds];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onChangeSelectedBgmIds(next);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <FaMusic className="text-sm" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900">
              Nhạc Nền Từ Kho BGM (Chọn 1 hoặc Nhiều Bài)
            </h3>
            <p className="text-[11px] text-slate-500">
              AI tự động hạ nhỏ nhạc nền khi có giọng nói (Audio Ducking) • Có thể bỏ trống nếu chỉ dùng tiếng gốc
            </p>
          </div>
        </div>
        <Link
          href="/creator/bgm"
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap"
        >
          <FaPlusCircle className="text-xs" /> Thêm nhạc vào Kho BGM
        </Link>
      </div>

      {/* Bộ lọc Mood & Tìm kiếm */}
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {MOOD_FILTERS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMood(m.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                mood === m.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-56">
          <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên bài nhạc..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Danh sách nhạc trong kho */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
        {isLoading ? (
          <div className="col-span-2 py-6 text-center text-xs text-slate-400">
            Đang tải danh sách nhạc nền từ kho...
          </div>
        ) : filteredTracks.length === 0 ? (
          <div className="col-span-2 py-6 text-center text-xs text-slate-400">
            Không có bài nhạc phù hợp trong Kho BGM.
          </div>
        ) : (
          filteredTracks.map((track) => {
            const orderIdx = selectedBgmIds.indexOf(track.id);
            const isSelected = orderIdx !== -1;
            const isPlaying = playingId === track.id;
            return (
              <div
                key={track.id}
                onClick={() => toggleSelectTrack(track.id)}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-400"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay(track);
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isPlaying
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                    title={isPlaying ? "Dừng nghe thử" : "Nghe thử"}
                  >
                    {isPlaying ? <FaPause className="text-[10px]" /> : <FaPlay className="text-[10px] ml-0.5" />}
                  </button>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate" title={track.title}>
                      {track.title}
                    </p>
                    <p className="text-[10px] text-slate-500 flex items-center gap-1.5">
                      <span className="uppercase font-medium">{track.mood}</span>
                      <span>•</span>
                      <span>{Math.round(track.duration || 0)}s</span>
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1.5">
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                      <FaCheck className="text-[8px]" /> #{orderIdx + 1}
                    </span>
                  ) : (
                    <span className="w-5 h-5 rounded-md border border-slate-300 bg-white" />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Playlist đã chọn & Tùy chọn Lặp đi lặp lại */}
      <BgmPlaylistSummaryBar
        selectedTracks={selectedTracks}
        selectedBgmIds={selectedBgmIds}
        totalDurationSec={totalSelectedDuration}
        bgmLoop={bgmLoop}
        onChangeBgmLoop={onChangeBgmLoop}
        bgmVolume={bgmVolume}
        onChangeBgmVolume={onChangeBgmVolume}
        onMoveTrack={moveTrack}
        onRemoveTrack={toggleSelectTrack}
        onClearAll={() => onChangeSelectedBgmIds([])}
      />
    </div>
  );
};
