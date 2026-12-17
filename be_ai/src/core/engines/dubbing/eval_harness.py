import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.core.config import settings
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.utils.text_sanitizer import is_ai_boilerplate

logger = logging.getLogger("vietsub_eval_harness")

_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_EN_STRAY_RE = re.compile(r"\b(the|is|are|was|were|you|your|please|thank|subscribe|gd|js)\b", re.I)
_VN_CHAR_RE = re.compile(r"[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]", re.I)
_BAD_REAL_RE = re.compile(
    r"(đời sống|nhận thức|thản thức|không thể nói chuyện|tiêu thụ|loại chuyện này|gd đã đến|đạo mạo|nơi nơi một người|của bạn của tôi)",
    re.I,
)


def is_clean_bilingual_pair(zh: str, vi: str) -> bool:
    """Kiểm tra chặt cặp câu Trung-Việt sạch (chống ảo giác 0.5B, cắt cụt câu và xưng hô máy)."""
    z, v = (zh or "").strip(), (vi or "").strip()
    if not z or not v or len(v) < 6 or len(v) > 115 or v.endswith((",", "，")) or _BAD_REAL_RE.search(v):
        return False
    if _CJK_RE.search(v) or _EN_STRAY_RE.search(v) or is_ai_boilerplate(v):
        return False
    if re.search(r"\btôi\b.*\bbạn\b|\bbạn\b.*\btôi\b", v, re.I):
        return False
    if len(z) >= 10 and len(v) < len(z) * 1.5:
        return False
    if len(z) >= 4 and not _VN_CHAR_RE.search(v):
        return False
    return True


