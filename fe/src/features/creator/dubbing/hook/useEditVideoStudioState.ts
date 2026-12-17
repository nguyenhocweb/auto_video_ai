"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAutoDubbing } from "./useAutoDubbing";
import { useDubbingProfiles } from "./useDubbingProfiles";
import { useDubbingTranscribe } from "./useDubbingTranscribe";
import { useDubbingTranslate } from "./useDubbingTranslate";
import { useDubbingRender } from "./useDubbingRender";
import { DubbingJobResponse, DubbingMode, SubtitleSegment, VoiceSource } from "../type/dubbing.type";
import { editVideoUrlSchema } from "../schema/dubbing.schema";

export const useEditVideoStudioState = () => {
  const [workflowTab, setWorkflowTab] = useState<"auto" | "interactive">("auto");
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [resolvedUrl, setResolvedUrl] = useState<string>("");
  const [extractedTitle, setExtractedTitle] = useState<string>("");
  const [extractedCover, setExtractedCover] = useState<string>("");

  const [mode, setMode] = useState<DubbingMode>("both");
  const [voiceSource, setVoiceSource] = useState<VoiceSource>("preset");
  const [voicePreset, setVoicePreset] = useState<string>("vi-VN-NamMinhNeural");
  const [voiceProfileId, setVoiceProfileId] = useState<string>("");
  const [removeSubtitles, setRemoveSubtitles] = useState<boolean>(true);
  const [fontSize, setFontSize] = useState<number>(32);
  const [voiceVolume, setVoiceVolume] = useState<number>(1.0);
  const [stylePreset, setStylePreset] = useState<string>("natural_genz");
  const [translationMode, setTranslationMode] = useState<string>("local_agent");
  const [adaptiveVideoSpeed, setAdaptiveVideoSpeed] = useState<boolean>(false);
  const [minVideoSpeed, setMinVideoSpeed] = useState<number>(0.65);
  const [keepOrigAudio, setKeepOrigAudio] = useState<boolean>(true);
  const [origAudioVolume, setOrigAudioVolume] = useState<number>(0.9);
  const [origAudioDuckVolume, setOrigAudioDuckVolume] = useState<number>(0.18);

  const [selectedBgmIds, setSelectedBgmIds] = useState<string[]>([]);
  const [bgmLoop, setBgmLoop] = useState<boolean>(true);
  const [bgmVolume, setBgmVolume] = useState<number>(0.18);

  const [segments, setSegments] = useState<SubtitleSegment[]>([]);
  const [latestResult, setLatestResult] = useState<DubbingJobResponse | null>(null);

  const { data: userProfiles } = useDubbingProfiles();
  const autoMutation = useAutoDubbing();
  const transcribeMutation = useDubbingTranscribe();
  const translateMutation = useDubbingTranslate();
  const renderMutation = useDubbingRender();

  const handlePasteLink = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setVideoUrl(text.trim());
        setResolvedUrl("");
        toast.info("Đã dán đường link video!");
      }
    } catch {
      toast.error("Không thể truy cập clipboard, vui lòng dán thủ công.");
    }
  };

  const resolveVoiceDisplay = () => {
    if (voiceSource === "preset") {
      return {
        activePreset: voicePreset,
        voiceName: voicePreset === "vi-VN-HoaiMyNeural" ? "Hoài My (Nữ Truyền Cảm)" : "Nam Minh (Nam Trầm Ấm)",
      };
    }
    const list = Array.isArray(userProfiles) ? userProfiles : [];
    const found = list.find((p: any) => (p.profile_id || p.id) === voiceProfileId);
    return {
      activePreset: "",
      voiceName: found?.profile_name || (voiceProfileId ? `Giọng Cá Nhân (#${voiceProfileId.slice(-4)})` : "Giọng Cá Nhân"),
    };
  };

  const validateUrlOrToast = (): string | null => {
    const parsed = editVideoUrlSchema.safeParse({ url: videoUrl });
    if (!parsed.success) {
      toast.warning(parsed.error.issues[0]?.message || "Vui lòng nhập đường link video hợp lệ.");
      return null;
    }
    return parsed.data.url;
  };

  const handleAutoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = validateUrlOrToast();
    if (!cleanUrl) return;
    if (mode !== "vietsub" && voiceSource === "profile" && !voiceProfileId) {
      toast.warning("Vui lòng chọn một hồ sơ giọng cá nhân hoặc chuyển sang giọng chuẩn Studio.");
      return;
    }
    const { activePreset, voiceName } = resolveVoiceDisplay();

    autoMutation.mutate(
      {
        url: cleanUrl,
        mode,
        voice_source: voiceSource,
        voice_preset: activePreset,
        voice_profile_id: voiceProfileId || undefined,
        voice_name: voiceName,
        remove_subtitles: removeSubtitles,
        font_size: fontSize,
        bgm_volume: bgmVolume,
        voice_volume: voiceVolume,
        bgm_ids: selectedBgmIds,
        bgm_loop: bgmLoop,
        adaptive_video_speed: mode !== "vietsub" ? adaptiveVideoSpeed : false,
        min_video_speed: minVideoSpeed,
        keep_orig_audio: keepOrigAudio,
        orig_audio_volume: origAudioVolume,
        orig_audio_duck_volume: origAudioDuckVolume,
        style_preset: stylePreset,
        translation_mode: translationMode,
      },
      {
        onSuccess: () => {
          toast.success("Đã gửi video lên Server AI máy cá nhân! Theo dõi tiến trình ở bảng bên dưới.");
          setVideoUrl("");
        },
        onError: (err: any) => {
          toast.error(`Lỗi khởi chạy: ${err?.response?.data?.detail || err.message}`);
        },
      }
    );
  };

  const handleAnalyzeAndTranslate = async () => {
    const cleanUrl = validateUrlOrToast();
    if (!cleanUrl) return;
    try {
      const tr = await transcribeMutation.mutateAsync({ video_url: cleanUrl, language: "zh", model_size: "base" });
      const activeVideoUrl = tr.resolved_video_url || tr.video_url || cleanUrl;
      setResolvedUrl(activeVideoUrl);
      setExtractedTitle(tr.title || "");
      setExtractedCover(tr.cover_url || "");
      const tl = await translateMutation.mutateAsync({
        segments: tr.segments,
        source_lang: "zh-CN",
        target_lang: "vi",
        style_preset: stylePreset,
        translation_mode: translationMode,
        video_title: tr.title,
      });
      setSegments(tl.segments);
      toast.success(`Đã bóc tách & dịch ${tl.segments.length} câu bằng AI Agent Vietsub!`);
    } catch (err: any) {
      toast.error(`Không thể bóc tách video: ${err?.response?.data?.detail || err.message}`);
    }
  };

  const handleInteractiveRender = () => {
    const targetUrl = resolvedUrl || videoUrl.trim();
    if (!targetUrl || segments.length === 0) {
      toast.warning("Vui lòng bóc tách phụ đề trước khi render.");
      return;
    }
    const { activePreset } = resolveVoiceDisplay();
    renderMutation.mutate(
      {
        video_url: targetUrl,
        segments,
        mode,
        voice_source: voiceSource,
        voice_preset: activePreset || "vi-VN-NamMinhNeural",
        voice_profile_id: voiceProfileId || undefined,
        bgm_volume: bgmVolume,
        voice_volume: voiceVolume,
        remove_subtitles: removeSubtitles,
        font_size: fontSize,
        bgm_ids: selectedBgmIds,
        bgm_loop: bgmLoop,
        adaptive_video_speed: mode !== "vietsub" ? adaptiveVideoSpeed : false,
        min_video_speed: minVideoSpeed,
        keep_orig_audio: keepOrigAudio,
        orig_audio_volume: origAudioVolume,
        orig_audio_duck_volume: origAudioDuckVolume,
        title: extractedTitle || undefined,
        cover_url: extractedCover || undefined,
      },
      {
        onSuccess: (res) => {
          setLatestResult(res);
          if (res.status === "completed") {
            toast.success("Đã render thành phẩm & lưu Cloudinary thành công!");
          } else {
            toast.error(res.error_message || "Render thất bại.");
          }
        },
        onError: (err: any) => {
          toast.error(`Lỗi render: ${err?.response?.data?.detail || err.message}`);
        },
      }
    );
  };

  const handleRetranslateAll = async () => {
    try {
      const res = await translateMutation.mutateAsync({
        segments,
        source_lang: "zh-CN",
        target_lang: "vi",
        style_preset: stylePreset,
        translation_mode: translationMode,
        video_title: extractedTitle || undefined,
      });
      setSegments(res.segments);
      toast.success("Đã dịch lại toàn bộ câu thoại!");
    } catch (err: any) {
      toast.error(`Lỗi dịch lại: ${err?.response?.data?.detail || err.message}`);
    }
  };

  const isBusy = autoMutation.isPending || transcribeMutation.isPending || translateMutation.isPending || renderMutation.isPending;

  return {
    workflowTab, setWorkflowTab,
    videoUrl, setVideoUrl, setResolvedUrl,
    mode, setMode,
    voiceSource, setVoiceSource,
    voicePreset, setVoicePreset,
    voiceProfileId, setVoiceProfileId,
    removeSubtitles, setRemoveSubtitles,
    fontSize, setFontSize,
    voiceVolume, setVoiceVolume,
    stylePreset, setStylePreset,
    translationMode, setTranslationMode,
    adaptiveVideoSpeed, setAdaptiveVideoSpeed,
    minVideoSpeed, setMinVideoSpeed,
    keepOrigAudio, setKeepOrigAudio,
    origAudioVolume, setOrigAudioVolume,
    origAudioDuckVolume, setOrigAudioDuckVolume,
    selectedBgmIds, setSelectedBgmIds,
    bgmLoop, setBgmLoop,
    bgmVolume, setBgmVolume,
    segments, setSegments,
    latestResult, isBusy,
    isAutoPending: autoMutation.isPending,
    isTranscribingOrTranslating: transcribeMutation.isPending || translateMutation.isPending,
    isTranslating: translateMutation.isPending,
    isRendering: renderMutation.isPending,
    handlePasteLink,
    handleAutoSubmit,
    handleAnalyzeAndTranslate,
    handleInteractiveRender,
    handleRetranslateAll,
  };
};
