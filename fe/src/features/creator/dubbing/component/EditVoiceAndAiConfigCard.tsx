"use client";

import React from "react";
import {
  FaCheck,
  FaEraser,
  FaMicrophoneAlt,
  FaSlidersH,
  FaVolumeUp,
} from "react-icons/fa";
import { VoiceSource } from "../type/dubbing.type";
import { useDubbingProfiles } from "../hook/useDubbingProfiles";
import { LocalBrainStatusCard } from "@/src/features/creator/video/component/LocalBrainStatusCard";
import { AdaptiveVideoSpeedToggle } from "./AdaptiveVideoSpeedToggle";
import { OFFLINE_VOICE_PRESETS } from "../constants/voicePresets";
import { OriginalAudioDuckingControl } from "./OriginalAudioDuckingControl";
import { BlurBoxControlsPanel } from "./BlurBoxControlsPanel";
import { useBlurOverlayState } from "../hook/useBlurOverlayState";

interface EditVoiceAndAiConfigCardProps {
  showVoiceSection: boolean;
  showSubOptions: boolean;
  voiceSource: VoiceSource;
  onChangeVoiceSource: (s: VoiceSource) => void;
  voicePreset: string;
  onChangeVoicePreset: (p: string) => void;
  voiceProfileId: string;
  onChangeVoiceProfileId: (id: string) => void;
  voiceVolume: number;
  onChangeVoiceVolume: (v: number) => void;
  removeSubtitles: boolean;
  onChangeRemoveSubtitles: (b: boolean) => void;
  useOcr: boolean;
  onChangeUseOcr: (b: boolean) => void;
  fontSize: number;
  onChangeFontSize: (s: number) => void;
  stylePreset: string;
  onChangeStylePreset: (s: string) => void;
  translationMode: string;
  onChangeTranslationMode: (m: string) => void;
  adaptiveVideoSpeed: boolean;
  onChangeAdaptiveVideoSpeed: (b: boolean) => void;
  minVideoSpeed: number;
  onChangeMinVideoSpeed: (s: number) => void;
  keepOrigAudio: boolean;
  onChangeKeepOrigAudio: (b: boolean) => void;
  origAudioVolume: number;
  onChangeOrigAudioVolume: (v: number) => void;
  origAudioDuckVolume: number;
  onChangeOrigAudioDuckVolume: (v: number) => void;
  blurState: ReturnType<typeof useBlurOverlayState>;
  currentVideoSec?: number;
}

