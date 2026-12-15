"use client";

import React from "react";
import { FaMagic, FaRocket, FaSpinner } from "react-icons/fa";
import { DubbingJobResponse, SubtitleSegment } from "../type/dubbing.type";
import { SubtitleTimelineEditor } from "./SubtitleTimelineEditor";
import { DubbingResultCard } from "./DubbingResultCard";

interface InteractiveSubtitleWorkflowProps {
  segments: SubtitleSegment[];
  latestResult: DubbingJobResponse | null;
  isBusy: boolean;
  isTranscribingOrTranslating: boolean;
  isTranslating: boolean;
  isRendering: boolean;
  onAnalyzeAndTranslate: () => void;
  onRender: () => void;
  onChangeSegment: (id: number, text: string) => void;
  onRetranslateAll: () => void;
}

export const InteractiveSubtitleWorkflow: React.FC<InteractiveSubtitleWorkflowProps> = ({
  segments,
  latestResult,
  isBusy,
  isTranscribingOrTranslating,
  isTranslating,
  isRendering,
  onAnalyzeAndTranslate,
  onRender,
  onChangeSegment,
  onRetranslateAll,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onAnalyzeAndTranslate}
          disabled={isBusy}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
        >
          {isTranscribingOrTranslating ? <FaSpinner className="animate-spin" /> : <FaMagic />}
          <span>Bước 1: Bóc Tách Thoại &amp; Dịch AI Agent</span>
        </button>

        {segments.length > 0 && (
          <button
            type="button"
            onClick={onRender}
            disabled={isBusy}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50"
          >
            {isRendering ? <FaSpinner className="animate-spin" /> : <FaRocket />}
            <span>Bước 2: Render Thành Phẩm &amp; Lưu Cloudinary</span>
          </button>
        )}
      </div>

      {segments.length > 0 && (
        <SubtitleTimelineEditor
          segments={segments}
          onChangeSegment={onChangeSegment}
          onRetranslateAll={onRetranslateAll}
          isTranslating={isTranslating}
        />
      )}

      {latestResult && <DubbingResultCard job={latestResult} />}
    </div>
  );
};
