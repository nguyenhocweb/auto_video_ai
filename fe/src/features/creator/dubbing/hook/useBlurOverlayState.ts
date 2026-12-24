"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { usePreviewSourceVideo } from "./usePreviewSourceVideo";
import { dubbingService, resolveDubbingMediaUrl } from "../service/dubbing.service";
import { BlurMode, DubbingPreviewSourceResponse, ManualBlurBox } from "../type/dubbing.type";

const makeBoxId = () => `box_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export const useBlurOverlayState = () => {
  const [blurMode, setBlurMode] = useState<BlurMode>("auto");
  const [blurRadius, setBlurRadius] = useState<number>(22);
  const [manualBoxes, setManualBoxes] = useState<ManualBlurBox[]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<string>("");
  const [previewInfo, setPreviewInfo] = useState<DubbingPreviewSourceResponse | null>(null);
  const [playableVideoUrl, setPlayableVideoUrl] = useState<string>("");
  const [isLoadingStream, setIsLoadingStream] = useState<boolean>(false);

  const previewMutation = usePreviewSourceVideo();

  useEffect(() => {
    return () => {
      if (playableVideoUrl.startsWith("blob:")) {
        URL.revokeObjectURL(playableVideoUrl);
      }
    };
  }, [playableVideoUrl]);

  const clearPreviewState = () => {
    if (playableVideoUrl.startsWith("blob:")) {
      URL.revokeObjectURL(playableVideoUrl);
    }
    setPlayableVideoUrl("");
    setPreviewInfo(null);
  };

  const resolvePlayableSource = async (resolvedPath: string) => {
    const full = resolveDubbingMediaUrl(resolvedPath);
    if (!full) return;
    if (playableVideoUrl.startsWith("blob:")) {
      URL.revokeObjectURL(playableVideoUrl);
    }
    if (!full.includes("ngrok")) {
      setPlayableVideoUrl(full);
      return;
    }
    setIsLoadingStream(true);
    try {
      const blobUrl = await dubbingService.fetchPreviewBlobUrl(resolvedPath);
      setPlayableVideoUrl(blobUrl);
    } catch {
      setPlayableVideoUrl(full);
    } finally {
      setIsLoadingStream(false);
    }
  };

  const fetchVideoPreview = async (
    rawUrl: string,
    onResolved?: (meta: DubbingPreviewSourceResponse) => void
  ) => {
    try {
      const res = await previewMutation.mutateAsync({ video_url: rawUrl });
      setPreviewInfo(res);
      await resolvePlayableSource(res.resolved_video_url);

      if (manualBoxes.length === 0 && res.suggested_boxes?.length > 0) {
        const mapped = res.suggested_boxes.map((b) => ({ ...b, id: makeBoxId(), blur_radius: blurRadius }));
        setManualBoxes(mapped);
        setSelectedBoxId(mapped[0].id);
      } else if (manualBoxes.length === 0) {
        const defBox: ManualBlurBox = {
          id: makeBoxId(),
          xmin: 0.06,
          ymin: 0.85,
          xmax: 0.94,
          ymax: 0.95,
          blur_radius: blurRadius,
          always_on: true,
        };
        setManualBoxes([defBox]);
        setSelectedBoxId(defBox.id);
      }
      setBlurMode("manual");
      onResolved?.(res);
      toast.success("Đã tải video gốc! Hãy kéo thả khung che mờ đúng vị trí chữ cần che.");
    } catch (err: any) {
      toast.error(`Không thể tải video xem trước: ${err?.response?.data?.detail || err.message}`);
    }
  };

  const addNewBox = (coords?: Partial<ManualBlurBox>) => {
    const newBox: ManualBlurBox = {
      id: makeBoxId(),
      xmin: coords?.xmin ?? 0.08,
      ymin: coords?.ymin ?? 0.84,
      xmax: coords?.xmax ?? 0.92,
      ymax: coords?.ymax ?? 0.95,
      start_sec: coords?.start_sec ?? null,
      end_sec: coords?.end_sec ?? null,
      blur_radius: coords?.blur_radius ?? blurRadius,
      always_on: coords?.always_on ?? true,
    };
    setManualBoxes((prev) => [...prev.slice(0, 7), newBox]);
    setSelectedBoxId(newBox.id);
    setBlurMode("manual");
  };

  const applyAiSuggestions = () => {
    if (!previewInfo?.suggested_boxes?.length) {
      addNewBox();
      return;
    }
    const next = previewInfo.suggested_boxes.map((b) => ({
      ...b,
      id: makeBoxId(),
      blur_radius: blurRadius,
      always_on: true,
    }));
    setManualBoxes(next);
    setSelectedBoxId(next[0].id);
    setBlurMode("manual");
    toast.info("Đã nạp khung gợi ý từ AI lên video để bạn tinh chỉnh.");
  };

  const updateBox = (id: string, patch: Partial<ManualBlurBox>) => {
    setManualBoxes((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const removeBox = (id: string) => {
    setManualBoxes((prev) => {
      const next = prev.filter((b) => b.id !== id);
      if (selectedBoxId === id) {
        setSelectedBoxId(next[0]?.id || "");
      }
      return next;
    });
  };

  const clearAllBoxes = () => {
    setManualBoxes([]);
    setSelectedBoxId("");
  };

  const serializeBoxes = () =>
    manualBoxes.map(({ id: _id, ...rest }) => ({
      ...rest,
      blur_radius: rest.blur_radius ?? blurRadius,
    }));

  return {
    blurMode,
    setBlurMode,
    blurRadius,
    setBlurRadius,
    manualBoxes,
    selectedBoxId,
    setSelectedBoxId,
    previewInfo,
    playableVideoUrl,
    isPreviewPending: previewMutation.isPending || isLoadingStream,
    clearPreviewState,
    fetchVideoPreview,
    addNewBox,
    applyAiSuggestions,
    updateBox,
    removeBox,
    clearAllBoxes,
    serializeBoxes,
  };
};
