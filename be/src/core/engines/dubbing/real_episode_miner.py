import collections
import difflib
import json
import re
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

from src.core.config import settings
from src.core.engines.dubbing.episode_eval_harness import EpisodeEvalHarness
from src.core.engines.dubbing.eval_harness import VietsubEvalHarness, is_clean_bilingual_pair
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.story_chapter_planner import extract_candidate_entities

_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_NORM_PUNC_RE = re.compile(r"[\s，。！？、；：“”‘’（）\[\],.!?;:\"'~\-]+")
_SRT_BLOCK_RE = re.compile(
    r"\d+\s*\n(\d{2}:\d{2}:\d{2}[,\.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,\.]\d{3})[^\n]*\n([\s\S]*?)(?=\n\s*\n|\Z)"
)


def _norm_zh(text: str) -> str:
    return _NORM_PUNC_RE.sub("", (text or "").strip())


def _ts_to_sec(ts: str) -> float:
    h, m, s = ts.replace(",", ".").split(":")
    return int(h) * 3600.0 + int(m) * 60.0 + float(s)


def _is_near_eval_leak(zh: str, forbidden_exact: set[str], forbidden_norm: List[str]) -> bool:
    raw = (zh or "").strip()
    if not raw or raw in forbidden_exact:
        return True
    nz = _norm_zh(raw)
    if not nz or nz in forbidden_norm:
        return True
    for ref in forbidden_norm:
        if abs(len(nz) - len(ref)) <= 3 and difflib.SequenceMatcher(None, nz, ref).ratio() >= 0.90:
            return True
    return False


