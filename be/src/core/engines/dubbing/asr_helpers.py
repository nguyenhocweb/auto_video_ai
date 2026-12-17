import re
from typing import Any, Dict, List


_CONJUNCTION_SPLIT = re.compile(r"(?:但是|因为|所以|如果|然后|而且|可是|然而|不过)")
_PUNCTUATION_ONLY = re.compile(r"^[\d\.\s\-\:\,\[\]\(\)\<\>\|\/，。！？、；：“”‘’（）~～\•\*\_]+$")


def split_whisper_segment_by_sentences(seg: Any) -> List[Dict[str, Any]]:
    """
    Kỹ thuật VideoLingo Step 3.2: Tách câu theo ngữ nghĩa (Semantic & Clause Splitting).
    Ngắt tại ranh giới dấu câu hoặc liên từ ngữ pháp để giữ câu gọn trọn ý.
    """
    words = getattr(seg, "words", None) or []
    dur = float(seg.end - seg.start)
    txt = seg.text.strip()
    if not txt or _PUNCTUATION_ONLY.fullmatch(txt):
        return []

    if not words or (dur <= 3.5 and len(txt) <= 14):
        return [{"start": round(float(seg.start), 2), "end": round(float(seg.end), 2), "text_origin": txt}]

    sub_segs: List[Dict[str, Any]] = []
    curr_words: List[Any] = []

    for w in words:
        curr_words.append(w)
        w_text = getattr(w, "word", "")
        is_major_punc = bool(re.search(r"[。！？!?；;\n]", w_text))
        is_comma = bool(re.search(r"[，,]", w_text))
        curr_dur = curr_words[-1].end - curr_words[0].start
        curr_txt = "".join([getattr(cw, "word", "") for cw in curr_words]).strip()
        curr_len = len(re.sub(r"[^\w]", "", curr_txt))

        should_split = (
            (is_major_punc and curr_dur >= 1.0)
            or (is_comma and (curr_dur >= 2.5 or curr_len >= 8))
            or (_CONJUNCTION_SPLIT.search(w_text) and curr_dur >= 3.0 and curr_len >= 8)
            or curr_dur >= 5.5
            or curr_len >= 18
        )

        if should_split:
            joined = "".join([getattr(cw, "word", "") for cw in curr_words]).strip()
            if joined and not _PUNCTUATION_ONLY.fullmatch(joined):
                sub_segs.append({
                    "start": round(float(curr_words[0].start), 2),
                    "end": round(float(curr_words[-1].end), 2),
                    "text_origin": joined,
                })
            curr_words = []

    if curr_words:
        joined = "".join([getattr(cw, "word", "") for cw in curr_words]).strip()
        if joined and not _PUNCTUATION_ONLY.fullmatch(joined):
            sub_segs.append({
                "start": round(float(curr_words[0].start), 2),
                "end": round(float(curr_words[-1].end), 2),
                "text_origin": joined,
            })

    return sub_segs if sub_segs else [{"start": round(float(seg.start), 2), "end": round(float(seg.end), 2), "text_origin": txt}]
