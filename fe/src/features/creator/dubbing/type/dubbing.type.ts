export type DubbingMode = "vietsub" | "dubbing" | "both" | "download_only";

export type VoiceSource = "preset" | "profile";

export type BlurMode = "auto" | "manual";

export interface ManualBlurBox {
  id: string;
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
  start_sec?: number | null;
  end_sec?: number | null;
  blur_radius?: number;
  always_on?: boolean;
}

export interface DubbingPreviewSourcePayload {
  video_url: string;
}

export interface DubbingPreviewSourceResponse {
  resolved_video_url: string;
  title?: string;
  cover_url?: string;
  width: number;
  height: number;
  duration: number;
  suggested_boxes: Array<Omit<ManualBlurBox, "id">>;
}

export interface SubtitleSegment {
  id: number;
  start: number;
  end: number;
  duration: number;
  text_origin: string;
  text_translated: string;
  source?: string | null;
  speaker_cue?: string | null;
  utterance_mode?: string | null;
}

export interface DubbingTranscribePayload {
  video_url: string;
  language?: string;
  model_size?: string;
  use_ocr?: boolean;
}

export interface DubbingTranscribeResponse {
  video_url: string;
  resolved_video_url?: string;
  title?: string;
  cover_url?: string;
  total_segments: number;
  duration_total: number;
  segments: SubtitleSegment[];
}

export interface DubbingTranslatePayload {
  segments: SubtitleSegment[];
  source_lang?: string;
  target_lang?: string;
  style_preset?: string;
  translation_mode?: string;
  video_title?: string;
}

export interface TranslationStylePreset {
  id: string;
  label: string;
  instruction: string;
}

export interface LocalBrainStatusResponse {
  mode: string;
  online: boolean;
  endpoint: string;
  configured_model: string;
  ctx_size: number;
  available_models: string[];
  style_presets: TranslationStylePreset[];
  vram: {
    available: boolean;
    total_mb: number;
    free_mb: number;
    used_mb: number;
    budget_mb: number;
    over_budget: boolean;
    active_stage?: string | null;
  };
}

export interface DubbingTranslateResponse {
  segments: SubtitleSegment[];
}

export interface DubbingRenderPayload {
  video_url: string;
  segments: SubtitleSegment[];
  mode: DubbingMode;
  voice_source: VoiceSource;
  voice_preset: string;
  voice_profile_id?: string;
  bgm_volume: number;
  voice_volume: number;
  remove_subtitles?: boolean;
  use_ocr?: boolean;
  blur_mode?: BlurMode;
  manual_blur_boxes?: Array<Omit<ManualBlurBox, "id">>;
  blur_radius?: number;
  resolved_video_url?: string;
  font_size?: number;
  bgm_ids?: string[];
  bgm_loop?: boolean;
  adaptive_video_speed?: boolean;
  min_video_speed?: number;
  keep_orig_audio?: boolean;
  orig_audio_volume?: number;
  orig_audio_duck_volume?: number;
  title?: string;
  cover_url?: string;
}

export interface AutoDubbingFromUrlPayload {
  url: string;
  mode?: DubbingMode;
  voice_source?: VoiceSource;
  voice_preset?: string;
  voice_profile_id?: string;
  voice_name?: string;
  remove_subtitles?: boolean;
  use_ocr?: boolean;
  blur_mode?: BlurMode;
  manual_blur_boxes?: Array<Omit<ManualBlurBox, "id">>;
  blur_radius?: number;
  resolved_video_url?: string;
  font_size?: number;
  bgm_volume?: number;
  voice_volume?: number;
  bgm_ids?: string[];
  bgm_loop?: boolean;
  adaptive_video_speed?: boolean;
  min_video_speed?: number;
  keep_orig_audio?: boolean;
  orig_audio_volume?: number;
  orig_audio_duck_volume?: number;
  style_preset?: string;
  translation_mode?: string;
  pause_after_translate?: boolean;
  title?: string;
}

export interface DubbingJobResponse {
  id: string;
  user_id: string;
  title?: string;
  cover_url?: string;
  source_url?: string;
  video_url?: string;
  mode: DubbingMode;
  status: "pending" | "processing" | "awaiting_review" | "completed" | "failed";
  progress_step?: string;
  progress_percent?: number;
  voice_source?: VoiceSource;
  voice_preset?: string;
  voice_profile_id?: string;
  voice_name?: string;
  bgm_volume?: number;
  voice_volume?: number;
  segments_count?: number;
  output_video_url?: string;
  cloudinary_url?: string;
  cloudinary_public_id?: string;
  subtitle_srt_url?: string;
  subtitle_ass_url?: string;
  error_message?: string;
  remove_subtitles?: boolean;
  use_ocr?: boolean;
  blur_mode?: BlurMode;
  bgm_ids?: string[];
  bgm_loop?: boolean;
  bgm_names?: string[];
  adaptive_video_speed?: boolean;
  min_video_speed?: number;
  keep_orig_audio?: boolean;
  orig_audio_volume?: number;
  orig_audio_duck_volume?: number;
  warped_duration_sec?: number;
  avg_video_speed?: number;
  pause_after_translate?: boolean;
  resolved_video_url?: string;
  total_duration_sec?: number;
  created_at: string;
  updated_at?: string;
}

export interface DubbingScriptResponse {
  job_id: string;
  title?: string;
  status: DubbingJobResponse["status"];
  mode: DubbingMode | string;
  progress_step?: string;
  progress_percent: number;
  pause_after_translate: boolean;
  source_url?: string;
  resolved_video_url?: string;
  output_video_url?: string;
  cloudinary_url?: string;
  subtitle_srt_url?: string;
  style_preset?: string;
  total_duration_sec: number;
  segments_count: number;
  segments: SubtitleSegment[];
}

export interface UpdateDubbingScriptPayload {
  segments: SubtitleSegment[];
}

export interface ResumeRenderFromScriptPayload {
  segments?: SubtitleSegment[];
}

export interface DubbingHistoryItem extends DubbingJobResponse {}

export interface DubbingHistoryResponse {
  items: DubbingHistoryItem[];
  total: number;
  page: number;
  limit: number;
}
