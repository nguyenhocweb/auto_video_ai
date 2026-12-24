import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.core.config import settings
from src.core.utils.text_sanitizer import is_ai_boilerplate

logger = logging.getLogger("episode_eval_harness")

_CJK_RE = re.compile(r"[\u4e00-\u9fff\u3040-\u30ff]")
_EN_STRAY_RE = re.compile(r"\b(the|is|are|was|were|you|your|please|thank|subscribe)\b", re.I)
_TOI_BAN_RE = re.compile(r"\b(tôi|bạn)\b.*\b(bạn|tôi)\b|\bbạn\s+(?:đừng|có|hãy|là|sao|không)\b", re.I)
_DANGLING_RE = re.compile(r"\b(?:nếu|vì|nhưng|khiến|rồi sẽ|hãy gọi|bị|bởi)\s*[.!]*$", re.I)


class EpisodeEvalHarness:
    """
    Bộ chấm điểm Ngữ nghĩa Toàn Video (Document-Level Benchmark):
    - Kiểm chứng 4 năng lực sống còn của Biên tập viên:
      1. Entity Consistency: tên nhân vật/địa danh xuất hiện cuối phim không trôi.
      2. Pronoun Coherence: không rớt về 'tôi - bạn' hay xưng hô vô hồn.
      3. Zero Foreign & Truncation: không sót Hán/Anh, không cắt cụt mệnh đề.
      4. Plot Sense Score: bảo toàn nghĩa cốt lõi, phủ định & nhịp đọc.
    """

    @classmethod
    def load_episodes(cls, path: Optional[Path] = None) -> List[Dict[str, Any]]:
        target = path or (settings.CORE_DIR / "assets" / "dubbing_knowledge" / "eval_full_episodes_5.json")
        return list(json.loads(target.read_text(encoding="utf-8")).get("episodes") or [])

    @classmethod
    def _evaluate_episode(cls, ep: Dict[str, Any], pred_by_id: Dict[int, str]) -> Dict[str, Any]:
        turns = list(ep.get("turns") or [])
        expected_entities: Dict[str, Dict[str, Any]] = dict(ep.get("expected_entities") or {})

        entity_checks, entity_hits = 0, 0
        pronoun_checks, pronoun_hits = 0, 0
        clean_hits, plot_checks, plot_hits = 0, 0, 0
        entity_variants: Dict[str, set[str]] = {zk: set() for zk in expected_entities}
        sample_errors: List[Dict[str, Any]] = []

        for t in turns:
            tid = int(t["id"])
            zh = str(t.get("zh") or "").strip()
            pred = str(pred_by_id.get(tid, "") or "").strip()
            low = pred.lower()
            turn_errs: List[str] = []

            is_missing = (not pred) or bool(re.search(r"\[\s*SKIP\s*\]", pred, re.I))
            has_foreign = bool(_CJK_RE.search(pred) or _EN_STRAY_RE.search(pred) or is_ai_boilerplate(pred))
            is_trunc = bool(_DANGLING_RE.search(pred)) or (len(zh) >= 10 and len(pred.split()) <= 3)

            if not is_missing and not has_foreign and not is_trunc:
                clean_hits += 1
            else:
                turn_errs.append("missing_or_foreign_or_truncated")

            pronoun_checks += 1
            forb = [str(x).lower() for x in (t.get("forbidden") or [])]
            has_bad_pron = bool(_TOI_BAN_RE.search(low)) or any(
                re.search(rf"\b{re.escape(fw)}\b", low) for fw in forb
            )
            if not is_missing and not has_bad_pron:
                pronoun_hits += 1
            else:
                turn_errs.append("pronoun_or_forbidden_drift")

            for zh_k, spec in expected_entities.items():
                if zh_k not in zh:
                    continue
                entity_checks += 1
                allowed = [str(spec.get("canonical_vi") or "").lower()] + [
                    str(a).lower() for a in (spec.get("aliases") or []) if a
                ]
                forb_e = [str(f).lower() for f in (spec.get("forbidden") or []) if f]
                matched_form = next((a for a in allowed if a and a in low), None)
                bad_form = any(bf in low for bf in forb_e)
                if matched_form and not bad_form:
                    entity_hits += 1
                    entity_variants[zh_k].add(matched_form)
                else:
                    turn_errs.append(f"entity_mismatch:{zh_k}")

            req_groups = list(t.get("required_any") or [])
            if req_groups:
                plot_checks += 1
                dur = float(t.get("dur") or 2.0)
                cps_ok = len(pred) <= max(28, int(round(dur * 25.0)))
                groups_ok = all(any(str(opt).lower() in low for opt in grp) for grp in req_groups)
                if not is_missing and groups_ok and cps_ok:
                    plot_hits += 1
                else:
                    if not groups_ok:
                        turn_errs.append("plot_keyword_missing")
                    if not cps_ok:
                        turn_errs.append(f"cps_over:{len(pred)}")

            if turn_errs and len(sample_errors) < 8:
                sample_errors.append({"id": tid, "zh": zh, "pred": pred, "errors": turn_errs})

        # Phạt thêm nếu cùng 1 thực thể bị dịch thành >1 biến thể trái ngược trong cùng 1 tập
        drift_penalties = sum(1 for forms in entity_variants.values() if len(forms) > 1)
        eff_entity_hits = max(0, entity_hits - drift_penalties)
        return {
            "id": ep["id"],
            "turns": len(turns),
            "entity_checks": entity_checks,
            "entity_hits": eff_entity_hits,
            "pronoun_checks": pronoun_checks,
            "pronoun_hits": pronoun_hits,
            "clean_hits": clean_hits,
            "plot_checks": plot_checks,
            "plot_hits": plot_hits,
            "sample_errors": sample_errors,
        }

    @classmethod
    def evaluate_episodes(
        cls,
        predictions_by_ep: Dict[str, Dict[int, str]],
        episodes: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        eps = episodes if episodes is not None else cls.load_episodes()
        per_ep = []
        tot_t, ec, eh, pc, ph, ch, plc, plh = 0, 0, 0, 0, 0, 0, 0, 0
        for ep in eps:
            st = cls._evaluate_episode(ep, predictions_by_ep.get(ep["id"], {}))
            per_ep.append(st)
            tot_t += st["turns"]
            ec += st["entity_checks"]
            eh += st["entity_hits"]
            pc += st["pronoun_checks"]
            ph += st["pronoun_hits"]
            ch += st["clean_hits"]
            plc += st["plot_checks"]
            plh += st["plot_hits"]

        ent_rate = round(eh / max(1, ec), 4)
        pron_rate = round(ph / max(1, pc), 4)
        clean_rate = round(ch / max(1, tot_t), 4)
        plot_rate = round(plh / max(1, plc), 4)
        overall = round(ent_rate * 0.30 + pron_rate * 0.25 + clean_rate * 0.25 + plot_rate * 0.20, 4)
        return {
            "episodes_count": len(eps),
            "total_turns": tot_t,
            "metrics": {
                "entity_consistency_rate": ent_rate,
                "pronoun_coherence_rate": pron_rate,
                "zero_foreign_and_truncation_rate": clean_rate,
                "plot_sense_score": plot_rate,
                "composite_editor_score": overall,
            },
            "by_episode": per_ep,
        }

    @classmethod
    def run_live_episode_eval(
        cls,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
        episodes_path: Optional[Path] = None,
    ) -> Dict[str, Any]:
        from src.core.engines.dubbing.local_agent_brain import LocalAgentBrain

        eps = cls.load_episodes(path=episodes_path)
        preds_by_ep: Dict[str, Dict[int, str]] = {}
        cur_t = 0.0
        for ep in eps:
            segs = []
            t_clock = 0.0
            for t in ep["turns"]:
                dur = float(t.get("dur") or 2.0)
                segs.append(
                    {
                        "id": int(t["id"]),
                        "orig_id": int(t["id"]),
                        "start": round(t_clock, 2),
                        "end": round(t_clock + dur, 2),
                        "duration": dur,
                        "text_origin": t["zh"],
                        "speaker_cue": t.get("spk", "S0"),
                    }
                )
                t_clock += dur + 0.3
            out_segs, _meta = LocalAgentBrain.translate_segments(
                segments=segs,
                video_title=ep.get("title", ep["id"]),
                model=model,
                base_url=base_url,
                unload_after=False,
                for_dubbing=True,
            )
            by_oid = {int(s["orig_id"]): str(s.get("text_translated") or "").strip() for s in out_segs if s.get("orig_id") is not None}
            by_origin = {s.get("text_origin"): str(s.get("text_translated") or "").strip() for s in out_segs}
            preds_by_ep[ep["id"]] = {int(t["id"]): by_oid.get(int(t["id"]), by_origin.get(t["zh"], "")) for t in ep["turns"]}
        return cls.evaluate_episodes(preds_by_ep, episodes=eps)
