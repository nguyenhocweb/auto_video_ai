"use client";

import React from "react";
import {
  FaBackward,
  FaClosedCaptioning,
  FaForward,
  FaHandPointer,
  FaPause,
  FaPlay,
} from "react-icons/fa";
import { BlurMode } from "../type/dubbing.type";

interface BlurCanvasToolbarProps {
  isPlaying: boolean;
  curTime: number;
  duration: number;
  showSampleVietsub: boolean;
  blurMode: BlurMode;
  onTogglePlay: () => void;
  onSeekBy: (delta: number) => void;
  onScrub: (sec: number) => void;
  onToggleSampleSub: () => void;
}

const formatSec = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = (s % 60).toFixed(1).padStart(4, "0");
  return `${String(m).padStart(2, "0")}:${sec}`;
};

export const BlurCanvasToolbar: React.FC<BlurCanvasToolbarProps> = ({
  isPlaying,
  curTime,
  duration,
  showSampleVietsub,
  blurMode,
  onTogglePlay,
  onSeekBy,
  onScrub,
  onToggleSampleSub,
}) => {
  return (
    <div className="bg-slate-900 border-t border-slate-800 px-3 py-2 flex flex-wrap items-center gap-2.5 text-slate-200 text-xs">
      <button
        type="button"
        onClick={onTogglePlay}
        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1"
      >
        {isPlaying ? <FaPause className="text-[10px]" /> : <FaPlay className="text-[10px]" />}
        <span>{isPlaying ? "Tạm dừng" : "Phát"}</span>
      </button>
      <button type="button" onClick={() => onSeekBy(-0.5)} className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center gap-1 text-[11px]">
        <FaBackward className="text-[9px]" /> -0.5s
      </button>
      <button type="button" onClick={() => onSeekBy(0.5)} className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center gap-1 text-[11px]">
        +0.5s <FaForward className="text-[9px]" />
      </button>
      <input
        type="range"
        min={0}
        max={Math.max(duration, 0.1)}
        step={0.1}
        value={curTime}
        onChange={(e) => onScrub(parseFloat(e.target.value))}
        className="flex-1 min-w-[120px] accent-amber-400 h-1.5 cursor-pointer"
      />
      <span className="font-mono text-[11px] text-slate-400">
        {formatSec(curTime)} / {formatSec(duration)}
      </span>
      <button
        type="button"
        onClick={onToggleSampleSub}
        className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 ${
          showSampleVietsub
            ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
            : "bg-slate-800 text-slate-400"
        }`}
      >
        <FaClosedCaptioning /> Xem thử Sub
      </button>
      {blurMode === "manual" && (
        <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-emerald-300">
          <FaHandPointer className="text-[10px]" /> Kéo trực tiếp lên video để vẽ/chỉnh khung
        </span>
      )}
    </div>
  );
};
