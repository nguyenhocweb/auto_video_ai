import axiosClient from "@/src/core/api/axios-instance";

export interface PreferenceEditItemPayload {
  zh: string;
  ai_vi: string;
  human_vi: string;
  dur: number;
  prev_vi: string[];
}

export interface SubmitPreferenceFeedbackPayload {
  video_title?: string;
  genre?: string;
  edits: PreferenceEditItemPayload[];
}

export interface SubmitPreferenceFeedbackResponse {
  saved_count: number;
  total_jsonl_count: number;
}

export function extractPreferenceFeedbackEdits(
  segments: Array<{ id: number; text_origin?: string; text_translated?: string; duration?: number; start?: number; end?: number }>,
  aiBaselineById: Record<number, string>
): PreferenceEditItemPayload[] {
  return segments
    .map((s, idx) => {
      const aiVi = (aiBaselineById[s.id] || "").trim();
      const humanVi = (s.text_translated || "").trim();
      const zh = (s.text_origin || "").trim();
      if (!zh || !aiVi || !humanVi || aiVi === humanVi) return null;
      return {
        zh,
        ai_vi: aiVi,
        human_vi: humanVi,
        dur: s.duration || Math.max(0.8, (s.end || 1) - (s.start || 0)),
        prev_vi: segments.slice(Math.max(0, idx - 4), idx).map((p) => p.text_translated || "").filter(Boolean),
      };
    })
    .filter((x): x is PreferenceEditItemPayload => x !== null);
}

export const dubbingFeedbackService = {
  async submitPreferenceFeedback(
    payload: SubmitPreferenceFeedbackPayload
  ): Promise<SubmitPreferenceFeedbackResponse> {
    const res = await axiosClient.post<SubmitPreferenceFeedbackResponse>(
      "/api/v1/creator/dubbing/feedback/preference",
      payload
    );
    return res.data;
  },
};
