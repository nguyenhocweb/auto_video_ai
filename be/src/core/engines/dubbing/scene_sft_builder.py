import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.core.config import settings
from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.real_episode_miner import RealEpisodeMiner, _is_near_eval_leak
from src.core.engines.dubbing.scene_sft_formatters import (
    estimate_chat_tokens,
    make_consistency_repair_row,
    make_planner_sft_row,
    make_translator_sft_row,
    pick_uniform,
    synthesize_context_rejections,
)


class SceneSFTBuilder:
    """
    Bộ đóng gói Dataset SFT Scene-Level & Context-Aware DPO cho Kaggle/Colab QLoRA Qwen3-4B:
    - Sinh `train_scene_sft_3k.jsonl` (mọi mẫu <= 2800 tokens, chuẩn 4 pha Biên tập viên).
    - Sinh `train_context_dpo_2k.jsonl` (lỗi xưng hô/trôi tên/cụt câu + feedback người dùng).
    """

    @classmethod
    def _build_stitched_multi_chapter_scenes(cls, scenes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        by_genre: Dict[str, List[Dict[str, Any]]] = {}
        for sc in scenes:
            by_genre.setdefault(sc["genre_id"], []).append(sc)
        stitched: List[Dict[str, Any]] = []
        for gid, grp in by_genre.items():
            for i in range(0, len(grp) - 1):
                a, b = grp[i], grp[i + 1]
                combined_turns = (a["turns"][-7:] + b["turns"][:8])[:15]
                if len(combined_turns) < 8:
                    continue
                merged_terms = dict(a.get("locked_terms") or {})
                merged_terms.update(b.get("locked_terms") or {})
                stitched.append(
                    {
                        "scene_id": f"stitch_{gid}_{i}",
                        "genre_id": gid,
                        "genre": a["genre"],
                        "tone": a["tone"],
                        "pronouns": a["pronouns"],
                        "summary": f"{b['summary']} (tiếp mạch: {a['summary'][:90]})",
                        "candidate_terms": list(dict.fromkeys((a.get("candidate_terms") or []) + (b.get("candidate_terms") or []))),
                        "locked_terms": merged_terms,
                        "turns": combined_turns,
                    }
                )
        return stitched

    @classmethod
    def _load_human_feedback(cls, forbidden_exact: set[str], forbidden_norm: List[str]) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        fb_path = settings.STORAGE_DIR / "dubbing_training" / "human_feedback_dpo.jsonl"
        if not fb_path.exists():
            return [], []
        sft_rows, dpo_rows = [], []
        for ln in fb_path.read_text(encoding="utf-8").splitlines():
            if not ln.strip():
                continue
            row = json.loads(ln)
            zh = str(row.get("zh") or "").strip()
            if _is_near_eval_leak(zh, forbidden_exact, forbidden_norm):
                continue
            dpo_rows.extend([{"prompt": row["prompt"], "chosen": row["chosen"], "rejected": row["rejected"]}] * 4)
            sft_rows.extend([{"messages": [{"role": "system", "content": ScriptTranslatorAgent.SYSTEM_PROMPT}, {"role": "user", "content": row["prompt"]}, {"role": "assistant", "content": row["chosen"]}]}] * 3)
        return sft_rows, dpo_rows

    @classmethod
    def build_scene_datasets(
        cls,
        output_dir: Optional[Path] = None,
        extra_files: Optional[List[Path]] = None,
        real_sft_path: Optional[Path] = None,
        max_tokens: int = 2800,
    ) -> Dict[str, Any]:
        out_dir = output_dir or (settings.STORAGE_DIR / "dubbing_training")
        out_dir.mkdir(parents=True, exist_ok=True)
        rag = GlossaryRAGStore()
        mined = RealEpisodeMiner.mine_cohesive_scenes(extra_files=extra_files, real_sft_path=real_sft_path, store=rag)
        base_scenes = list(mined["scenes"])
        all_scenes = base_scenes + cls._build_stitched_multi_chapter_scenes(base_scenes)
        forb_exact, forb_norm = RealEpisodeMiner.build_forbidden_eval_sets(rag)

        planner_rows, trans_rows, repair_rows, dpo_rows = [], [], [], []
        seen_sft_keys: set[str] = set()

        def _add_sft(bucket: List[Dict[str, Any]], row: Dict[str, Any]) -> None:
            if estimate_chat_tokens(row["messages"]) > max_tokens:
                return
            key = row["messages"][1]["content"] + "||" + row["messages"][2]["content"]
            if key not in seen_sft_keys:
                seen_sft_keys.add(key)
                bucket.append(row)

        for sc in all_scenes:
            turns = sc["turns"]
            _add_sft(planner_rows, make_planner_sft_row(sc, turns))
            if len(turns) >= 10:
                _add_sft(planner_rows, make_planner_sft_row(sc, turns[len(turns) // 2 :]))
            arc = f"{sc['genre']}: {sc['summary'][:120]}"
            for batch_sz, stride in ((6, 2), (8, 3), (4, 2)):
                for start in range(0, len(turns), stride):
                    end = min(len(turns), start + batch_sz)
                    if end - start < 2:
                        continue
                    gl = rag.retrieve_matching_terms([t["zh"] for t in turns[start:end]], genre_id=sc["genre_id"], extra_locked=sc.get("locked_terms"))
                    prev_sum = sc["summary"][:120] if start > 0 else ""
                    _add_sft(trans_rows, make_translator_sft_row(sc, turns, start, end, arc, prev_sum, gl))

            for idx, t in enumerate(turns):
                prev_vi = [x["vi"] for x in turns[max(0, idx - 2) : idx] if x.get("vi") != "[SKIP]"]
                look_zh = [x["zh"] for x in turns[idx + 1 : idx + 3] if x.get("zh")]
                gl_one = rag.retrieve_matching_terms([t["zh"]], genre_id=sc["genre_id"], extra_locked=sc.get("locked_terms"))
                if t.get("expect_skip") or len(t["zh"]) >= 12:
                    _add_sft(trans_rows, make_translator_sft_row(sc, turns, idx, idx + 1, arc, "", gl_one))
                for bad_cand in synthesize_context_rejections(t, sc.get("locked_terms") or {}):
                    if bad_cand != t["vi"] and not t.get("expect_skip"):
                        _add_sft(repair_rows, make_consistency_repair_row(sc, turns, idx, bad_cand))
                    p_obj = {
                        "scene": {"genre": sc["genre"], "pronouns": sc["pronouns"], "plot_context": sc["summary"][:140]},
                        "prev_vi": prev_vi,
                        "lookahead_zh_readonly": look_zh,
                        "glossary": gl_one,
                        "items": [{"id": 0, "spk": t["spk"], "dur": t["dur"], "max_c": max(14, int(t["dur"] * 18)), "zh": t["zh"]}],
                    }
                    dpo_rows.append(
                        {
                            "prompt": json.dumps(p_obj, ensure_ascii=False),
                            "chosen": json.dumps({"translations": [{"id": 0, "vi": t["vi"]}]}, ensure_ascii=False),
                            "rejected": json.dumps({"translations": [{"id": 0, "vi": bad_cand}]}, ensure_ascii=False),
                        }
                    )

        fb_sft, fb_dpo = cls._load_human_feedback(forb_exact, forb_norm)
        selected: List[Dict[str, Any]] = list(fb_sft[:600]) + pick_uniform(planner_rows, 350)
        rem = max(0, 3000 - len(selected))
        t_cap = min(len(trans_rows), max(int(rem * 0.72), rem - len(repair_rows)))
        r_cap = min(len(repair_rows), rem - t_cap)
        selected.extend(pick_uniform(trans_rows, t_cap))
        selected.extend(pick_uniform(repair_rows, r_cap))
        sft_final = selected[:3000]

        dedup_dpo: List[Dict[str, Any]] = list(fb_dpo[:600])
        seen_dpo: set[str] = {r["prompt"] + "|" + r["rejected"] for r in dedup_dpo}
        unique_dpo = [r for r in dpo_rows if (r["prompt"] + "|" + r["rejected"]) not in seen_dpo and not seen_dpo.add(r["prompt"] + "|" + r["rejected"])]
        dedup_dpo.extend(pick_uniform(unique_dpo, max(0, 2000 - len(dedup_dpo))))
        dpo_final = dedup_dpo[:2000]

        sft_path = out_dir / "train_scene_sft_3k.jsonl"
        dpo_path = out_dir / "train_context_dpo_2k.jsonl"
        sft_path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in sft_final) + "\n", encoding="utf-8")
        dpo_path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in dpo_final) + "\n", encoding="utf-8")
        return {
            "output_dir": str(out_dir),
            "mined_scenes_count": len(base_scenes),
            "stitched_scenes_count": len(all_scenes) - len(base_scenes),
            "train_scene_sft_file": str(sft_path),
            "train_scene_sft_count": len(sft_final),
            "train_context_dpo_file": str(dpo_path),
            "train_context_dpo_count": len(dpo_final),
            "max_estimated_tokens": max((estimate_chat_tokens(r["messages"]) for r in sft_final), default=0),
            "human_feedback_dpo_rows": len(fb_dpo),
            "forbidden_eval_count": len(forb_exact),
        }


if __name__ == "__main__":
    print(json.dumps(SceneSFTBuilder.build_scene_datasets(), ensure_ascii=False, indent=2))
