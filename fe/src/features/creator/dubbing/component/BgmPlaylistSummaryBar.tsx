"use client";

import React from "react";
import { FaArrowDown, FaArrowUp, FaRedo, FaTrashAlt, FaVolumeUp } from "react-icons/fa";
import { BgmTrack } from "@/src/features/creator/bgm/type/bgm.type";

interface BgmPlaylistSummaryBarProps {
  selectedTracks: BgmTrack[];
  selectedBgmIds: string[];
  totalDurationSec: number;
  bgmLoop: boolean;
  onChangeBgmLoop: (loop: boolean) => void;
  bgmVolume: number;
  onChangeBgmVolume: (vol: number) => void;
  onMoveTrack: (index: number, delta: number) => void;
  onRemoveTrack: (trackId: string) => void;
  onClearAll: () => void;
}

export const BgmPlaylistSummaryBar: React.FC<BgmPlaylistSummaryBarProps> = ({
  selectedTracks,
  selectedBgmIds,
  totalDurationSec,
  bgmLoop,
  onChangeBgmLoop,
  bgmVolume,
  onChangeBgmVolume,
  onMoveTrack,
  onRemoveTrack,
  onClearAll,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-slate-800">
          Playlist Đã Chọn:{" "}
          <span className="text-emerald-700">
            {selectedBgmIds.length} bài ({Math.round(totalDurationSec)}s tổng)
          </span>
        </div>
        {selectedBgmIds.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
          >
            <FaTrashAlt className="text-[10px]" /> Bỏ chọn hết
          </button>
        )}
      </div>

      {selectedTracks.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedTracks.map((t, idx) => (
            <div
              key={`${t.id}_${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-medium border border-slate-200"
            >
              <span className="font-bold text-emerald-700">#{idx + 1}</span>
              <span className="max-w-[150px] truncate">{t.title}</span>
              <button
                type="button"
                onClick={() => onMoveTrack(idx, -1)}
                disabled={idx === 0}
                className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                title="Đưa lên trước"
              >
                <FaArrowUp className="text-[9px]" />
              </button>
              <button
                type="button"
                onClick={() => onMoveTrack(idx, 1)}
                disabled={idx === selectedTracks.length - 1}
                className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                title="Đưa xuống sau"
              >
                <FaArrowDown className="text-[9px]" />
              </button>
              <button
                type="button"
                onClick={() => onRemoveTrack(t.id)}
                className="text-slate-400 hover:text-rose-600 font-bold ml-0.5"
                title="Gỡ khỏi playlist"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
        <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer">
          <div className="flex items-start gap-2">
            <FaRedo className={`mt-0.5 text-xs ${bgmLoop ? "text-blue-600" : "text-slate-400"}`} />
            <div>
              <span className="block text-xs font-bold text-slate-800">
                Lặp đi lặp lại cho hết video
              </span>
              <span className="block text-[10px] text-slate-500">
                {bgmLoop
                  ? "Hết playlist sẽ tự động lặp lại tới cuối video (fade-out cuối clip)."
                  : "Chỉ phát nối tiếp các bài đã chọn đúng 1 lượt rồi dừng."}
              </span>
            </div>
          </div>
          <input
            type="checkbox"
            checked={bgmLoop}
            onChange={(e) => onChangeBgmLoop(e.target.checked)}
            className="mt-1 w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
          />
        </label>

        <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col justify-center">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <FaVolumeUp className="text-slate-500 text-xs" /> Âm lượng nhạc nền:
            </span>
            <span className="font-bold text-slate-900">{Math.round(bgmVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="0.6"
            step="0.02"
            value={bgmVolume}
            onChange={(e) => onChangeBgmVolume(parseFloat(e.target.value))}
            className="w-full accent-blue-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};
