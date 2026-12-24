import re
from typing import Any, Dict, List, Optional

from src.core.engines.dubbing.hallucination_filter import is_cta_or_metadata_noise
from src.core.utils.text_sanitizer import clean_subtitle_text, is_ai_boilerplate, is_length_hallucination

_HANZI_RE = re.compile(r"[\u4e00-\u9fff]")


def sanitize_translated_line(
    raw_val: str,
    zh_ref: str,
    matched_terms: Optional[Dict[str, str]] = None,
    reject_hanzi_leak: bool = True,
) -> str:
    """Làm sạch câu dịch; TỪ CHỐI câu còn sót chữ Hán hoặc lạm dụng [SKIP] trên câu thoại thật."""
    val = str(raw_val or "").strip()
    if not val:
        return ""
    if re.search(r"\[\s*SKIP\s*\]", val, re.I) or val.upper() == "SKIP":
        hanzi_cnt = len(_HANZI_RE.findall(str(zh_ref or "")))
        if hanzi_cnt >= 4 and not is_cta_or_metadata_noise(str(zh_ref or "")):
            return ""
        return "[SKIP]"

    if matched_terms and _HANZI_RE.search(val):
        for zh_k in sorted(matched_terms.keys(), key=len, reverse=True):
            vi_v = matched_terms[zh_k]
            if zh_k and zh_k in val and vi_v:
                val = val.replace(zh_k, f" {vi_v} ")

    remaining_hanzi = _HANZI_RE.findall(val)
    if remaining_hanzi:
        if reject_hanzi_leak or len(remaining_hanzi) >= 2:
            return ""
        val = _HANZI_RE.sub("", val)

    cleaned = clean_subtitle_text(val)
    cleaned = re.sub(r"\s+([,.!?;:])", r"\1", re.sub(r"\s+", " ", cleaned)).strip()
    if not cleaned:
        return ""
    if not reject_hanzi_leak and len(remaining_hanzi) == 1 and len(cleaned.split()) < 4:
        return ""
    if not is_ai_boilerplate(cleaned) and not is_length_hallucination(zh_ref, cleaned):
        return cleaned
    return ""


def _extract_candidates(raw_obj: Any) -> Optional[List[Any]]:
    if isinstance(raw_obj, dict):
        candidates = (
            raw_obj.get("translations")
            or raw_obj.get("items")
            or raw_obj.get("lines")
            or raw_obj.get("results")
        )
        if candidates is None and ("vi" in raw_obj or "text" in raw_obj):
            return [raw_obj]
        if candidates is None and raw_obj and all(str(k).isdigit() for k in raw_obj.keys()):
            return [{"id": int(k), "vi": v} for k, v in raw_obj.items()]
        return candidates if isinstance(candidates, list) else None
    if isinstance(raw_obj, list):
        return raw_obj
    return None


def parse_batch_response(
    raw_obj: Any,
    items: List[Dict[str, Any]],
    matched_terms: Optional[Dict[str, str]] = None,
    reject_hanzi_leak: bool = True,
) -> Dict[int, str]:
    """Chuẩn hóa JSON batch & chống lệch chỉ số 0-based vs 1-based gây ghi đè câu kế tiếp."""
    candidates = _extract_candidates(raw_obj)
    if not candidates or not items:
        return {}

    item_ids = [int(it["id"]) for it in items]
    zh_by_id = {int(it["id"]): str(it["zh"]) for it in items}

    raw_entry_ids: List[Optional[int]] = []
    for entry in candidates:
        if not isinstance(entry, dict):
            raw_entry_ids.append(None)
            continue
        try:
            raw_entry_ids.append(int(entry.get("id")))
        except (TypeError, ValueError):
            raw_entry_ids.append(None)

    # Phát hiện model đánh số 0..N-1 trong khi item_ids là 1..N (hoặc offset khác) -> map theo vị trí
    force_positional = (
        len(candidates) == len(item_ids)
        and all(cid is not None for cid in raw_entry_ids)
        and raw_entry_ids == list(range(len(item_ids)))
        and raw_entry_ids != item_ids
    )

    parsed: Dict[int, str] = {}
    for pos_idx, entry in enumerate(candidates):
        if not isinstance(entry, dict):
            continue
        cand_id = raw_entry_ids[pos_idx]
        if force_positional:
            line_id = item_ids[pos_idx]
        elif cand_id is not None and cand_id in zh_by_id:
            line_id = cand_id
        elif (
            cand_id is not None
            and 0 <= cand_id < len(item_ids)
            and len(candidates) == len(item_ids)
        ):
            line_id = item_ids[cand_id]
        elif pos_idx < len(item_ids) and len(candidates) == len(item_ids):
            line_id = item_ids[pos_idx]
        else:
            continue

        val = str(entry.get("vi") or entry.get("text") or "")
        cleaned = sanitize_translated_line(
            val, zh_by_id[line_id], matched_terms, reject_hanzi_leak=reject_hanzi_leak
        )
        if cleaned:
            parsed[line_id] = cleaned
    return parsed


