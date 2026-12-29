"use client";

import React from "react";
import {
  FaBolt,
  FaCloudDownloadAlt,
  FaEdit,
  FaLink,
  FaRegClipboard,
  FaRocket,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";
import { useEditVideoStudioState } from "../hook/useEditVideoStudioState";
import { DubbingModeSelector } from "./DubbingModeSelector";
import { EditVoiceAndAiConfigCard } from "./EditVoiceAndAiConfigCard";
import { BgmMultiPlaylistPicker } from "./BgmMultiPlaylistPicker";
import { InteractiveSubtitleWorkflow } from "./InteractiveSubtitleWorkflow";
import { BlurRegionCanvasEditor } from "./BlurRegionCanvasEditor";

export const EditVideoStudio: React.FC = () => {
  const s = useEditVideoStudioState();
  const [previewVideoTime, setPreviewVideoTime] = React.useState(0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-5">
      {/* Switch Tab Quy trình */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => s.setWorkflowTab("auto")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              s.workflowTab === "auto" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FaBolt className="text-amber-500" /> Tự Động Từ Link (1-Click)
          </button>
          <button
            type="button"
            onClick={() => s.setWorkflowTab("interactive")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
              s.workflowTab === "interactive" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FaEdit className="text-blue-600" /> Bóc Tách &amp; Sửa Câu Trước Khi Render
          </button>
        </div>
        <span className="text-[11px] text-slate-500">
          {s.selectedBgmIds.length > 0
            ? `Đã chọn ${s.selectedBgmIds.length} nhạc nền (${s.bgmLoop ? "Lặp hết video" : "Phát 1 lượt"})`
            : "Chưa chọn thêm nhạc nền (giữ nền gốc)"}
        </span>
      </div>

      {/* 1. Ô gửi link tải video về */}
      <form onSubmit={s.handleAutoSubmit} className="space-y-5">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">
            Đường Link Video Nguồn (Douyin / TikTok / Link MP4 Trực Tiếp) <span className="text-rose-500">*</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus-within:bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15">
              <FaLink className="text-slate-400 mr-2.5 text-sm shrink-0" />
              <input
                type="text"
                value={s.videoUrl}
                onChange={(e) => {
                  s.setVideoUrl(e.target.value);
                  s.setResolvedUrl("");
                  s.blurState.clearPreviewState();
                }}
                placeholder="Dán link video (ví dụ: https://v.douyin.com/... hoặc https://.../video.mp4)"
                className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              {s.videoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    s.setVideoUrl("");
                    s.setResolvedUrl("");
                    s.blurState.clearPreviewState();
                  }}
                  className="text-slate-400 hover:text-slate-600 ml-2"
                >
                  <FaTimes className="text-xs" />
                </button>
              )}
              <button
                type="button"
                onClick={s.handlePasteLink}
                className="ml-2 px-2.5 py-1 bg-slate-200/80 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1 shrink-0"
              >
                <FaRegClipboard className="text-xs" /> Dán
              </button>
            </div>
            <button
              type="button"
              onClick={s.handlePreviewVideo}
              disabled={s.isBusy}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0 shadow-2xs disabled:opacity-50"
            >
              {s.isPreviewPending ? <FaSpinner className="animate-spin" /> : <FaCloudDownloadAlt />}
              <span>Tải Video &amp; Kéo Khung</span>
            </button>
          </div>
        </div>

        {/* Trình phát xem trước video gốc & kéo thả khung che mờ trực tiếp */}
        {(s.blurState.playableVideoUrl || s.blurState.isPreviewPending) && (
          <BlurRegionCanvasEditor
            playableVideoUrl={s.blurState.playableVideoUrl}
            isLoadingVideo={s.blurState.isPreviewPending}
            blurMode={s.blurState.blurMode}
            removeSubtitles={s.removeSubtitles}
            blurRadius={s.blurState.blurRadius}
            boxes={s.blurState.manualBoxes}
            selectedBoxId={s.blurState.selectedBoxId}
            onSelectBox={s.blurState.setSelectedBoxId}
            onAddBox={s.blurState.addNewBox}
            onUpdateBox={s.blurState.updateBox}
            onRemoveBox={s.blurState.removeBox}
            onVideoTimeChange={setPreviewVideoTime}
          />
        )}

        {/* 2. Chọn chế độ Vietsub / Thuyết minh / Kết hợp cả 2 */}
        <DubbingModeSelector selectedMode={s.mode} onSelectMode={s.setMode} />

        {/* 3. Giọng thuyết minh + Sub + Đầu não AI Agent Vietsub */}
        <EditVoiceAndAiConfigCard
          showVoiceSection={s.mode !== "vietsub"}
          showSubOptions={s.mode !== "dubbing"}
          voiceSource={s.voiceSource}
          onChangeVoiceSource={s.setVoiceSource}
          voicePreset={s.voicePreset}
          onChangeVoicePreset={s.setVoicePreset}
          voiceProfileId={s.voiceProfileId}
          onChangeVoiceProfileId={s.setVoiceProfileId}
          voiceVolume={s.voiceVolume}
          onChangeVoiceVolume={s.setVoiceVolume}
          removeSubtitles={s.removeSubtitles}
          onChangeRemoveSubtitles={s.setRemoveSubtitles}
          useOcr={s.useOcr}
          onChangeUseOcr={s.setUseOcr}
          fontSize={s.fontSize}
          onChangeFontSize={s.setFontSize}
          stylePreset={s.stylePreset}
          onChangeStylePreset={s.setStylePreset}
          translationMode={s.translationMode}
          onChangeTranslationMode={s.setTranslationMode}
          adaptiveVideoSpeed={s.adaptiveVideoSpeed}
          onChangeAdaptiveVideoSpeed={s.setAdaptiveVideoSpeed}
          minVideoSpeed={s.minVideoSpeed}
          onChangeMinVideoSpeed={s.setMinVideoSpeed}
          keepOrigAudio={s.keepOrigAudio}
          onChangeKeepOrigAudio={s.setKeepOrigAudio}
          origAudioVolume={s.origAudioVolume}
          onChangeOrigAudioVolume={s.setOrigAudioVolume}
          origAudioDuckVolume={s.origAudioDuckVolume}
          onChangeOrigAudioDuckVolume={s.setOrigAudioDuckVolume}
          blurState={s.blurState}
          currentVideoSec={previewVideoTime}
        />

        {/* 4. Chọn nhiều nhạc nền + Lặp đi lặp lại cho hết video */}
        <BgmMultiPlaylistPicker
          selectedBgmIds={s.selectedBgmIds}
          onChangeSelectedBgmIds={s.setSelectedBgmIds}
          bgmLoop={s.bgmLoop}
          onChangeBgmLoop={s.setBgmLoop}
          bgmVolume={s.bgmVolume}
          onChangeBgmVolume={s.setBgmVolume}
        />

        {s.workflowTab === "auto" ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            {s.mode !== "download_only" ? (
              <label className="flex items-start gap-2.5 cursor-pointer select-none bg-indigo-50/60 border border-indigo-200/80 rounded-xl px-3.5 py-2.5 flex-1">
                <input
                  type="checkbox"
                  checked={s.pauseAfterTranslate}
                  onChange={(e) => s.setPauseAfterTranslate(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-indigo-600 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-indigo-950">
                    Dừng lại để xem &amp; chỉnh sửa kịch bản sau khi dịch xong
                  </span>
                  <span className="block text-[11px] text-indigo-700/90">
                    Xem từng mốc giây, văn bản gốc và bản dịch để chỉnh sửa rồi mới bấm lồng tiếng &amp; render
                  </span>
                </div>
              </label>
            ) : (
              <div />
            )}
            <button
              type="submit"
              disabled={s.isBusy}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
            >
              {s.isAutoPending ? <FaSpinner className="animate-spin" /> : <FaRocket />}
              <span>
                {s.pauseAfterTranslate && s.mode !== "download_only"
                  ? "Dịch Kịch Bản & Dừng Duyệt"
                  : "Bắt Đầu Edit & Lưu Cloudinary"}
              </span>
            </button>
          </div>
        ) : (
          <InteractiveSubtitleWorkflow
            segments={s.segments}
            latestResult={s.latestResult}
            isBusy={s.isBusy}
            isTranscribingOrTranslating={s.isTranscribingOrTranslating}
            isTranslating={s.isTranslating}
            isRendering={s.isRendering}
            onAnalyzeAndTranslate={s.handleAnalyzeAndTranslate}
            onRender={s.handleInteractiveRender}
            onChangeSegment={(id, text) =>
              s.setSegments((prev) => prev.map((seg) => (seg.id === id ? { ...seg, text_translated: text } : seg)))
            }
            onRetranslateAll={s.handleRetranslateAll}
          />
        )}
      </form>
    </div>
  );
};
