"use client";

import React, { useRef, useState } from "react";
import { FaSpinner, FaTimes } from "react-icons/fa";
import { BlurMode, ManualBlurBox } from "../type/dubbing.type";
import { BlurCanvasToolbar } from "./BlurCanvasToolbar";

type DragKind = "draw" | "move" | "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

interface DragSession {
  kind: DragKind;
  boxId?: string;
  startX: number;
  startY: number;
  origBox?: ManualBlurBox;
}

interface BlurRegionCanvasEditorProps {
  playableVideoUrl: string;
  isLoadingVideo: boolean;
  blurMode: BlurMode;
  removeSubtitles: boolean;
  blurRadius: number;
  boxes: ManualBlurBox[];
  selectedBoxId: string;
  onSelectBox: (id: string) => void;
  onAddBox: (coords?: Partial<ManualBlurBox>) => void;
  onUpdateBox: (id: string, patch: Partial<ManualBlurBox>) => void;
  onRemoveBox: (id: string) => void;
  onVideoTimeChange?: (sec: number) => void;
}

const HANDLES: Array<{ dir: DragKind; cls: string }> = [
  { dir: "nw", cls: "-top-1.5 -left-1.5 cursor-nwse-resize" },
  { dir: "n", cls: "-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize" },
  { dir: "ne", cls: "-top-1.5 -right-1.5 cursor-nesw-resize" },
  { dir: "e", cls: "top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize" },
  { dir: "se", cls: "-bottom-1.5 -right-1.5 cursor-nwse-resize" },
  { dir: "s", cls: "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize" },
  { dir: "sw", cls: "-bottom-1.5 -left-1.5 cursor-nesw-resize" },
  { dir: "w", cls: "top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize" },
];

