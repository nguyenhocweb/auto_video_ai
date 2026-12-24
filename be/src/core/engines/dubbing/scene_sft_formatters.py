import json
import re
from typing import Any, Dict, List

from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent
from src.core.engines.dubbing.global_consistency_checker import _SYSTEM_CONSISTENCY
from src.core.engines.dubbing.scene_chunker import format_running_summary
from src.core.engines.dubbing.story_chapter_planner import CHAPTER_MAP_PROMPT

_PRONOUN_SWAP_RE = re.compile(r"\b(anh|em|tao|mày|con|cậu|tớ|ông|bà|chú|bác|ngươi|ta)\b", re.I)
_CJK_TOKEN_RE = re.compile(r"[\u4e00-\u9fff]{1,3}")


def estimate_chat_tokens(messages: List[Dict[str, str]]) -> int:
    """Ước lượng an toàn số token Qwen3 BPE (ưu tiên chặn tràn max_seq_len=3072)."""
    total = 16
    for msg in messages:
        txt = str(msg.get("content") or "")
        zh_n = len(re.findall(r"[\u4e00-\u9fff]", txt))
        total += int(zh_n * 1.15 + max(0, len(txt) - zh_n) * 0.45) + 6
    return total


def pick_uniform(items: List[Dict[str, Any]], cap: int) -> List[Dict[str, Any]]:
    """Lấy mẫu rải đều trên toàn mảng để không bỏ sót các cảnh/thể loại phía cuối."""
    if cap <= 0 or not items:
        return []
    if len(items) <= cap:
        return list(items)
    return [items[int(i * len(items) / cap)] for i in range(cap)]


def make_translator_sft_row(
    scene: Dict[str, Any],
    turns: List[Dict[str, Any]],
    start: int,
    end: int,
    plot_arc: str,
    prev_summary: str,
    glossary: Dict[str, str],
) -> Dict[str, Any]:
    prev_vi = [t["vi"] for t in turns[max(0, start - 4) : start] if t.get("vi") and t["vi"] != "[SKIP]"]
    lookahead_zh = [t["zh"] for t in turns[end : end + 3] if t.get("zh")]
    recent_pairs = [(t["zh"], t["vi"]) for t in turns[max(0, start - 3) : start] if t.get("vi") != "[SKIP]"]
    running = format_running_summary(plot_arc, [prev_summary] if prev_summary else [], scene.get("summary", ""), recent_pairs)
    chunk = turns[start:end]
    payload = {
        "scene": {
            "genre": scene["genre"],
            "tone": scene["tone"],
            "pronouns": scene["pronouns"],
            "style": "Khẩu ngữ tự nhiên, súc tích đúng nhịp thoại & vai vế.",
            "plot_context": running,
        },
        "prev_vi": prev_vi[-4:],
        "lookahead_zh_readonly": lookahead_zh[:3],
        "glossary": glossary,
        "items": [
            {
                "id": idx,
                "spk": t["spk"],
                "dur": t["dur"],
                "max_c": max(14, int(round(t["dur"] * 18.0))),
                "zh": t["zh"],
            }
            for idx, t in enumerate(chunk)
        ],
        "output_format": '{"translations": [{"id": 0, "vi": "bản dịch tự nhiên <= max_c ký tự"}]}',
    }
    ans = {"translations": [{"id": idx, "vi": t["vi"]} for idx, t in enumerate(chunk)]}
    return {
        "messages": [
            {"role": "system", "content": ScriptTranslatorAgent.SYSTEM_PROMPT},
            {"role": "user", "content": "Dịch đúng các phần tử trong `items` theo `output_format`:\n" + json.dumps(payload, ensure_ascii=False)},
            {"role": "assistant", "content": json.dumps(ans, ensure_ascii=False)},
        ]
    }


def make_planner_sft_row(scene: Dict[str, Any], turns_slice: List[Dict[str, Any]]) -> Dict[str, Any]:
    joined = "\n".join(t["zh"] for t in turns_slice)
    locked = {k: v for k, v in (scene.get("locked_terms") or {}).items() if k in joined}
    cands = [c for c in (scene.get("candidate_terms") or []) if c in joined][:12]
    payload = {
        "chapter": 1,
        "title": f"Cảnh {scene['genre']}",
        "candidate_terms": cands,
        "lines": [{"id": i, "spk": t["spk"], "zh": t["zh"]} for i, t in enumerate(turns_slice[:14])],
    }
    ans = {
        "summary": scene.get("summary") or f"Phân cảnh {scene['genre']}",
        "genre": scene["genre"],
        "tone": scene["tone"],
        "pronoun_rules": scene["pronouns"],
        "characters": {t["spk"].split(" ")[0]: t["spk"] for t in turns_slice[:4]},
        "locked_terms": locked,
    }
    return {
        "messages": [
            {"role": "system", "content": CHAPTER_MAP_PROMPT},
            {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
            {"role": "assistant", "content": json.dumps(ans, ensure_ascii=False)},
        ]
    }


def make_consistency_repair_row(scene: Dict[str, Any], turns: List[Dict[str, Any]], idx: int, bad_text: str) -> Dict[str, Any]:
    t = turns[idx]
    prev_vi = [x["vi"] for x in turns[max(0, idx - 2) : idx] if x.get("vi") != "[SKIP]"]
    locked = {k: v for k, v in (scene.get("locked_terms") or {}).items() if k in t["zh"]}
    payload = {
        "genre": scene["genre"],
        "pronouns": scene["pronouns"],
        "locked_terms": locked,
        "items": [{"id": 0, "zh": t["zh"], "draft_vi": bad_text, "spk": t["spk"], "prev_vi": prev_vi, "required_terms": locked}],
    }
    return {
        "messages": [
            {"role": "system", "content": _SYSTEM_CONSISTENCY},
            {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
            {"role": "assistant", "content": json.dumps({"fixes": [{"id": 0, "vi": t["vi"]}]}, ensure_ascii=False)},
        ]
    }


def synthesize_context_rejections(turn: Dict[str, Any], locked_terms: Dict[str, str]) -> List[str]:
    """Sinh các mẫu lỗi đặc trưng (rớt 'tôi-bạn', trôi tên riêng, cắt cụt mệnh đề, sót Hán/Anh)."""
    vi = str(turn.get("vi") or "").strip()
    zh = str(turn.get("zh") or "").strip()
    if not vi or vi == "[SKIP]":
        return ["Hãy nhấn theo dõi và đăng ký kênh ngay hôm nay nhé!"]
    rejects: List[str] = []
    if turn.get("bad_vi") and turn["bad_vi"] != vi:
        rejects.append(str(turn["bad_vi"]).strip())

    swapped = _PRONOUN_SWAP_RE.sub(
        lambda m: "bạn" if m.group(1).lower() in ("em", "anh", "mày", "cậu", "ông", "chú", "bác", "ngươi") else "tôi",
        vi,
        count=2,
    )
    if swapped != vi:
        rejects.append(swapped)

    for zk, vv in locked_terms.items():
        if zk in zh and vv.lower() in vi.lower():
            rejects.append(re.sub(re.escape(vv), zk, vi, count=1, flags=re.I))
            break

    words = vi.split()
    if len(words) >= 6:
        cut_vi = " ".join(words[: max(2, len(words) // 2)]).rstrip(",.;!?") + ", nếu."
        if cut_vi != vi:
            rejects.append(cut_vi)

    m_cjk = _CJK_TOKEN_RE.search(zh)
    if m_cjk:
        rejects.append(f"{vi} {m_cjk.group(0)} please!")
    return list(dict.fromkeys(r for r in rejects if r and r != vi))
