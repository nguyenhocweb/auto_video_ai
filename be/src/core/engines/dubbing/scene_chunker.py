import re
from typing import Any, Dict, List, Optional, Tuple

_TERMINAL_PUNC_RE = re.compile(r"[。！？!?；;]$")
_CONJ_HEAD_RE = re.compile(r"^(?:但是|但|可是|不过|然而|所以|因此|于是|而且|并且|却|否则|就|才|那就)")
_OPEN_CLAUSE_TAIL_RE = re.compile(
    r"(?:虽然|尽管|如果|要是|因为|既然|只要|只有|不仅|哪怕|就算|不管|无论|否则|的|着|地|了|,|，|、)$"
)


def _needs_stay_with_next(seg_cur: Dict[str, Any], seg_next: Dict[str, Any]) -> bool:
    """Giữ chung batch nếu câu hiện tại chưa khép mệnh đề, cùng `clause_group_id` hoặc cặp liên từ nhân-quả."""
    cg_cur = seg_cur.get("clause_group_id")
    if cg_cur is not None and cg_cur == seg_next.get("clause_group_id"):
        return True
    zh_cur = str(seg_cur.get("text_origin") or "").strip()
    zh_next = str(seg_next.get("text_origin") or "").strip()
    if not zh_cur or not zh_next:
        return False
    if _CONJ_HEAD_RE.search(zh_next):
        return True
    if not _TERMINAL_PUNC_RE.search(zh_cur):
        if _OPEN_CLAUSE_TAIL_RE.search(zh_cur):
            return True
        gap = max(0.0, float(seg_next.get("start") or 0.0) - float(seg_cur.get("end") or 0.0))
        if gap <= 0.65:
            return True
    return False


def build_dynamic_scene_batches(
    segments: List[Dict[str, Any]],
    chapters: Optional[List[Dict[str, Any]]] = None,
    min_batch: int = 4,
    target_batch: int = 6,
    max_batch: int = 8,
) -> List[Tuple[int, int, Dict[str, Any]]]:
    """
    Chia mảng thoại thành các batch bám sát ranh giới chương/phân cảnh & mệnh đề tự nhiên:
    - Không bao giờ cắt xuyên qua hai chương khác nhau.
    - Tránh cắt đôi các cặp liên từ (`虽然...但是...`, `因为...所以...`).
    Trả về list các tuple (start_idx, end_idx, chapter_meta).
    """
    total = len(segments)
    if total == 0:
        return []

    norm_chapters = chapters or [{"chapter_idx": 0, "start_idx": 0, "end_idx": total, "summary": "", "pronoun_rules": ""}]
    if max_batch <= 1:
        ch0 = norm_chapters[0]
        return [(i, i + 1, ch0) for i in range(total)]

    batches: List[Tuple[int, int, Dict[str, Any]]] = []

    for ch in norm_chapters:
        c_start = max(0, int(ch.get("start_idx", 0)))
        c_end = min(total, int(ch.get("end_idx", total)))
        pos = c_start
        while pos < c_end:
            ideal_end = min(c_end, pos + target_batch)
            if ideal_end >= c_end:
                batches.append((pos, c_end, ch))
                break

            cut = ideal_end
            # Nếu điểm cắt hiện tại lỡ xé đôi mệnh đề, nới nhẹ tới max_batch hoặc lùi tối thiểu min_batch
            if _needs_stay_with_next(segments[cut - 1], segments[cut]):
                extended = False
                for probe in range(cut + 1, min(c_end, pos + max_batch) + 1):
                    if probe >= c_end or not _needs_stay_with_next(segments[probe - 1], segments[probe]):
                        cut = probe
                        extended = True
                        break
                if not extended:
                    for probe in range(cut - 1, max(pos + min_batch, pos + 2) - 1, -1):
                        if not _needs_stay_with_next(segments[probe - 1], segments[probe]):
                            cut = probe
                            break

            batches.append((pos, cut, ch))
            pos = cut
    return batches


def format_running_summary(
    global_plot_arc: str,
    prev_chapters_summaries: List[str],
    current_chapter_summary: str,
    recent_pairs: List[Tuple[str, str]],
) -> str:
    """Tạo tóm tắt cốt truyện lũy tiến súc tích (< 320 ký tự) truyền cho Translator mỗi batch."""
    parts: List[str] = []
    if prev_chapters_summaries:
        parts.append("Diễn biến trước: " + " | ".join(s for s in prev_chapters_summaries[-2:] if s))
    elif global_plot_arc:
        parts.append("Mạch truyện: " + global_plot_arc[:160])
    if current_chapter_summary:
        parts.append("Cảnh hiện tại: " + current_chapter_summary[:160])
    if recent_pairs and not current_chapter_summary:
        tail = "; ".join(vi for _zh, vi in recent_pairs[-3:] if vi)
        if tail:
            parts.append("Vừa nói: " + tail[:140])
    return " | ".join(parts)[:360]