export const BlurRegionCanvasEditor: React.FC<BlurRegionCanvasEditorProps> = ({
  playableVideoUrl,
  isLoadingVideo,
  blurMode,
  removeSubtitles,
  blurRadius,
  boxes,
  selectedBoxId,
  onSelectBox,
  onAddBox,
  onUpdateBox,
  onRemoveBox,
  onVideoTimeChange,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragSession | null>(null);
  const [draftBox, setDraftBox] = useState<{ xmin: number; ymin: number; xmax: number; ymax: number } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [curTime, setCurTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showSampleVietsub, setShowSampleVietsub] = useState(true);

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

  const toNormPoint = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
  };

  const beginDrag = (e: React.PointerEvent, kind: DragKind, box?: ManualBlurBox) => {
    if (blurMode !== "manual" || !removeSubtitles) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const pt = toNormPoint(e.clientX, e.clientY);
    if (box) onSelectBox(box.id);
    setDrag({ kind, boxId: box?.id, startX: pt.x, startY: pt.y, origBox: box ? { ...box } : undefined });
    if (kind === "draw") {
      setDraftBox({ xmin: pt.x, ymin: pt.y, xmax: pt.x, ymax: pt.y });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const pt = toNormPoint(e.clientX, e.clientY);
    if (drag.kind === "draw") {
      setDraftBox({
        xmin: Math.min(drag.startX, pt.x),
        ymin: Math.min(drag.startY, pt.y),
        xmax: Math.max(drag.startX, pt.x),
        ymax: Math.max(drag.startY, pt.y),
      });
      return;
    }
    if (!drag.origBox || !drag.boxId) return;
    const o = drag.origBox;
    const dx = pt.x - drag.startX;
    const dy = pt.y - drag.startY;
    if (drag.kind === "move") {
      const w = o.xmax - o.xmin;
      const h = o.ymax - o.ymin;
      const nx = Math.max(0, Math.min(1 - w, o.xmin + dx));
      const ny = Math.max(0, Math.min(1 - h, o.ymin + dy));
      onUpdateBox(drag.boxId, { xmin: +nx.toFixed(4), ymin: +ny.toFixed(4), xmax: +(nx + w).toFixed(4), ymax: +(ny + h).toFixed(4) });
      return;
    }
    let { xmin, ymin, xmax, ymax } = o;
    if (drag.kind.includes("w")) xmin = Math.min(xmax - 0.04, clamp01(o.xmin + dx));
    if (drag.kind.includes("e")) xmax = Math.max(xmin + 0.04, clamp01(o.xmax + dx));
    if (drag.kind.includes("n")) ymin = Math.min(ymax - 0.025, clamp01(o.ymin + dy));
    if (drag.kind.includes("s")) ymax = Math.max(ymin + 0.025, clamp01(o.ymax + dy));
    onUpdateBox(drag.boxId, { xmin: +xmin.toFixed(4), ymin: +ymin.toFixed(4), xmax: +xmax.toFixed(4), ymax: +ymax.toFixed(4) });
  };

  const endDrag = () => {
    if (drag?.kind === "draw" && draftBox) {
      if (draftBox.xmax - draftBox.xmin >= 0.04 && draftBox.ymax - draftBox.ymin >= 0.025) {
        onAddBox({
          xmin: +draftBox.xmin.toFixed(4),
          ymin: +draftBox.ymin.toFixed(4),
          xmax: +draftBox.xmax.toFixed(4),
          ymax: +draftBox.ymax.toFixed(4),
          always_on: true,
        });
      }
    }
    setDrag(null);
    setDraftBox(null);
  };

  const lowerBox = boxes.filter((b) => b.ymax >= 0.6).sort((a, b) => b.ymax - a.ymax)[0];

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden">
      <div className="relative flex items-center justify-center bg-slate-950 p-2 min-h-[260px]">
        {isLoadingVideo ? (
          <div className="flex flex-col items-center gap-2 py-12 text-slate-300 text-xs">
            <FaSpinner className="animate-spin text-xl text-blue-400" />
            <span>Đang tải video xem trước lên trình chỉnh sửa...</span>
          </div>
        ) : (
          <div
            ref={stageRef}
            onPointerDown={(e) => beginDrag(e, "draw")}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            className={`relative inline-block select-none touch-none overflow-hidden rounded-lg ${
              blurMode === "manual" && removeSubtitles ? "cursor-crosshair" : "cursor-default"
            }`}
          >
            <video
              ref={videoRef}
              src={playableVideoUrl}
              playsInline
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime || 0;
                setCurTime(t);
                onVideoTimeChange?.(t);
              }}
              onEnded={() => setIsPlaying(false)}
              className="max-h-[420px] w-auto h-auto max-w-full block pointer-events-none"
            />

            {/* Khung mờ thủ công đang đặt trên video */}
            {removeSubtitles && blurMode === "manual" && boxes.map((box, idx) => {
              const isSelected = box.id === selectedBoxId;
              const inTime =
                (box.start_sec == null || curTime >= box.start_sec) &&
                (box.end_sec == null || curTime <= box.end_sec);
              const pxBlur = Math.max(4, Math.round((box.blur_radius ?? blurRadius) * 0.42));
              return (
                <div
                  key={box.id}
                  onPointerDown={(e) => beginDrag(e, "move", box)}
                  style={{
                    left: `${box.xmin * 100}%`,
                    top: `${box.ymin * 100}%`,
                    width: `${(box.xmax - box.xmin) * 100}%`,
                    height: `${(box.ymax - box.ymin) * 100}%`,
                    backdropFilter: inTime ? `blur(${pxBlur}px)` : "none",
                    WebkitBackdropFilter: inTime ? `blur(${pxBlur}px)` : "none",
                  }}
                  className={`absolute cursor-move transition-shadow ${
                    isSelected
                      ? "border-2 border-amber-400 bg-slate-900/20 shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
                      : "border border-dashed border-sky-300/90 bg-slate-900/15"
                  } ${!inTime ? "opacity-35" : ""}`}
                >
                  <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-slate-900/90 text-[10px] font-bold text-amber-300 whitespace-nowrap pointer-events-none">
                    #{idx + 1} ({Math.round(box.ymin * 100)}%–{Math.round(box.ymax * 100)}%)
                  </span>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onRemoveBox(box.id)}
                    title="Xóa khung này"
                    className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow text-[10px] z-10"
                  >
                    <FaTimes />
                  </button>
                  {isSelected && HANDLES.map((h) => (
                    <div
                      key={h.dir}
                      onPointerDown={(e) => beginDrag(e, h.dir, box)}
                      className={`absolute w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-950 ${h.cls}`}
                    />
                  ))}
                </div>
              );
            })}

            {draftBox && (
              <div
                style={{
                  left: `${draftBox.xmin * 100}%`,
                  top: `${draftBox.ymin * 100}%`,
                  width: `${(draftBox.xmax - draftBox.xmin) * 100}%`,
                  height: `${(draftBox.ymax - draftBox.ymin) * 100}%`,
                }}
                className="absolute border-2 border-dashed border-emerald-400 bg-emerald-400/15 pointer-events-none"
              />
            )}

            {showSampleVietsub && removeSubtitles && blurMode === "manual" && lowerBox && (
              <div
                style={{
                  top: `${((lowerBox.ymin + lowerBox.ymax) / 2) * 100}%`,
                  transform: "translateY(-50%)",
                }}
                className="absolute inset-x-4 text-center pointer-events-none"
              >
                <span
                  style={{ WebkitTextStroke: "1px #000", textShadow: "0 2px 4px #000" }}
                  className="text-yellow-300 font-extrabold text-sm sm:text-base px-2 py-0.5"
                >
                  Phụ đề Vietsub sẽ hiển thị tại đây
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <BlurCanvasToolbar
        isPlaying={isPlaying}
        curTime={curTime}
        duration={duration}
        showSampleVietsub={showSampleVietsub}
        blurMode={blurMode}
        onTogglePlay={togglePlay}
        onSeekBy={seekBy}
        onScrub={(t) => {
          if (videoRef.current) videoRef.current.currentTime = t;
          setCurTime(t);
        }}
        onToggleSampleSub={() => setShowSampleVietsub((v) => !v)}
      />
    </div>
  );
};