def translate_single_plain_fallback(
    item: Dict[str, Any],
    scene_bible: Dict[str, Any],
    prev_lines: List[str],
    matched_terms: Dict[str, str],
    model: Optional[str],
    base_url: Optional[str],
) -> Dict[int, str]:
    """Dự phòng khi batch bị sót Hán tự / vỡ JSON: dịch 1 câu thuần tiếng Việt, tối đa 2 lượt."""
    from src.core.engines.dubbing.local_llm_client import LocalLLMClient

    zh_ref, line_id = str(item.get("zh") or "").strip(), int(item["id"])
    if not zh_ref:
        return {}
    for attempt in range(3):
        strict_note = "TUYỆT ĐỐI KHÔNG VIẾT CHỮ HÁN, DỊCH TRỌN VẸN 100% TIẾNG VIỆT! " if attempt >= 1 else ""
        prompt = (
            f"{strict_note}Bối cảnh: {scene_bible.get('genre', '')} | Xưng hô: {scene_bible.get('pronoun_rules', '')}\n"
            f"Câu trước: {prev_lines[-2:]} | Từ điển bắt buộc: {matched_terms}\n"
            f"Dịch khẩu ngữ tiếng Việt trọn nghĩa (<= {item.get('max_c', 50)} ký tự), CHỈ 1 dòng, KHÔNG JSON:\n{zh_ref}"
        )
        try:
            raw = LocalLLMClient.chat_completion(
                system_prompt="Bạn là biên kịch Vietsub bản ngữ. Chỉ trả đúng 1 dòng tiếng Việt trọn vẹn 100%, không lẫn chữ Hán.",
                user_prompt=prompt,
                model=model,
                base_url=base_url,
                temperature=0.1 if attempt == 0 else (0.25 if attempt == 1 else 0.4),
                max_tokens=240,
                json_mode=False,
                timeout=40.0,
            )
        except (ConnectionError, ConnectionRefusedError):
            raise
        except Exception:
            return {}

        cleaned_raw = LocalLLMClient.strip_thinking_tags(raw)
        if '"vi"' in cleaned_raw or '"translations"' in cleaned_raw:
            try:
                rescued = parse_batch_response(
                    LocalLLMClient.extract_json_payload(cleaned_raw), [item], matched_terms=matched_terms
                )
                if rescued:
                    return rescued
            except Exception:
                pass
        for cand_line in cleaned_raw.splitlines():
            stripped = re.sub(r"^(?:vi|dịch|bản\s*dịch|kịch\s*bản|trả\s*lời|translation)\s*:\s*", "", cand_line.strip(), flags=re.I)
            stripped = stripped.strip().strip('"').strip("'").strip("`")
            if not stripped or stripped.startswith("```"):
                continue
            cleaned = sanitize_translated_line(stripped, zh_ref, matched_terms, reject_hanzi_leak=(attempt < 2))
            if cleaned:
                return {line_id: cleaned}
    return {}

