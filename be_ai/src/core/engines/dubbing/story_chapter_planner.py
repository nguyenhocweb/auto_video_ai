import json
import logging
import re
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.local_llm_client import LocalLLMClient

logger = logging.getLogger("story_chapter_planner")

_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_TITLE_SUFFIX_RE = re.compile(
    r"([\u4e00-\u9fff]{1,2}(?:总|秘书|小姐|先生|医生|大夫|大师|天师|师父|公公|将军|皇帝|陛下|王爷|夫人|姑娘|公子|哥|姐|叔|伯|爷|村|谷|城|殿|门|派|宫|宗|令|剑|花))"
)
_VOCATIVE_RE = re.compile(r"(?:^|[，,。！？!\s])([小老阿][\u4e00-\u9fff]{1,2}|[\u4e00-\u9fff]{2,3})(?=[，,。！？!])")
_FOLLOWED_ACTION_RE = re.compile(r"(?:^|[，,\s])([小老阿][\u4e00-\u9fff]{1,2}|[\u4e00-\u9fff]{2})(?=(?:在外面|一直|保管|来|啊|呀|你|您))")
_PLACEHOLDER_RE = re.compile(r"(tên tiếng việt|\.\.\.|placeholder|chưa rõ|không xác định)", re.I)

CHAPTER_MAP_PROMPT = (
    "Bạn là Đạo diễn Kịch bản & Biên tập Phim Trung-Việt. Đọc phân cảnh và danh sách cụm từ trong `candidate_terms`. "
    "Nhiệm vụ: (1) Tóm tắt ngắn gọn tình huống cảnh hiện tại trong 1-2 câu tiếng Việt; "
    "(2) Xác định cặp xưng hô tự nhiên chuẩn vai vế cho đúng cảnh này (cấm 'Tôi-Bạn', giữ Bố/Mẹ-Con, Anh-Em, Sếp-Em, Bệ hạ-Vi thần, Mày-Tao khi gắt); "
    "(3) Chuyển âm Hán-Việt chuẩn hoặc dịch nghĩa chuẩn cho MỌI tên người, địa danh, vật phẩm, chức danh CHỈ XUẤT HIỆN TRONG `lines`/`candidate_terms` vào `locked_terms`. "
    "BẮT BUỘC giữ đúng họ & âm Hán-Việt chuẩn (李=Lý, 陈=Trần, 林=Lâm, 王=Vương, 张=Trương, 周=Chu, 顾=Cố, 陆=Lục; 秘书=Thư ký, 公公=Công công, 侯=Hầu, 总=Tổng, 小姐=Tiểu thư). "
    "CẤM TUYỆT ĐỐI giữ chữ Hán, CẤM dịch tên riêng sang tiếng Anh (như Wood-born, Snake Fear, Miss...) hay đổi sang họ khác, CẤM bịa tên không có trong `lines`. "
    "Chỉ trả JSON: {\"summary\": \"...\", \"genre\": \"...\", \"tone\": \"...\", \"pronoun_rules\": \"...\", \"characters\": {\"S0\": \"...\"}, \"locked_terms\": {}}."
)


def extract_candidate_entities(segments: List[Dict[str, Any]], limit: int = 28) -> List[str]:
    """Quét toàn bộ tập thoại bằng CPU (0ms) tìm tên riêng, chức danh, địa danh, vật phẩm cần khóa tên."""
    counts: Counter[str] = Counter()
    stop = {
        "什么东西", "没关系", "怎么回事", "为什么", "不知道", "不可能", "对不起", "谢谢你",
        "大家", "你们", "我们", "他们", "她们", "这里", "那里", "今天", "明天", "昨天",
        "这样吧", "至于吗", "别害怕", "都怪我", "开玩笑", "怎么样", "不行吗", "太好了",
        "休想", "什么", "荒谬", "不错", "厉害", "好的", "可以", "真的", "其实", "本来",
    }
    for seg in segments:
        zh = str(seg.get("text_origin") or "").strip()
        if not zh:
            continue
        for tok in _TITLE_SUFFIX_RE.findall(zh):
            if tok not in stop and len(tok) >= 2:
                counts[tok] += 3
        for tok in _VOCATIVE_RE.findall(zh) + _FOLLOWED_ACTION_RE.findall(zh):
            if tok not in stop and 2 <= len(tok) <= 4 and not any(c in tok for c in "的了吧吗呢着了过啊呀哎喂哦"):
                counts[tok] += 2
    return [term for term, _n in counts.most_common(limit)]