export const EditVoiceAndAiConfigCard: React.FC<EditVoiceAndAiConfigCardProps> = ({
  showVoiceSection,
  showSubOptions,
  voiceSource,
  onChangeVoiceSource,
  voicePreset,
  onChangeVoicePreset,
  voiceProfileId,
  onChangeVoiceProfileId,
  voiceVolume,
  onChangeVoiceVolume,
  removeSubtitles,
  onChangeRemoveSubtitles,
  useOcr,
  onChangeUseOcr,
  fontSize,
  onChangeFontSize,
  stylePreset,
  onChangeStylePreset,
  translationMode,
  onChangeTranslationMode,
  adaptiveVideoSpeed,
  onChangeAdaptiveVideoSpeed,
  minVideoSpeed,
  onChangeMinVideoSpeed,
  keepOrigAudio,
  onChangeKeepOrigAudio,
  origAudioVolume,
  onChangeOrigAudioVolume,
  origAudioDuckVolume,
  onChangeOrigAudioDuckVolume,
  blurState,
  currentVideoSec,
}) => {
  const { data: userProfiles } = useDubbingProfiles();
  const profileList = Array.isArray(userProfiles) ? userProfiles : [];

  const allVoices = [
    ...OFFLINE_VOICE_PRESETS,
    ...profileList.map((p: any) => {
      const pid = p.profile_id || p.id || "";
      const rawName = p.profile_name || p.name || `Hồ sơ #${pid.slice(-6)}`;
      return {
        id: pid,
        type: "profile" as const,
        name: rawName,
        badge: "Giọng Cá Nhân",
        gender: p.gender === "FEMALE" ? "Nữ" : p.gender === "MALE" ? "Nam" : "AI Clone",
        desc: "OmniVoice Train Local GPU",
      };
    }),
  ];

  return (
    <div className="space-y-4">
      {showVoiceSection && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FaMicrophoneAlt className="text-blue-600 text-sm" />
              <h3 className="text-xs font-bold text-slate-900">
                Chọn Giọng Thuyết Minh Tiếng Việt ({allVoices.length} giọng)
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600 flex items-center gap-1">
                <FaSlidersH className="text-[11px]" /> Âm lượng thoại:
              </span>
              <input
                type="range"
                min="0.5"
                max="1.5"
                step="0.05"
                value={voiceVolume}
                onChange={(e) => onChangeVoiceVolume(parseFloat(e.target.value))}
                className="w-24 accent-blue-600 h-1.5 cursor-pointer"
              />
              <span className="font-bold text-slate-900 w-10 text-right">
                {Math.round(voiceVolume * 100)}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
            {allVoices.map((v) => {
              const isSelected =
                (v.type === "preset" && voiceSource === "preset" && voicePreset === v.id) ||
                (v.type === "profile" && voiceSource === "profile" && voiceProfileId === v.id);

              return (
                <button
                  key={`${v.type}_${v.id}`}
                  type="button"
                  onClick={() => {
                    if (v.type === "preset") {
                      onChangeVoiceSource("preset");
                      onChangeVoicePreset(v.id);
                      onChangeVoiceProfileId("");
                    } else {
                      onChangeVoiceSource("profile");
                      onChangeVoiceProfileId(v.id);
                    }
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                    isSelected
                      ? "bg-blue-50/70 border-blue-600 ring-1 ring-blue-500"
                      : "bg-slate-50/40 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      isSelected ? "bg-blue-600 text-white" : "bg-slate-200/70 text-slate-600"
                    }`}
                  >
                    <FaVolumeUp className="text-xs" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 truncate">{v.name}</span>
                      {isSelected && <FaCheck className="text-blue-600 text-[10px] shrink-0" />}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {v.gender} • {v.badge}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <OriginalAudioDuckingControl
            keepOrigAudio={keepOrigAudio}
            onChangeKeepOrigAudio={onChangeKeepOrigAudio}
            origAudioVolume={origAudioVolume}
            onChangeOrigAudioVolume={onChangeOrigAudioVolume}
            origAudioDuckVolume={origAudioDuckVolume}
            onChangeOrigAudioDuckVolume={onChangeOrigAudioDuckVolume}
          />
          <AdaptiveVideoSpeedToggle
            enabled={adaptiveVideoSpeed}
            onChangeEnabled={onChangeAdaptiveVideoSpeed}
            minVideoSpeed={minVideoSpeed}
            onChangeMinVideoSpeed={onChangeMinVideoSpeed}
          />
        </div>
      )}

      {/* Tùy chọn phụ đề & Đầu não AI Agent Vietsub */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 flex flex-col justify-between">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2">
              <FaEraser className="text-indigo-600 text-sm shrink-0" />
              <div>
                <span className="block text-xs font-bold text-slate-800">
                  Làm mờ phụ đề gốc trên video
                </span>
                <span className="block text-[10px] text-slate-500">
                  Tự dò vùng chữ tiếng Trung và làm mờ êm trước khi đè Vietsub
                </span>
              </div>
            </div>
            <input type="checkbox" checked={removeSubtitles} onChange={(e) => onChangeRemoveSubtitles(e.target.checked)} className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0" />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-slate-100">
            <div>
              <span className="block text-xs font-bold text-slate-800">
                Quét chữ cứng trên màn hình (OCR)
              </span>
              <span className="block text-[10px] text-slate-500">
                Bật để đọc chuẩn tên riêng từ chữ trên video; tắt để bóc tách siêu tốc (~15–25s) bằng GPU ASR
              </span>
            </div>
            <input type="checkbox" checked={useOcr} onChange={(e) => onChangeUseOcr(e.target.checked)} className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0" />
          </label>

          {removeSubtitles && (
            <BlurBoxControlsPanel
              blurMode={blurState.blurMode}
              onChangeBlurMode={blurState.setBlurMode}
              blurRadius={blurState.blurRadius}
              onChangeBlurRadius={blurState.setBlurRadius}
              boxes={blurState.manualBoxes}
              selectedBoxId={blurState.selectedBoxId}
              onSelectBox={blurState.setSelectedBoxId}
              onAddBox={() => blurState.addNewBox()}
              onApplyAiSuggestions={blurState.applyAiSuggestions}
              onUpdateBox={blurState.updateBox}
              onRemoveBox={blurState.removeBox}
              onClearAll={blurState.clearAllBoxes}
              hasPreviewLoaded={Boolean(blurState.playableVideoUrl)}
              currentVideoSec={currentVideoSec}
            />
          )}

          {showSubOptions && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-700">Cỡ chữ Vietsub:</span>
              <div className="flex items-center gap-1.5">
                {[
                  { size: 26, label: "Vừa (26)" },
                  { size: 32, label: "Chuẩn Reels (32)" },
                  { size: 38, label: "Chữ To (38)" },
                ].map((opt) => (
                  <button
                    key={opt.size}
                    type="button"
                    onClick={() => onChangeFontSize(opt.size)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      fontSize === opt.size
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <LocalBrainStatusCard
          stylePreset={stylePreset}
          onChangeStylePreset={onChangeStylePreset}
          translationMode={translationMode}
          onChangeTranslationMode={onChangeTranslationMode}
        />
      </div>
    </div>
  );
};
