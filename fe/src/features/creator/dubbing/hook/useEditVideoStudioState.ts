"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useAutoDubbing } from "./useAutoDubbing";
import { useDubbingProfiles } from "./useDubbingProfiles";
import { useDubbingTranscribe } from "./useDubbingTranscribe";
import { useDubbingTranslate } from "./useDubbingTranslate";
import { useDubbingRender } from "./useDubbingRender";
import { useSubmitPreferenceFeedback } from "./useSubmitPreferenceFeedback";
import { useBlurOverlayState } from "./useBlurOverlayState";
import { extractPreferenceFeedbackEdits } from "../service/dubbing.feedback.service";
import { DubbingJobResponse, DubbingMode, SubtitleSegment, VoiceSource } from "../type/dubbing.type";
import { resolveDubbingVoiceDisplay } from "../constants/voicePresets";
import { editVideoUrlSchema } from "../schema/dubbing.schema";

export const useEditVideoStudioState = () => {
  const [workflowTab, setWorkflowTab] = useState<"auto" | "interactive">("auto");
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [resolvedUrl, setResolvedUrl] = useState<string>("");
  const [extractedTitle, setExtractedTitle] = useState<string>("");
  const [extractedCover, setExtractedCover] = useState<string>("");

  const [mode, setMode] = useState<DubbingMode>("both");
  const [voiceSource, setVoiceSource] = useState<VoiceSource>("preset");
  const [voicePreset, setVoicePreset] = useState<string>("vi-VN-HoaiMyNeural");
  const [voiceProfileId, setVoiceProfileId] = useState<string>("");
  const [removeSubtitles, setRemoveSubtitles] = useState<boolean>(true);
  const [useOcr, setUseOcr] = useState<boolean>(true);
  const [fontSize, setFontSize] = useState<number>(32);
  const [voiceVolume, setVoiceVolume] = useState<number>(1.0);
  const [stylePreset, setStylePreset] = useState<string>("natural_genz");
  const [translationMode, setTranslationMode] = useState<string>("local_agent");
  const [pauseAfterTranslate, setPauseAfterTranslate] = useState<boolean>(true);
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
  const aiBaselineRef = useRef<Record<number, string>>({});

  const { data: userProfiles } = useDubbingProfiles();
  const autoMutation = useAutoDubbing();
  const transcribeMutation = useDubbingTranscribe();
  const translateMutation = useDubbingTranslate();
  const renderMutation = useDubbingRender();
  const feedbackMutation = useSubmitPreferenceFeedback();
  const blurState = useBlurOverlayState();

  const handlePasteLink = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setVideoUrl(text.trim());
        setResolvedUrl("");
        blurState.clearPreviewState();
        toast.info("Đã dán đường link video!");
      }
    } catch {
      toast.error("Không thể truy cập clipboard, vui lòng dán thủ công.");
    }
  };

  const handlePreviewVideo = async () => {
    const cleanUrl = validateUrlOrToast();
    if (!cleanUrl) return;
    await blurState.fetchVideoPreview(cleanUrl, (meta) => {
      if (meta.resolved_video_url) setResolvedUrl(meta.resolved_video_url);
      if (meta.title) setExtractedTitle(meta.title);
      if (meta.cover_url) setExtractedCover(meta.cover_url);
    });
  };

  const resolveVoiceDisplay = () => resolveDubbingVoiceDisplay(voiceSource, voicePreset, voiceProfileId, userProfiles);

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
    if (removeSubtitles && blurState.blurMode === "manual" && blurState.manualBoxes.length === 0) {
      toast.warning("Bạn đang chọn chế độ Thủ công — hãy vẽ ít nhất 1 khung che mờ trên video hoặc chuyển sang Tự động.");
      return;
    }
    const { activePreset, voiceName } = resolveVoiceDisplay();

    autoMutation.mutate(
      {
        url: cleanUrl,
        resolved_video_url: resolvedUrl || blurState.previewInfo?.resolved_video_url || undefined,
        mode,
        voice_source: voiceSource,
        voice_preset: activePreset,
        voice_profile_id: voiceProfileId || undefined,
        voice_name: voiceName,
        remove_subtitles: removeSubtitles,
        use_ocr: useOcr,
        blur_mode: blurState.blurMode,
        manual_blur_boxes: blurState.blurMode === "manual" ? blurState.serializeBoxes() : [],
        blur_radius: blurState.blurRadius,
        font_size: fontSize,
        title: extractedTitle || undefined,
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
        pause_after_translate: mode !== "download_only" ? pauseAfterTranslate : false,
      },
      {
        onSuccess: () => {
          toast.success(
            pauseAfterTranslate && mode !== "download_only"
              ? "Đã gửi video! Hệ thống sẽ dịch xong rồi dừng để bạn xem & chỉnh sửa kịch bản trước khi render."
              : "Đã gửi video lên Server AI máy cá nhân! Theo dõi tiến trình ở bảng bên dưới."
          );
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
      const tr = await transcribeMutation.mutateAsync({
        video_url: resolvedUrl || blurState.previewInfo?.resolved_video_url || cleanUrl,
        language: "zh",
        model_size: "base",
        use_ocr: useOcr,
      });
      const activeVideoUrl = tr.resolved_video_url || resolvedUrl || tr.video_url || cleanUrl;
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
      aiBaselineRef.current = Object.fromEntries(tl.segments.map((s) => [s.id, s.text_translated || ""]));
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
    const edits = extractPreferenceFeedbackEdits(segments, aiBaselineRef.current);
    if (edits.length > 0) {
      feedbackMutation.mutate({ video_title: extractedTitle || undefined, genre: stylePreset, edits });
    }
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
        use_ocr: useOcr,
        blur_mode: blurState.blurMode,
        manual_blur_boxes: blurState.blurMode === "manual" ? blurState.serializeBoxes() : [],
        blur_radius: blurState.blurRadius,
        resolved_video_url: resolvedUrl || blurState.previewInfo?.resolved_video_url || undefined,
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
      aiBaselineRef.current = Object.fromEntries(res.segments.map((s) => [s.id, s.text_translated || ""]));
      toast.success("Đã dịch lại toàn bộ câu thoại!");
    } catch (err: any) {
      toast.error(`Lỗi dịch lại: ${err?.response?.data?.detail || err.message}`);
    }
  };

  const isBusy = autoMutation.isPending || transcribeMutation.isPending || translateMutation.isPending || renderMutation.isPending || blurState.isPreviewPending;

  return {
    workflowTab, setWorkflowTab,
    videoUrl, setVideoUrl, setResolvedUrl,
    blurState,
    handlePreviewVideo,
    isPreviewPending: blurState.isPreviewPending,
    mode, setMode,
    voiceSource, setVoiceSource,
    voicePreset, setVoicePreset,
    voiceProfileId, setVoiceProfileId,
    removeSubtitles, setRemoveSubtitles,
    useOcr, setUseOcr,
    fontSize, setFontSize,
    voiceVolume, setVoiceVolume,
    stylePreset, setStylePreset,
    translationMode, setTranslationMode,
    pauseAfterTranslate, setPauseAfterTranslate,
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