def split_segments_into_chapters(
    segments: List[Dict[str, Any]], target_size: int = 32, max_chapters: int = 10
) -> List[Tuple[int, int]]:
    """Chia toàn bộ video thành các phân cảnh/chương (trả về danh sách khoảng chỉ số [start, end))."""
    n = len(segments)
    if n == 0:
        return []
    if n <= max(20, target_size):
        return [(0, n)]

    eff_target = max(target_size, (n + max_chapters - 1) // max_chapters)
    chapters: List[Tuple[int, int]] = []
    start = 0
    while start < n:
        raw_end = min(n, start + eff_target)
        if raw_end >= n:
            chapters.append((start, n))
            break
        best_split = raw_end
        best_score = -1.0
        for cand in range(max(start + 12, raw_end - 8), min(n, raw_end + 8)):
            prev_end = float(segments[cand - 1].get("end") or 0.0)
            cur_start = float(segments[cand].get("start") or prev_end)
            gap = max(0.0, cur_start - prev_end)
            prev_zh = str(segments[cand - 1].get("text_origin") or "").strip()
            punc_bonus = 1.2 if prev_zh.endswith(("。", "！", "？", "!", "?")) else 0.0
            score = gap + punc_bonus - abs(cand - raw_end) * 0.05
            if score > best_score:
                best_score = score
                best_split = cand
        chapters.append((start, best_split))
        start = best_split
    return chapters


def _clean_locked_terms(raw_terms: Any, allowed_text: str = "") -> Dict[str, str]:
    from src.core.engines.dubbing.english_leak_guard import has_excessive_english

    clean: Dict[str, str] = {}
    if not isinstance(raw_terms, dict):
        return clean
    en_calque_re = re.compile(r"\b(?:miss|mr|mrs|ms|dr|lord|sir|master|snake|wood|born|fear|flower|boss)\b|[A-Za-z]+-[A-Za-z]+", re.I)
    for zh_k, vi_v in raw_terms.items():
        if not isinstance(zh_k, str) or not isinstance(vi_v, str):
            continue
        zk, vv = zh_k.strip(), vi_v.strip()
        if not zk or not vv or not _CJK_RE.search(zk) or _CJK_RE.search(vv) or _PLACEHOLDER_RE.search(vv):
            continue
        if has_excessive_english(vv) or en_calque_re.search(vv):
            continue
        if allowed_text and zk not in allowed_text:
            continue
        if len(zk) <= 12 and len(vv) <= 45:
            clean[zk] = vv
    return clean


def _compact_sample_lines(chapter_segs: List[Dict[str, Any]], max_lines: int = 26) -> List[str]:
    """Rút gọn câu thoại trong chương giữ đủ đầu-giữa-cuối để lọt an toàn trong context 2.5K-3K."""
    if len(chapter_segs) <= max_lines:
        picked = chapter_segs
    else:
        step = len(chapter_segs) / float(max_lines)
        picked = [chapter_segs[min(len(chapter_segs) - 1, int(i * step))] for i in range(max_lines)]
    return [
        f"{str(s.get('speaker_cue') or s.get('speaker_id') or 'S0').split('(')[0].strip()}:{str(s.get('text_origin') or '').strip()}"
        for s in picked
        if str(s.get("text_origin") or "").strip()
    ]


def build_global_story_bible(
    segments: List[Dict[str, Any]],
    video_title: str,
    base_bible: Dict[str, Any],
    top_captions: List[str],
    speakers: Dict[str, Any],
    rag_store: GlossaryRAGStore,
    series_key: Optional[str] = None,
    model: Optional[str] = None,
    base_url: Optional[str] = None,
) -> Dict[str, Any]:
    """Lập GlobalStoryBible bằng Map-Reduce qua tất cả các chương của video."""
    chapters_bounds = split_segments_into_chapters(segments)
    all_candidates = extract_candidate_entities(segments)
    merged = dict(base_bible)
    merged_terms = dict(base_bible.get("locked_terms") or {})
    merged_chars = dict(base_bible.get("characters") or {})
    chapter_metas: List[Dict[str, Any]] = []
    map_ok = False

    for ch_idx, (c_start, c_end) in enumerate(chapters_bounds):
        ch_segs = segments[c_start:c_end]
        ch_joined = "\n".join(str(s.get("text_origin") or "") for s in ch_segs)
        ch_cands = [t for t in all_candidates if t in ch_joined][:14]
        ch_rag = rag_store.retrieve_matching_terms(
            [str(s.get("text_origin") or "") for s in ch_segs],
            genre_id=str(base_bible.get("genre_id") or "all"),
            series_key=series_key,
            extra_locked=merged_terms,
        )
        payload = {
            "title": (video_title or "").strip(),
            "chapter": f"{ch_idx + 1}/{len(chapters_bounds)}",
            "top_captions": top_captions[:3] if ch_idx == 0 else [],
            "speakers": speakers,
            "heuristic_genre": base_bible.get("genre", ""),
            "known_terms": ch_rag,
            "candidate_terms": ch_cands,
            "lines": _compact_sample_lines(ch_segs, max_lines=18),
        }
        try:
            try:
                parsed = LocalLLMClient.chat_json(
                    system_prompt=CHAPTER_MAP_PROMPT,
                    user_prompt="Phân tích phân cảnh sau và xuất JSON chuẩn:\n" + json.dumps(payload, ensure_ascii=False),
                    model=model,
                    base_url=base_url,
                    temperature=0.1,
                    max_tokens=360,
                    timeout=85.0,
                )
            except TimeoutError as tout_err:
                logger.warning(f"Map chapter {ch_idx + 1} timeout lần 1 ({tout_err}); xả slot & thử nén còn 10 câu...")
                LocalLLMClient.unload_model(model_name=model, base_url=base_url)
                compact_payload = {
                    **payload,
                    "candidate_terms": ch_cands[:8],
                    "lines": _compact_sample_lines(ch_segs, max_lines=10),
                }
                parsed = LocalLLMClient.chat_json(
                    system_prompt=CHAPTER_MAP_PROMPT,
                    user_prompt="Phân tích phân cảnh sau và xuất JSON chuẩn:\n" + json.dumps(compact_payload, ensure_ascii=False),
                    model=model,
                    base_url=base_url,
                    temperature=0.1,
                    max_tokens=240,
                    timeout=70.0,
                )
            if isinstance(parsed, dict):
                map_ok = True
                if ch_idx == 0:
                    for k in ("genre", "tone", "pronoun_rules"):
                        v = str(parsed.get(k) or "").strip()
                        if v:
                            merged[k] = v
                if isinstance(parsed.get("characters"), dict):
                    merged_chars.update({str(k): str(v) for k, v in parsed["characters"].items() if v})
                new_terms = _clean_locked_terms(parsed.get("locked_terms"), allowed_text=ch_joined)
                for zk, vv in new_terms.items():
                    merged_terms.setdefault(zk, vv)
                chapter_metas.append(
                    {
                        "chapter_idx": ch_idx,
                        "start_idx": c_start,
                        "end_idx": c_end,
                        "summary": str(parsed.get("summary") or "").strip(),
                        "pronoun_rules": str(parsed.get("pronoun_rules") or merged.get("pronoun_rules") or "").strip(),
                    }
                )
                continue
        except (ConnectionError, ConnectionRefusedError):
            raise
        except Exception as exc:
            logger.warning(f"Map chapter {ch_idx + 1} fallback ({exc}).")

        chapter_metas.append(
            {
                "chapter_idx": ch_idx,
                "start_idx": c_start,
                "end_idx": c_end,
                "summary": "",
                "pronoun_rules": str(merged.get("pronoun_rules") or ""),
            }
        )

    merged["characters"] = merged_chars
    merged["locked_terms"] = merged_terms
    merged["chapters"] = chapter_metas
    merged["global_plot_arc"] = " -> ".join(c["summary"] for c in chapter_metas if c.get("summary"))[:600]
    merged["candidate_entities"] = all_candidates
    if map_ok:
        merged["planner_source"] = "local_llm_map_reduce" if len(chapters_bounds) > 1 else "local_llm"
        if series_key:
            rag_store.save_series_memory(
                series_key=series_key,
                genre=str(merged.get("genre") or ""),
                pronoun_rules=str(merged.get("pronoun_rules") or ""),
                characters=merged_chars,
                locked_terms=merged_terms,
            )
    return merged