class RealEpisodeMiner:
    """
    Khai thác & làm sạch hội thoại song ngữ thành các phân cảnh (Scene Windows 8-18 câu):
    - Đọc đa nguồn: natural_dialogue_corpus, advanced_training_corpus, golden non-heldout,
      sft_from_real_tasks, và file .srt/.ass/.json ngoài (nếu có).
    - Khử trùng fuzzy (0.985) & chặn rò rỉ 100% trước mọi câu trong heldout_eval_30 và eval_full_episodes_5.
    """

    @classmethod
    def build_forbidden_eval_sets(cls, store: Optional[GlossaryRAGStore] = None) -> Tuple[set[str], List[str]]:
        rag = store or GlossaryRAGStore()
        forbidden: set[str] = set()
        ho_path = settings.STORAGE_DIR / "dubbing_training" / "heldout_eval_30.json"
        if ho_path.exists():
            items = json.loads(ho_path.read_text(encoding="utf-8")).get("items") or []
            forbidden.update(str(it.get("zh") or "").strip() for it in items if it.get("zh"))
        else:
            grouped: Dict[str, List[Dict[str, Any]]] = {}
            for it in VietsubEvalHarness.load_golden_set():
                grouped.setdefault(str(it.get("category") or "daily_comedy"), []).append(it)
            for cat_items in grouped.values():
                for it in cat_items[-6:]:
                    forbidden.add(str(it.get("zh") or "").strip())

        ep_path = rag.knowledge_dir / "eval_full_episodes_5.json"
        if ep_path.exists():
            for ep in EpisodeEvalHarness.load_episodes(ep_path):
                for t in ep.get("turns") or []:
                    if t.get("zh"):
                        forbidden.add(str(t["zh"]).strip())
        norm_list = sorted({_norm_zh(x) for x in forbidden if _norm_zh(x)})
        return forbidden, norm_list

    @classmethod
    def _parse_srt_bilingual(cls, path: Path) -> List[Dict[str, Any]]:
        text = path.read_text(encoding="utf-8", errors="ignore").replace("\r\n", "\n")
        turns: List[Dict[str, Any]] = []
        for s_ts, e_ts, body in _SRT_BLOCK_RE.findall(text):
            lines = [re.sub(r"<[^>]+>", "", ln).strip() for ln in body.split("\n") if ln.strip()]
            if len(lines) == 1 and "|||" in lines[0]:
                lines = [p.strip() for p in lines[0].split("|||", 1)]
            zh_parts = [ln for ln in lines if _CJK_RE.search(ln)]
            vi_parts = [ln for ln in lines if not _CJK_RE.search(ln)]
            if zh_parts and vi_parts:
                dur = max(0.8, round(_ts_to_sec(e_ts) - _ts_to_sec(s_ts), 2))
                turns.append({"spk": "S0", "dur": dur, "zh": " ".join(zh_parts), "vi": " ".join(vi_parts)})
        return turns

    @classmethod
    def _ingest_external_files(cls, files: Sequence[Path], store: GlossaryRAGStore) -> List[Dict[str, Any]]:
        scenes: List[Dict[str, Any]] = []
        for fp in files:
            if not fp.exists():
                continue
            suf = fp.suffix.lower()
            if suf == ".json":
                data = json.loads(fp.read_text(encoding="utf-8"))
                raw_scenes = data.get("scenes") if isinstance(data, dict) else None
                if isinstance(raw_scenes, list):
                    scenes.extend(raw_scenes)
                elif isinstance(data, list) or (isinstance(data, dict) and isinstance(data.get("items"), list)):
                    items = data if isinstance(data, list) else data["items"]
                    scenes.append({"id": fp.stem, "genre_id": "daily_comedy", "turns": items})
            elif suf in (".srt", ".ass"):
                turns = cls._parse_srt_bilingual(fp)
                if len(turns) >= 4:
                    h = store.detect_genre_heuristic([t["zh"] for t in turns], title=fp.stem)
                    scenes.append({"id": fp.stem, "genre_id": h["genre_id"], "genre": h["genre_name"], "pronouns": h["pronouns"], "turns": turns})
        return scenes

    @classmethod
    def _clean_scene_turns(
        cls,
        raw_turns: Iterable[Dict[str, Any]],
        forbidden_exact: set[str],
        forbidden_norm: List[str],
        seen_norms: List[str],
    ) -> List[Dict[str, Any]]:
        cleaned: List[Dict[str, Any]] = []
        for it in raw_turns:
            zh = str(it.get("zh") or it.get("text_origin") or "").strip()
            vi = str(it.get("vi") or it.get("gold_vi") or it.get("text_translated") or "").strip()
            if not zh or not vi:
                continue
            if _is_near_eval_leak(zh, forbidden_exact, forbidden_norm):
                continue
            if vi != "[SKIP]" and not is_clean_bilingual_pair(zh, vi):
                continue
            nz = _norm_zh(zh)
            if any(abs(len(nz) - len(old)) <= 1 and difflib.SequenceMatcher(None, nz, old).ratio() >= 0.985 for old in seen_norms):
                continue
            seen_norms.append(nz)
            cleaned.append(
                {
                    "spk": str(it.get("spk") or it.get("speaker_cue") or "S0"),
                    "dur": max(0.8, round(float(it.get("dur") or it.get("duration") or 1.9), 2)),
                    "zh": zh,
                    "vi": vi,
                    "bad_vi": str(it.get("bad_vi") or "").strip(),
                    "expect_skip": bool(it.get("expect_skip") or vi == "[SKIP]"),
                }
            )
        return cleaned

    @classmethod
    def _rescue_real_task_turns(cls, real_path: Path) -> Dict[str, List[Dict[str, Any]]]:
        by_genre: Dict[str, List[Dict[str, Any]]] = {}
        if not real_path.exists():
            return by_genre
        raw_rows, vi_freq = [], collections.Counter()
        for ln in real_path.read_text(encoding="utf-8").splitlines():
            if not ln.strip():
                continue
            row = json.loads(ln)
            u, a = json.loads(row["messages"][1]["content"]), json.loads(row["messages"][2]["content"])
            g_name = str((u.get("scene") or {}).get("genre") or "Đời thường / Phim ngắn")
            for ui, ai in zip(u.get("items") or [], a.get("translations") or []):
                zh, vi = str(ui.get("zh") or "").strip(), str(ai.get("vi") or "").strip()
                if is_clean_bilingual_pair(zh, vi):
                    vi_freq[vi] += 1
                    raw_rows.append((g_name, str(ui.get("spk") or "S0"), float(ui.get("dur") or 2.0), zh, vi))
        for g_name, spk, dur, zh, vi in raw_rows:
            if vi_freq[vi] <= 1:
                by_genre.setdefault(g_name, []).append({"spk": spk, "dur": dur, "zh": zh, "vi": vi})
        return by_genre

    @classmethod
    def mine_cohesive_scenes(
        cls,
        extra_files: Optional[Sequence[Path]] = None,
        real_sft_path: Optional[Path] = None,
        store: Optional[GlossaryRAGStore] = None,
        window_size: int = 14,
    ) -> Dict[str, Any]:
        """Gom & chuẩn hóa toàn bộ ngữ liệu thành các Scene Windows 8-18 câu kèm entity & summary."""
        rag = store or GlossaryRAGStore()
        specs = rag.load_knowledge_specs()
        genres_by_id = {g["id"]: g for g in (specs.get("genre_rules", {}).get("genres") or [])}
        forbidden_exact, forbidden_norm = cls.build_forbidden_eval_sets(rag)
        seen_norms: List[str] = []
        raw_bundles: List[Dict[str, Any]] = []

        for corpus_name in ("natural_dialogue_corpus.json", "real_channels_corpus.json"):
            c_path = rag.knowledge_dir / corpus_name
            if c_path.exists():
                raw_bundles.extend(json.loads(c_path.read_text(encoding="utf-8")).get("scenes") or [])

        adv_path = rag.knowledge_dir / "advanced_training_corpus.json"
        if adv_path.exists():
            by_cat: Dict[str, List[Dict[str, Any]]] = {}
            for it in json.loads(adv_path.read_text(encoding="utf-8")).get("items") or []:
                by_cat.setdefault(str(it.get("genre_id") or it.get("category") or "daily_comedy"), []).append(it)
            for gid, items in by_cat.items():
                raw_bundles.append({"id": f"adv_{gid}", "genre_id": gid, "turns": items})

        gold_by_cat: Dict[str, List[Dict[str, Any]]] = {}
        for it in VietsubEvalHarness.load_golden_set():
            gold_by_cat.setdefault(str(it.get("genre_id") or it.get("category") or "daily_comedy"), []).append(it)
        for gid, items in gold_by_cat.items():
            raw_bundles.append({"id": f"gold_{gid}", "genre_id": gid, "turns": items})

        real_file = real_sft_path or (settings.STORAGE_DIR / "dubbing_training" / "sft_from_real_tasks.jsonl")
        for g_name, items in cls._rescue_real_task_turns(real_file).items():
            raw_bundles.append({"id": f"real_{len(raw_bundles)}", "genre_id": "daily_comedy", "genre": g_name, "turns": items})

        if extra_files:
            raw_bundles.extend(cls._ingest_external_files(extra_files, rag))

        mined_scenes: List[Dict[str, Any]] = []
        for bundle in raw_bundles:
            cleaned = cls._clean_scene_turns(bundle.get("turns") or [], forbidden_exact, forbidden_norm, seen_norms)
            if len(cleaned) < 2:
                continue
            gid = str(bundle.get("genre_id") or "daily_comedy")
            g_meta = genres_by_id.get(gid, {})
            g_name = str(bundle.get("genre") or g_meta.get("name") or "Đời thường / Phim ngắn")
            pronouns = str(bundle.get("pronouns") or g_meta.get("pronouns") or "Linh hoạt theo vai vế, cấm Tôi-Bạn")
            chunks = [cleaned[i : i + window_size] for i in range(0, len(cleaned), window_size)]
            if len(chunks) >= 2 and len(chunks[-1]) < 6:
                chunks[-2].extend(chunks[-1])
                chunks.pop()

            for w_idx, win_turns in enumerate(chunks):
                segs = [{"text_origin": t["zh"], "speaker_id": t["spk"]} for t in win_turns]
                zh_lines = [t["zh"] for t in win_turns]
                rag_terms = rag.retrieve_matching_terms(zh_lines, genre_id=gid)
                cands = extract_candidate_entities(segs, limit=12)
                lead_vi = "; ".join(t["vi"] for t in win_turns[:3] if t["vi"] != "[SKIP]")
                summary = f"Phân cảnh {g_name}: {lead_vi[:170]}" if lead_vi else f"Phân cảnh {g_name}"
                mined_scenes.append(
                    {
                        "scene_id": f"{bundle.get('id', 'sc')}_w{w_idx}",
                        "genre_id": gid,
                        "genre": g_name,
                        "tone": "Tự nhiên, đúng nhịp thoại & cảm xúc cảnh",
                        "pronouns": pronouns,
                        "summary": summary,
                        "candidate_terms": [c for c in cands if c in "\n".join(zh_lines)],
                        "locked_terms": {k: v for k, v in rag_terms.items() if k in "\n".join(zh_lines)},
                        "turns": win_turns,
                    }
                )
        return {
            "scenes": mined_scenes,
            "scenes_count": len(mined_scenes),
            "turns_count": sum(len(s["turns"]) for s in mined_scenes),
            "forbidden_eval_count": len(forbidden_exact),
        }