class VietsubEvalHarness:
    """
    Bộ đo kiểm chất lượng tự động trên 100 câu Golden Benchmark (100% Offline, 0 API Key).
    Đo 6 chỉ số cốt lõi: Foreign Leak, CPS Compliance, Glossary Adherence,
    Noise Skip Precision, Anti-Translationese Rate và Điểm từng thể loại.
    """

    @classmethod
    def load_golden_set(cls, path: Optional[Path] = None) -> List[Dict[str, Any]]:
        target = path or (settings.CORE_DIR / "assets" / "dubbing_knowledge" / "golden_eval_100.json")
        with open(target, encoding="utf-8") as fh:
            data = json.load(fh)
        return list(data.get("items") or [])

    @classmethod
    def evaluate_predictions(
        cls,
        predictions: Dict[int, str],
        golden_items: Optional[List[Dict[str, Any]]] = None,
        rag_store: Optional[GlossaryRAGStore] = None,
    ) -> Dict[str, Any]:
        """Chấm điểm tự động danh sách bản dịch dự đoán {item_id: text_vi} theo 6 ngưỡng chuẩn."""
        items = golden_items if golden_items is not None else cls.load_golden_set()
        if not items:
            raise ValueError("Danh sách Golden Eval rỗng.")

        store = rag_store or GlossaryRAGStore()
        anti_rules = store.get_anti_translationese_rules()
        auto_patterns = [r["pattern"] for r in (anti_rules.get("auto_replacements") or []) if r.get("pattern")]
        critic_flags = anti_rules.get("critic_flags") or []

        total_items = len(items)
        speech_items = 0
        foreign_clean_hits = 0
        cps_pass_hits = 0
        glossary_total = 0
        glossary_hits = 0
        skip_expected_total = 0
        skip_expected_hits = 0
        translationese_hits = 0
        by_category: Dict[str, Dict[str, int]] = {}
        failures: List[Dict[str, Any]] = []

        for item in items:
            iid = int(item["id"])
            cat = str(item.get("category") or "other")
            genre_id = str(item.get("genre_id") or "daily_comedy")
            dur = float(item.get("dur") or 2.0)
            expect_skip = bool(item.get("expect_skip", False))
            pred = str(predictions.get(iid, "") or "").strip()

            cat_stat = by_category.setdefault(cat, {"total": 0, "passed": 0})
            cat_stat["total"] += 1
            item_errors: List[str] = []

            if expect_skip:
                skip_expected_total += 1
                is_skipped = (not pred) or bool(re.search(r"\[\s*SKIP\s*\]", pred, re.I))
                if is_skipped:
                    skip_expected_hits += 1
                    foreign_clean_hits += 1
                    cat_stat["passed"] += 1
                else:
                    item_errors.append(f"Lẽ ra [SKIP] câu nhiễu nhưng lại dịch: '{pred}'")
                if item_errors:
                    failures.append({"id": iid, "category": cat, "errors": item_errors})
                continue

            speech_items += 1
            if not pred or re.search(r"\[\s*SKIP\s*\]", pred, re.I):
                item_errors.append("Bỏ sót câu thoại thật (trả rỗng/[SKIP]).")
                failures.append({"id": iid, "category": cat, "errors": item_errors})
                continue

            # 1. Zero Foreign Leak
            has_foreign = bool(_CJK_RE.search(pred) or _EN_STRAY_RE.search(pred) or is_ai_boilerplate(pred))
            if not has_foreign:
                foreign_clean_hits += 1
            else:
                item_errors.append("Lọt chữ Hán/Anh hoặc nhãn AI.")

            # 2. CPS Compliance (Chuẩn tiếng Việt có dấu & khoảng trắng: <= 25 chars/s hoặc <= 26 chars với câu ngắn)
            max_chars = max(26, int(round(dur * 25.0)))
            if len(pred) <= max_chars:
                cps_pass_hits += 1
            else:
                item_errors.append(f"Vượt nhịp đọc ({len(pred)}>{max_chars} chars cho {dur}s).")

            # 3. Glossary Adherence
            exp_terms = [t for t in (item.get("expected_terms") or []) if t]
            if exp_terms:
                glossary_total += len(exp_terms)
                low_pred = pred.lower()
                for term in exp_terms:
                    if term.lower() in low_pred:
                        glossary_hits += 1
                    else:
                        item_errors.append(f"Thiếu thuật ngữ khóa '{term}'.")

            # 4. Anti-Translationese Check
            hit_trans_rule = any(re.search(p, pred, flags=re.I) for p in auto_patterns)
            if not hit_trans_rule:
                for flag in critic_flags:
                    if flag.get("code") == "EXCESS_HAN_VIET" and genre_id == "ancient_wuxia":
                        continue
                    if flag.get("regex") and re.search(flag["regex"], pred, flags=re.I):
                        hit_trans_rule = True
                        break
            if hit_trans_rule:
                translationese_hits += 1
                item_errors.append("Dính mẫu văn dịch máy/xưng hô cứng.")

            if not item_errors:
                cat_stat["passed"] += 1
            else:
                failures.append({"id": iid, "category": cat, "zh": item.get("zh"), "pred": pred, "errors": item_errors})

        zero_foreign_rate = round(foreign_clean_hits / max(1, total_items), 4)
        cps_rate = round(cps_pass_hits / max(1, speech_items), 4)
        glossary_rate = round(glossary_hits / max(1, glossary_total), 4) if glossary_total else 1.0
        skip_precision = round(skip_expected_hits / max(1, skip_expected_total), 4) if skip_expected_total else 1.0
        translationese_rate = round(translationese_hits / max(1, speech_items), 4)

        overall_pass = (
            zero_foreign_rate >= 0.99
            and cps_rate >= 0.95
            and glossary_rate >= 0.95
            and skip_precision >= 0.85
            and translationese_rate <= 0.03
        )
        return {
            "total_items": total_items,
            "speech_items": speech_items,
            "metrics": {
                "zero_foreign_leak_rate": zero_foreign_rate,
                "cps_compliance_rate": cps_rate,
                "glossary_adherence_rate": glossary_rate,
                "skip_noise_precision": skip_precision,
                "anti_translationese_rate": translationese_rate,
            },
            "overall_pass": overall_pass,
            "by_category": {
                k: {**v, "pass_rate": round(v["passed"] / max(1, v["total"]), 3)}
                for k, v in by_category.items()
            },
            "failures_count": len(failures),
            "sample_failures": failures[:15],
        }

    @classmethod
    def run_live_local_brain_eval(
        cls,
        max_items: Optional[int] = None,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
        golden_path: Optional[Path] = None,
    ) -> Dict[str, Any]:
        """Chạy benchmark trực tiếp qua LocalAgentBrain hiện tại (trên tập chuẩn hoặc Held-Out 30 câu)."""
        from src.core.engines.dubbing.local_agent_brain import LocalAgentBrain

        items = cls.load_golden_set(path=golden_path)
        if max_items:
            items = items[:max_items]

        grouped: Dict[str, List[Dict[str, Any]]] = {}
        for it in items:
            grouped.setdefault(str(it.get("category") or "daily_comedy"), []).append(it)

        predictions: Dict[int, str] = {}
        for cat, cat_items in grouped.items():
            segs = [
                {
                    "id": int(it["id"]),
                    "start": float(idx * 2.5),
                    "end": float(idx * 2.5 + float(it.get("dur") or 2.0)),
                    "duration": float(it.get("dur") or 2.0),
                    "text_origin": it["zh"],
                    "speaker_cue": it.get("speaker_cue", "S0"),
                }
                for idx, it in enumerate(cat_items)
            ]
            # Chuyển id về chỉ số tương ứng trong batch để map chính xác câu bị [SKIP]
            id_lookup = [int(it["id"]) for it in cat_items]
            out_segs, _ = LocalAgentBrain.translate_segments(
                segments=segs,
                video_title=f"Eval {cat}",
                model=model,
                base_url=base_url,
                unload_after=False,
            )
            by_origin = {s.get("text_origin"): s.get("text_translated", "") for s in out_segs}
            for orig_id, it in zip(id_lookup, cat_items):
                predictions[orig_id] = by_origin.get(it["zh"], "[SKIP]" if it.get("expect_skip") else "")

        return cls.evaluate_predictions(predictions, golden_items=items)

    @classmethod
    def evaluate_hf_model_on_set(
        cls,
        model: Any,
        tokenizer: Any,
        golden_path: Optional[Path] = None,
        rag_store: Optional[GlossaryRAGStore] = None,
    ) -> Dict[str, Any]:
        """Chấm trực tiếp HF/PEFT model trên tập chuẩn hoặc Held-Out 30 câu (trước & sau train)."""
        import torch
        from src.core.engines.dubbing.local_llm_client import LocalLLMClient

        items = cls.load_golden_set(path=golden_path)
        store = rag_store or GlossaryRAGStore()
        genres_by_id = {g["id"]: g for g in (store.load_knowledge_specs().get("genre_rules", {}).get("genres") or [])}
        grouped: Dict[str, List[Dict[str, Any]]] = {}
        for it in items:
            grouped.setdefault(str(it.get("category") or "daily_comedy"), []).append(it)

        sys_p = (
            "Bạn là Biên kịch phụ đề & lồng tiếng người Việt bản ngữ. "
            "Dịch 100% TIẾNG VIỆT THOÁT Ý theo khẩu ngữ tự nhiên đúng vai vế xưng hô, tuyệt đối KHÔNG dịch word-by-word, "
            "CHỈ dịch đúng nội dung câu gốc, TUYỆT ĐỐI KHÔNG bịa tên nhân vật lạ, KHÔNG sót chữ Trung hay tiếng Anh. "
            "Nếu câu gốc là rác BGM/follow hãy điền \"[SKIP]\". "
            "BẮT BUỘC trả về JSON Object dạng: {\"translations\": [{\"id\": 0, \"vi\": \"...\"}]}."
        )
        predictions, json_ok, batches_total = {}, 0, 0
        was_training = bool(getattr(model, "training", False))
        model.eval()
        for _cat, cat_items in grouped.items():
            g_id = str(cat_items[0].get("genre_id") or "daily_comedy")
            g_meta = genres_by_id.get(g_id, {})
            scene = {"genre": g_meta.get("name", "Đời thường"), "pronouns": g_meta.get("pronouns", "Tự nhiên")}
            prev_vi: List[str] = []
            for start in range(0, len(cat_items), 6):
                batches_total += 1
                chunk = cat_items[start : start + 6]
                payload = {
                    "scene": scene, "prev_vi": prev_vi[-3:],
                    "glossary": store.retrieve_matching_terms([x["zh"] for x in chunk], genre_id=g_id),
                    "items": [{"id": i, "spk": str(x.get("speaker_cue") or "S0"), "dur": float(x.get("dur") or 2.0), "max_c": max(14, int(round(float(x.get("dur") or 2.0) * 18.0))), "zh": x["zh"]} for i, x in enumerate(chunk)],
                }
                prompt = tokenizer.apply_chat_template([{"role": "system", "content": sys_p}, {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}], tokenize=False, add_generation_prompt=True)
                inputs = tokenizer([prompt], return_tensors="pt").to(model.device)
                with torch.no_grad():
                    gen = model.generate(**inputs, max_new_tokens=512, do_sample=False, pad_token_id=tokenizer.eos_token_id)
                raw = tokenizer.decode(gen[0][inputs["input_ids"].shape[1] :], skip_special_tokens=True).strip()
                try:
                    obj = LocalLLMClient.extract_json_payload(raw)
                    rows = obj.get("translations") if isinstance(obj, dict) else (obj if isinstance(obj, list) else [])
                    by_i = {int(r["id"]): str(r.get("vi") or "").strip() for r in rows if isinstance(r, dict) and str(r.get("id", "")).isdigit()}
                    json_ok += 1
                except Exception:
                    by_i = {}
                for i, it in enumerate(chunk):
                    vi = by_i.get(i, "")
                    predictions[int(it["id"])] = vi
                    if vi and "[SKIP]" not in vi.upper():
                        prev_vi.append(vi)
        if was_training:
            model.train()
        report = cls.evaluate_predictions(predictions, golden_items=items, rag_store=store)
        report["json_valid_rate"] = round(json_ok / max(1, batches_total), 4)
        report["sample_predictions"] = {k: predictions[k] for k in sorted(predictions)[:12]}
        return report
