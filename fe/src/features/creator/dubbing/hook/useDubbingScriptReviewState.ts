"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import useDebounce from "@/src/core/hooks/useDebounce";
import { useGetDubbingScript } from "./useGetDubbingScript";
import { useUpdateDubbingScript } from "./useUpdateDubbingScript";
import { useResumeDubbingRender } from "./useResumeDubbingRender";
import { useSubmitPreferenceFeedback } from "./useSubmitPreferenceFeedback";
import { extractPreferenceFeedbackEdits } from "../service/dubbing.feedback.service";
import { resolveDubbingMediaUrl } from "../service/dubbing.service";
import { computeSegmentWps } from "../service/dubbing.script.service";
import { SubtitleSegment } from "../type/dubbing.type";
import { ScriptFilterMode } from "../component/ScriptReviewToolbar";

export type ScriptViewMode = "rows" | "bulk";

export const useDubbingScriptReviewState = (jobId: string | null, onClose: () => void) => {
  const [viewMode, setViewMode] = useState<ScriptViewMode>("rows");
  const [draftSegments, setDraftSegments] = useState<SubtitleSegment[]>([]);
  const [baselineMap, setBaselineMap] = useState<Record<number, string>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<ScriptFilterMode>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [showReplaceBar, setShowReplaceBar] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [undoSnapshot, setUndoSnapshot] = useState<SubtitleSegment[] | null>(null);
  const [bulkUndoSnapshot, setBulkUndoSnapshot] = useState<SubtitleSegment[] | null>(null);
  const [showVideoPreview, setShowVideoPreview] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const debouncedSearch = useDebounce({ value: searchQuery, delay: 250 });
  const { data: scriptData, isLoading, isFetching, isError, error, refetch } = useGetDubbingScript(jobId);
  const feedbackMutation = useSubmitPreferenceFeedback();

  const updateMutation = useUpdateDubbingScript((saved) => {
    setDraftSegments(saved.segments);
    setBaselineMap(Object.fromEntries(saved.segments.map((s) => [s.id, s.text_translated || ""])));
    setHasUnsavedChanges(false);
  });

  const resumeMutation = useResumeDubbingRender(() => {
    setHasUnsavedChanges(false);
    onClose();
  });

  useEffect(() => {
    setSearchQuery("");
    setFilterMode("all");
    setShowReplaceBar(false);
    setHasUnsavedChanges(false);
    setUndoSnapshot(null);
    setBulkUndoSnapshot(null);
    setPage(1);
  }, [jobId]);

  useEffect(() => {
    if (!scriptData) return;
    setDraftSegments(scriptData.segments || []);
    setBaselineMap(Object.fromEntries((scriptData.segments || []).map((s) => [s.id, s.text_translated || ""])));
    setHasUnsavedChanges(false);
    setUndoSnapshot(null);
    setBulkUndoSnapshot(null);
    setPage(1);
  }, [scriptData]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterMode, pageSize]);

  const previewVideoUrl = useMemo(() => {
    if (!scriptData) return "";
    const raw = scriptData.resolved_video_url || scriptData.cloudinary_url || scriptData.output_video_url;
    return resolveDubbingMediaUrl(raw);
  }, [scriptData]);

  const issueCount = useMemo(
    () => draftSegments.filter((s) => !(s.text_translated || "").trim() || computeSegmentWps(s) > 4.2).length,
    [draftSegments]
  );

  const editedCount = useMemo(
    () => draftSegments.filter((s) => (s.text_translated || "").trim() !== (baselineMap[s.id] || "").trim()).length,
    [draftSegments, baselineMap]
  );

  const filteredSegments = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return draftSegments.filter((seg) => {
      if (filterMode === "issues") {
        if ((seg.text_translated || "").trim() && computeSegmentWps(seg) <= 4.2) return false;
      } else if (filterMode === "edited") {
        if ((seg.text_translated || "").trim() === (baselineMap[seg.id] || "").trim()) return false;
      }
      if (!q) return true;
      return (
        (seg.text_origin || "").toLowerCase().includes(q) ||
        (seg.text_translated || "").toLowerCase().includes(q)
      );
    });
  }, [draftSegments, debouncedSearch, filterMode, baselineMap]);

  const totalPages = Math.max(1, Math.ceil(filteredSegments.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedSegments = filteredSegments.slice((safePage - 1) * pageSize, safePage * pageSize);
  const indexLookup = useMemo(() => new Map(draftSegments.map((s, idx) => [s.id, idx])), [draftSegments]);

  const submitEditsFeedback = () => {
    const edits = extractPreferenceFeedbackEdits(draftSegments, baselineMap);
    if (edits.length > 0) {
      feedbackMutation.mutate({
        video_title: scriptData?.title || undefined,
        genre: scriptData?.style_preset || undefined,
        edits,
      });
    }
  };

  const handleChangeTranslated = (id: number, value: string) => {
    setDraftSegments((prev) => prev.map((s) => (s.id === id ? { ...s, text_translated: value } : s)));
    setHasUnsavedChanges(true);
  };

  const handleChangeTiming = (id: number, field: "start" | "end", value: number) => {
    setDraftSegments((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const nextStart = field === "start" ? Math.max(0, value) : s.start;
        const nextEnd = field === "end" ? Math.max(nextStart + 0.1, value) : Math.max(nextStart + 0.1, s.end);
        return { ...s, start: nextStart, end: nextEnd, duration: Number((nextEnd - nextStart).toFixed(2)) };
      })
    );
    setHasUnsavedChanges(true);
  };

  const handleRestoreOriginal = (id: number) => {
    setDraftSegments((prev) => prev.map((s) => (s.id === id ? { ...s, text_translated: baselineMap[id] ?? "" } : s)));
  };

  const handleApplyReplaceAll = () => {
    const target = findText.trim();
    if (!target) return;
    const regex = new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    let replacedRows = 0;
    setUndoSnapshot(draftSegments);
    const updated = draftSegments.map((seg) => {
      if (!regex.test(seg.text_translated || "")) return seg;
      replacedRows += 1;
      regex.lastIndex = 0;
      return { ...seg, text_translated: (seg.text_translated || "").replace(regex, replaceText) };
    });
    if (replacedRows === 0) {
      toast.info(`Không tìm thấy "${target}" trong bản dịch tiếng Việt.`);
      setUndoSnapshot(null);
      return;
    }
    setDraftSegments(updated);
    setHasUnsavedChanges(true);
    toast.success(`Đã thay "${target}" → "${replaceText}" trên ${replacedRows} đoạn thoại!`);
  };

  const handleUndoReplace = () => {
    if (!undoSnapshot) return;
    setDraftSegments(undoSnapshot);
    setUndoSnapshot(null);
    toast.info("Đã hoàn tác thao tác thay thế hàng loạt.");
  };

  const handleApplyBulkUpdates = (updatesBySegId: Record<number, string>, matchedCount: number) => {
    setBulkUndoSnapshot(draftSegments);
    setDraftSegments((prev) =>
      prev.map((seg) =>
        Object.prototype.hasOwnProperty.call(updatesBySegId, seg.id)
          ? { ...seg, text_translated: updatesBySegId[seg.id] }
          : seg
      )
    );
    setHasUnsavedChanges(true);
    toast.success(
      `Đã áp dụng ${matchedCount} đoạn vào kịch bản! Bấm "Lưu kịch bản" hoặc "Duyệt & Tiếp Tục" để hoàn tất.`
    );
  };

  const handleUndoBulk = () => {
    if (!bulkUndoSnapshot) return;
    setDraftSegments(bulkUndoSnapshot);
    setBulkUndoSnapshot(null);
    toast.info("Đã hoàn tác lần dán toàn bộ vừa rồi.");
  };

  const handleSeekToSec = (sec: number) => {
    if (!showVideoPreview) setShowVideoPreview(true);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = Math.max(0, sec);
        videoRef.current.play().catch(() => {});
      }
    }, 60);
  };

  const handleSaveOnly = () => {
    if (!jobId) return;
    submitEditsFeedback();
    updateMutation.mutate({ jobId, payload: { segments: draftSegments } });
  };

  const handleSaveAndResume = () => {
    if (!jobId) return;
    if (draftSegments.every((s) => !(s.text_translated || "").trim())) {
      toast.warning("Kịch bản cần có ít nhất 1 đoạn tiếng Việt để tiếp tục render.");
      return;
    }
    submitEditsFeedback();
    resumeMutation.mutate({ jobId, payload: { segments: draftSegments } });
  };

  const handleConfirmDelete = () => {
    if (deleteTargetId === null) return;
    setDraftSegments((prev) => prev.filter((s) => s.id !== deleteTargetId));
    setHasUnsavedChanges(true);
    setDeleteTargetId(null);
  };

  const handleRequestClose = () => {
    if (hasUnsavedChanges) setConfirmCloseOpen(true);
    else onClose();
  };

  return {
    viewMode, setViewMode,
    scriptData, isLoading, isFetching, isError, error, refetch,
    draftSegments, baselineMap, filteredSegments, pagedSegments, indexLookup,
    issueCount, editedCount, previewVideoUrl, videoRef,
    searchQuery, setSearchQuery, filterMode, setFilterMode,
    safePage, totalPages, setPage, pageSize, setPageSize,
    showReplaceBar, setShowReplaceBar, findText, setFindText, replaceText, setReplaceText,
    undoSnapshot, bulkUndoSnapshot, showVideoPreview, setShowVideoPreview,
    deleteTargetId, setDeleteTargetId, confirmCloseOpen, setConfirmCloseOpen,
    isSaving: updateMutation.isPending,
    isResuming: resumeMutation.isPending,
    isBusy: updateMutation.isPending || resumeMutation.isPending,
    handleChangeTranslated, handleChangeTiming, handleRestoreOriginal,
    handleApplyReplaceAll, handleUndoReplace, handleApplyBulkUpdates, handleUndoBulk, handleSeekToSec,
    handleSaveOnly, handleSaveAndResume, handleConfirmDelete, handleRequestClose,
  };
};
