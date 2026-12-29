import axiosClient from "@/src/core/api/axios-instance";
import {
  DubbingJobResponse,
  DubbingScriptResponse,
  ResumeRenderFromScriptPayload,
  SubtitleSegment,
  UpdateDubbingScriptPayload,
} from "../type/dubbing.type";

export const getDubbingScriptService = async (jobId: string): Promise<DubbingScriptResponse> => {
  const res = await axiosClient.get<DubbingScriptResponse>(
    `/api/v1/creator/dubbing/jobs/${jobId}/script`,
    { timeout: 30000 }
  );
  return res.data;
};

export const updateDubbingScriptService = async (
  jobId: string,
  payload: UpdateDubbingScriptPayload
): Promise<DubbingScriptResponse> => {
  const res = await axiosClient.patch<DubbingScriptResponse>(
    `/api/v1/creator/dubbing/jobs/${jobId}/script`,
    payload,
    { timeout: 30000 }
  );
  return res.data;
};

export const resumeDubbingRenderService = async (
  jobId: string,
  payload: ResumeRenderFromScriptPayload
): Promise<DubbingJobResponse> => {
  const res = await axiosClient.post<DubbingJobResponse>(
    `/api/v1/creator/dubbing/jobs/${jobId}/resume-render`,
    payload,
    { timeout: 30000 }
  );
  return res.data;
};

export function formatSecToMmSs(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins.toString().padStart(2, "0")}:${rem.toFixed(2).padStart(5, "0")}`;
}

export function formatSecToSrtTime(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return (
    `${hours.toString().padStart(2, "0")}:` +
    `${mins.toString().padStart(2, "0")}:` +
    `${secs.toString().padStart(2, "0")},` +
    `${Math.min(999, ms).toString().padStart(3, "0")}`
  );
}

export function buildSrtContentFromSegments(segments: SubtitleSegment[]): string {
  const blocks: string[] = [];
  let idx = 1;
  for (const seg of segments) {
    const text = (seg.text_translated || "").trim();
    if (!text) continue;
    blocks.push(
      `${idx}\n${formatSecToSrtTime(seg.start)} --> ${formatSecToSrtTime(seg.end)}\n${text}`
    );
    idx += 1;
  }
  return `${blocks.join("\n\n")}\n`;
}

export function downloadSegmentsAsSrt(segments: SubtitleSegment[], suggestedName: string): void {
  const content = buildSrtContentFromSegments(segments);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = suggestedName.endsWith(".srt") ? suggestedName : `${suggestedName}.srt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export function computeSegmentWps(seg: SubtitleSegment): number {
  const words = (seg.text_translated || "").trim().split(/\s+/).filter(Boolean).length;
  const dur = Math.max(0.25, seg.duration || seg.end - seg.start || 0.25);
  return Number((words / dur).toFixed(2));
}
