import { SubtitleSegment } from "../type/dubbing.type";
import { formatSecToMmSs } from "./dubbing.script.service";

export interface BulkChunkRange {
  label: string;
  startIdx: number; // 0-based inclusive
  endIdx: number;   // 0-based exclusive
}

export interface BulkParseResult {
  updatesBySegId: Record<number, string>;
  matchedCount: number;
  changedCount: number;
  missingNumbers: number[];
  mode: "numbered" | "sequential" | "empty";
}

const NUMBERED_LINE_RE =
  /^\s*(?:\[\s*#?(\d+)(?:\s*\|[^\]]*)?\s*\]|#(\d+)\s*[:.\-\)]?|(\d+)\s*[\.\)\:\-])\s*(.+?)\s*$/;

const AI_NOISE_LINE_RE = /^(?:```|---|===|dưới đây là|bản dịch|kết quả|lưu ý:|note:|here is)/i;

export function buildBulkChunkRanges(total: number, chunkSize: number = 150): BulkChunkRange[] {
  const ranges: BulkChunkRange[] = [{ label: `Tất cả (1–${total})`, startIdx: 0, endIdx: total }];
  if (total <= chunkSize) return ranges;
  for (let start = 0; start < total; start += chunkSize) {
    const end = Math.min(total, start + chunkSize);
    ranges.push({
      label: `Phần ${Math.floor(start / chunkSize) + 1} (${start + 1}–${end})`,
      startIdx: start,
      endIdx: end,
    });
  }
  return ranges;
}

export function formatSegmentsForBulkText(
  segments: SubtitleSegment[],
  field: "text_origin" | "text_translated",
  range?: { startIdx: number; endIdx: number },
  includeTiming: boolean = false
): string {
  const start = range ? Math.max(0, range.startIdx) : 0;
  const end = range ? Math.min(segments.length, range.endIdx) : segments.length;
  const lines: string[] = [];
  for (let i = start; i < end; i += 1) {
    const seg = segments[i];
    const num = i + 1;
    const raw = (seg[field] || "").replace(/\r?\n+/g, " ").trim();
    if (includeTiming) {
      const dur = Math.max(0.1, Number((seg.end - seg.start).toFixed(1)));
      lines.push(`[#${num} | ${formatSecToMmSs(seg.start)}-${formatSecToMmSs(seg.end)} | ${dur}s] ${raw}`);
    } else {
      lines.push(`[#${num}] ${raw}`);
    }
  }
  return lines.join("\n");
}

export function buildExternalAiTranslationPrompt(
  segments: SubtitleSegment[],
  videoTitle?: string,
  range?: { startIdx: number; endIdx: number },
  includeTiming: boolean = true
): string {
  const body = formatSegmentsForBulkText(segments, "text_origin", range, includeTiming);
  const titleLine = videoTitle ? `Tiêu đề video: ${videoTitle}\n` : "";
  return (
    `Bạn là biên tập viên Vietsub & thuyết minh phim ngắn Trung-Việt chuyên nghiệp.\n` +
    `${titleLine}` +
    `Hãy đọc TOÀN BỘ kịch bản dưới đây để nắm trọn cốt truyện, tên nhân vật, tuổi tác, thể loại và vai vế xưng hô, rồi dịch sang tiếng Việt tự nhiên, thoát ý, dễ đọc thuyết minh (khoảng 3–3.8 từ/giây khớp thời lượng).\n` +
    `YÊU CẦU BẮT BUỘC VỀ ĐỊNH DẠNG:\n` +
    `1. Giữ nguyên ĐÚNG mã số [#số] ở đầu mỗi dòng (VD: [#1] ...), mỗi mã đúng 1 dòng.\n` +
    `2. KHÔNG gộp dòng, KHÔNG bỏ dòng, KHÔNG viết lời giải thích mở đầu hay kết thúc.\n` +
    `3. Thống nhất tên nhân vật (âm Hán-Việt chuẩn), thuật ngữ và xưng hô xuyên suốt toàn bộ video.\n` +
    `4. Tự sửa các lỗi OCR/ASR đồng âm hoặc từ lóng lách kiểm duyệt Douyin (VD: 整似/整嘎=xử/giết, 嘎了=chết rồi, 我超=trời đất ơi) theo đúng ngữ cảnh.\n\n` +
    `KỊCH BẢN GỐC:\n${body}`
  );
}

export function parseBulkTranslatedText(
  rawText: string,
  allSegments: SubtitleSegment[],
  range?: { startIdx: number; endIdx: number }
): BulkParseResult {
  const start = range ? Math.max(0, range.startIdx) : 0;
  const end = range ? Math.min(allSegments.length, range.endIdx) : allSegments.length;
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !AI_NOISE_LINE_RE.test(l));

  if (rawLines.length === 0 || allSegments.length === 0) {
    return { updatesBySegId: {}, matchedCount: 0, changedCount: 0, missingNumbers: [], mode: "empty" };
  }

  const numberedMatches: Array<{ num: number; text: string }> = [];
  for (const line of rawLines) {
    const m = line.match(NUMBERED_LINE_RE);
    if (!m) continue;
    const num = Number(m[1] || m[2] || m[3]);
    const text = (m[4] || "").trim();
    if (Number.isInteger(num) && num >= 1 && num <= allSegments.length) {
      numberedMatches.push({ num, text });
    }
  }

  const updatesBySegId: Record<number, string> = {};
  let changedCount = 0;

  // Dùng chế độ khớp mã số nếu >= 50% dòng có đánh số hợp lệ
  if (numberedMatches.length >= Math.max(1, Math.floor(rawLines.length * 0.5))) {
    const seenNums = new Set<number>();
    for (const item of numberedMatches) {
      const seg = allSegments[item.num - 1];
      if (!seg) continue;
      seenNums.add(item.num);
      updatesBySegId[seg.id] = item.text;
    }
    for (const [idStr, newText] of Object.entries(updatesBySegId)) {
      const seg = allSegments.find((s) => s.id === Number(idStr));
      if (seg && (seg.text_translated || "").trim() !== newText.trim()) {
        changedCount += 1;
      }
    }
    const missingNumbers: number[] = [];
    for (let i = start; i < end; i += 1) {
      if (!seenNums.has(i + 1)) missingNumbers.push(i + 1);
    }
    return {
      updatesBySegId,
      matchedCount: seenNums.size,
      changedCount,
      missingNumbers,
      mode: "numbered",
    };
  }

  // Dự phòng: dán danh sách dòng thuần không đánh số -> khớp tuần tự vào khúc đang chọn
  const targetCount = end - start;
  const applyLen = Math.min(rawLines.length, targetCount);
  for (let offset = 0; offset < applyLen; offset += 1) {
    const seg = allSegments[start + offset];
    const cleanText = rawLines[offset];
    updatesBySegId[seg.id] = cleanText;
    if ((seg.text_translated || "").trim() !== cleanText.trim()) {
      changedCount += 1;
    }
  }
  const missingNumbers: number[] = [];
  for (let offset = applyLen; offset < targetCount; offset += 1) {
    missingNumbers.push(start + offset + 1);
  }
  return {
    updatesBySegId,
    matchedCount: applyLen,
    changedCount,
    missingNumbers,
    mode: "sequential",
  };
}
