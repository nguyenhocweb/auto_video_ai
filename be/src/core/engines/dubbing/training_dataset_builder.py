import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.core.config import settings
from src.core.engines.dubbing.dataset_curriculum_helper import build_natural_dialogue_curriculum
from src.core.engines.dubbing.eval_harness import VietsubEvalHarness, is_clean_bilingual_pair
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore

logger = logging.getLogger("training_dataset_builder")

_SYS_PLANNER = (
    "Bạn là Đạo diễn Kịch bản & Biên tập Phim ngắn Trung-Việt. "
    "Phân tích trích đoạn thoại, tiêu đề và gợi ý giọng nói để lập hồ sơ ngữ cảnh SceneBible. "
    "CHỈ trả về JSON Object hợp lệ."
)
_SYS_TRANSLATOR = (
    "Bạn là Biên kịch phụ đề & lồng tiếng người Việt bản ngữ. "
    "Dịch 100% TIẾNG VIỆT THOÁT Ý theo khẩu ngữ tự nhiên đúng vai vế xưng hô, tuyệt đối KHÔNG dịch word-by-word, "
    "CHỈ dịch đúng nội dung câu gốc, TUYỆT ĐỐI KHÔNG bịa tên nhân vật lạ, KHÔNG sót chữ Trung hay tiếng Anh. "
    "Nếu câu gốc là rác BGM/follow hãy điền \"[SKIP]\". "
    "BẮT BUỘC trả về JSON Object dạng: {\"translations\": [{\"id\": 0, \"vi\": \"...\"}]}."
)


class TrainingDatasetBuilder:
    """
    Trình tạo & chuẩn hóa Bộ dữ liệu Huấn luyện SFT + DPO JSONL (100% Local, 0 API Key trả phí).
    - Sinh được 3 tập: sft_planner.jsonl, sft_translator.jsonl, dpo_vietsub.jsonl.
    - Nguồn 1: Kho Golden Seed + Slang/Genre/Anti-Translationese Rules (chạy ngay không cần MongoDB).
    - Nguồn 2: Chuyển đổi lịch sử dubbing_jobs đã hoàn thành sạch lỗi thành cặp SFT & DPO trượt.
    """

    @classmethod
    def _write_jsonl(cls, path: Path, rows: List[Dict[str, Any]]) -> Path:
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "w", encoding="utf-8") as fh:
            for row in rows:
                fh.write(json.dumps(row, ensure_ascii=False) + "\n")
        return path

    @classmethod
    def _build_translator_turn(
        cls, batch_items: List[Dict[str, Any]], scene: Dict[str, str], prev_vi: List[str], glossary: Dict[str, str]
    ) -> Dict[str, Any]:
        payload = {
            "scene": scene, "prev_vi": prev_vi[-3:], "glossary": glossary,
            "items": [
                {"id": idx, "spk": str(it.get("speaker_cue") or "S0"), "dur": round(float(it.get("dur") or 2.0), 2), "max_c": max(14, int(round(float(it.get("dur") or 2.0) * 18.0))), "zh": it["zh"]}
                for idx, it in enumerate(batch_items)
            ],
        }
        answer = {"translations": [{"id": idx, "vi": it["gold_vi"]} for idx, it in enumerate(batch_items)]}
        return {"messages": [{"role": "system", "content": _SYS_TRANSLATOR}, {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}, {"role": "assistant", "content": json.dumps(answer, ensure_ascii=False)}]}

    @classmethod
    def _make_dpo_pair(
        cls, zh: str, chosen_vi: str, rejected_vi: str, genre_name: str, speaker_cue: str = "S0", dur: float = 2.0
    ) -> Dict[str, Any]:
        prompt_obj = {"scene": {"genre": genre_name}, "items": [{"id": 0, "spk": speaker_cue, "dur": dur, "max_c": max(14, int(dur * 18)), "zh": zh}]}
        return {
            "prompt": json.dumps(prompt_obj, ensure_ascii=False),
            "chosen": json.dumps({"translations": [{"id": 0, "vi": chosen_vi}]}, ensure_ascii=False),
            "rejected": json.dumps({"translations": [{"id": 0, "vi": rejected_vi}]}, ensure_ascii=False),
        }

    @classmethod
    def _collect_category_samples(
        cls, cat: str, cat_items: List[Dict[str, Any]], genres_by_id: Dict[str, Any],
        store: GlossaryRAGStore, upsample_gold: int, include_single: bool = False,
    ) -> tuple[Dict[str, Any], List[Dict[str, Any]], List[Dict[str, Any]]]:
        g_id = str(cat_items[0].get("genre_id") or "daily_comedy")
        g_meta = genres_by_id.get(g_id, {})
        scene_obj = {"genre": g_meta.get("name", "Đời thường / Phim ngắn"), "pronouns": g_meta.get("pronouns", "Anh - Em / Tao - Mày tự nhiên")}
        p_in = {"title": f"Tuyển tập {cat}", "dialogue_sample": [{"id": idx, "spk": it.get("speaker_cue", "S0"), "zh": it["zh"]} for idx, it in enumerate(cat_items[:10])]}
        p_out = {"genre": scene_obj["genre"], "tone": "Tự nhiên, sát khẩu ngữ bản ngữ", "characters": {"S0": "Nhân vật 1", "S1": "Nhân vật 2"}, "pronoun_rules": scene_obj["pronouns"], "locked_terms": store.retrieve_matching_terms([x["zh"] for x in cat_items], genre_id=g_id)}
        planner_row = {"messages": [{"role": "system", "content": _SYS_PLANNER}, {"role": "user", "content": json.dumps(p_in, ensure_ascii=False)}, {"role": "assistant", "content": json.dumps(p_out, ensure_ascii=False)}]}
        t_rows, d_rows, prev_vi = [], [], []
        for start in range(0, len(cat_items), 5):
            chunk = cat_items[start : start + 5]
            gl = store.retrieve_matching_terms([x["zh"] for x in chunk], genre_id=g_id)
            t_rows.extend([cls._build_translator_turn(chunk, scene_obj, prev_vi, gl)] * max(1, upsample_gold))
            prev_vi.extend([x["gold_vi"] for x in chunk if x.get("gold_vi") and x["gold_vi"] != "[SKIP]"])
        for it in cat_items:
            if include_single:
                t_rows.append(cls._build_translator_turn([it], scene_obj, [], store.retrieve_matching_terms([it["zh"]], genre_id=g_id)))
            if it.get("gold_vi") and it.get("bad_vi"):
                d_rows.append(cls._make_dpo_pair(it["zh"], it["gold_vi"], it["bad_vi"], scene_obj["genre"], str(it.get("speaker_cue") or "S0"), float(it.get("dur") or 2.0)))
        return planner_row, t_rows, d_rows

    @classmethod
    def _build_slang_and_mixed_curriculum(
        cls, specs: Dict[str, Any], heldout_zh: set[str], train_by_cat: Dict[str, List[Dict[str, Any]]]
    ) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        terms = [t for t in (specs.get("slang_glossary", {}).get("terms") or []) if t.get("zh") not in heldout_zh]
        sft_rows, dpo_rows = [], []
        scene = {"genre": "Khẩu ngữ & Thuật ngữ Douyin", "pronouns": "Sát ngữ cảnh, bắt buộc dùng đúng glossary"}
        for start in range(0, len(terms), 6):
            batch = [{"zh": t["zh"], "gold_vi": t["vi"], "dur": 2.0, "speaker_cue": "S0"} for t in terms[start : start + 6]]
            gl = {t["zh"]: t["vi"] for t in terms[start : start + 6]}
            sft_rows.append(cls._build_translator_turn(batch, scene, [], gl))
        # Dạy model phân biệt [SKIP] trong chính batch hỗn hợp (thoại thật + rác BGM/follow)
        skips = [x for x in (train_by_cat.get("noise_and_skip") or []) if x.get("expect_skip")]
        speech = [x for x in (train_by_cat.get("daily_comedy") or []) + (train_by_cat.get("noise_and_skip") or []) if not x.get("expect_skip")]
        for k in range(0, min(len(skips), len(speech) // 2), 2):
            mixed = [speech[k * 2], skips[k], speech[k * 2 + 1], skips[k + 1]]
            sft_rows.extend([cls._build_translator_turn(mixed, scene, [], {})] * 3)
        # Cặp DPO phạt nặng lỗi lọt chữ Anh/Trung lẫn văn rườm rà > max_c
        anti_leak_cases = [
            ("说白了这就是装逼。", "Nói thẳng ra chỉ là làm màu thôi.", "Nói truth, cái này chính là zhuangbi thôi."),
            ("别光画大饼不发工资！", "Đừng hứa lèo suông mà không trả lương!", "Đừng có 画大饼 không发 lương nữa please!"),
            ("太离谱了，我真的会谢！", "Vô lý hết sức, tao cạn lời luôn!", "Quá 离谱 rồi, tôi really cạn lời luôn!"),
            ("请点击关注，不要迷路哦！", "[SKIP]", "Hãy bấm theo dõi kênh để không bị lạc đường nhé!"),
            ("感谢各位老铁支持，下集继续！", "[SKIP]", "Cảm ơn anh em đã ủng hộ, hẹn gặp tập sau nhé!"),
            ("谁敢欺负我妹妹试试看！", "Đứa nào dám bắt nạt em tao thử xem!", "[SKIP]"),
            ("这件事太震撼了，反转真绝！", "Chuyện này sốc quá, cú quay xe cực đỉnh!", "Chuyện này quá 震撼, quay xe thật 绝!"),
            ("老爷爷当年可是一代宗师。", "Ông cụ năm xưa từng là một bậc tông sư đấy.", "Lão 爷爷 năm xưa là một 宗师."),
        ]
        for zh, ok_vi, bad_vi in anti_leak_cases:
            if zh not in heldout_zh:
                dpo_rows.append(cls._make_dpo_pair(zh, ok_vi, bad_vi, scene["genre"], "S0", 1.8))
        return sft_rows, dpo_rows

    @classmethod
    def build_seed_corpus(
        cls, output_dir: Optional[Path] = None, upsample_gold: int = 2, rag_store: Optional[GlossaryRAGStore] = None
    ) -> Dict[str, Any]:
        """Tạo trọn bộ hạt nhân dữ liệu huấn luyện (Planner + Translator + DPO) từ tri thức sẵn có."""
        out_dir = output_dir or (settings.STORAGE_DIR / "dubbing_training")
        store = rag_store or GlossaryRAGStore()
        genres_by_id = {g["id"]: g for g in (store.load_knowledge_specs().get("genre_rules", {}).get("genres") or [])}
        grouped: Dict[str, List[Dict[str, Any]]] = {}
        for it in VietsubEvalHarness.load_golden_set():
            grouped.setdefault(str(it.get("category") or "daily_comedy"), []).append(it)
        planner_rows, translator_rows, dpo_rows = [], [], []
        for cat, cat_items in grouped.items():
            p_r, t_r, d_r = cls._collect_category_samples(cat, cat_items, genres_by_id, store, upsample_gold)
            planner_rows.append(p_r)
            translator_rows.extend(t_r)
            dpo_rows.extend(d_r)
        p_path = cls._write_jsonl(out_dir / "sft_planner.jsonl", planner_rows)
        t_path = cls._write_jsonl(out_dir / "sft_translator.jsonl", translator_rows)
        d_path = cls._write_jsonl(out_dir / "dpo_vietsub.jsonl", dpo_rows)
        return {"output_dir": str(out_dir), "sft_planner_file": str(p_path), "sft_planner_count": len(planner_rows), "sft_translator_file": str(t_path), "sft_translator_count": len(translator_rows), "dpo_vietsub_file": str(d_path), "dpo_vietsub_count": len(dpo_rows)}

    @classmethod
    def _rescue_clean_real_chunks(
        cls, real_path: Path, heldout_zh: set[str], store: GlossaryRAGStore
    ) -> List[Dict[str, Any]]:
        if not real_path.exists():
            return []
        import collections
        raw_lines, vi_freq = [], collections.Counter()
        for ln in real_path.read_text(encoding="utf-8").splitlines():
            if not ln.strip():
                continue
            row = json.loads(ln)
            u, a = json.loads(row["messages"][1]["content"]), json.loads(row["messages"][2]["content"])
            for ui, ai in zip(u.get("items") or [], a.get("translations") or []):
                zh, vi = str(ui.get("zh") or "").strip(), str(ai.get("vi") or "").strip()
                if zh and zh not in heldout_zh and is_clean_bilingual_pair(zh, vi):
                    vi_freq[vi] += 1
                    raw_lines.append((u.get("scene") or {}, str(ui.get("spk") or "S0"), float(ui.get("dur") or 2.0), zh, vi))
        seen_zh, by_genre = set(), {}
        for sc, spk, dur, zh, vi in raw_lines:
            if zh in seen_zh or vi_freq[vi] > 1:
                continue
            seen_zh.add(zh)
            g_name = str(sc.get("genre") or "Đời thường / Hài Douyin / Khẩu ngữ")
            by_genre.setdefault(g_name, (sc, []))[1].append({"zh": zh, "gold_vi": vi, "dur": dur, "speaker_cue": spk})
        chunks: List[Dict[str, Any]] = []
        for g_name, (sc, segs) in by_genre.items():
            prev_vi: List[str] = []
            for start in range(0, len(segs) - 1, 5):
                batch = segs[start : start + 5]
                if len(batch) < 2:
                    continue
                gl = store.retrieve_matching_terms([x["zh"] for x in batch])
                chunks.append(cls._build_translator_turn(batch, {"genre": g_name, "pronouns": sc.get("pronouns", "Tự nhiên")}, prev_vi, gl))
                prev_vi.extend([x["gold_vi"] for x in batch])
        return chunks

    @classmethod
    def _load_advanced_corpus(cls, heldout_zh: set[str], store: GlossaryRAGStore) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        """Nạp bộ dữ liệu nâng cao đa thể loại (đảm bảo loại trừ 100% câu thuộc heldout_eval_30)."""
        adv_path = store.knowledge_dir / "advanced_training_corpus.json"
        if not adv_path.exists():
            return [], []
        items = [it for it in (json.loads(adv_path.read_text(encoding="utf-8")).get("items") or []) if str(it.get("zh") or "").strip() not in heldout_zh]
        genres_by_id = {g["id"]: g for g in (store.load_knowledge_specs().get("genre_rules", {}).get("genres") or [])}
        by_cat: Dict[str, List[Dict[str, Any]]] = {}
        for it in items:
            by_cat.setdefault(str(it.get("category") or "daily_comedy"), []).append(it)
        sft_rows, dpo_rows = [], []
        for cat, c_items in by_cat.items():
            p_r, t_r, d_r = cls._collect_category_samples(cat, c_items, genres_by_id, store, upsample_gold=1, include_single=True)
            sft_rows.append(p_r)
            sft_rows.extend(t_r)
            dpo_rows.extend(d_r)
        return sft_rows, dpo_rows

    @classmethod
    def build_clean_train_and_heldout(
        cls, output_dir: Optional[Path] = None, real_sft_path: Optional[Path] = None,
        heldout_per_category: int = 6, upsample_gold: int = 1, rag_store: Optional[GlossaryRAGStore] = None,
    ) -> Dict[str, Any]:
        """Tạo bộ Train NÂNG CAO SẠCH không rò rỉ đề thi (tách 30 câu Held-Out, gộp corpus nâng cao & lọc rác)."""
        out_dir = output_dir or (settings.STORAGE_DIR / "dubbing_training")
        store = rag_store or GlossaryRAGStore()
        specs = store.load_knowledge_specs()
        genres_by_id = {g["id"]: g for g in (specs.get("genre_rules", {}).get("genres") or [])}
        grouped: Dict[str, List[Dict[str, Any]]] = {}
        for it in VietsubEvalHarness.load_golden_set():
            grouped.setdefault(str(it.get("category") or "daily_comedy"), []).append(it)
        train_sft, train_dpo, heldout_items, train_by_cat = [], [], [], {}
        for cat, cat_items in grouped.items():
            cutoff = max(1, len(cat_items) - heldout_per_category)
            tr_items, ho_items = cat_items[:cutoff], cat_items[cutoff:]
            train_by_cat[cat] = tr_items
            heldout_items.extend(ho_items)
            p_r, t_r, d_r = cls._collect_category_samples(cat, tr_items, genres_by_id, store, upsample_gold, include_single=True)
            train_sft.append(p_r)
            train_sft.extend(t_r)
            train_dpo.extend(d_r)
        heldout_zh = {str(x.get("zh") or "").strip() for x in heldout_items}
        adv_sft, adv_dpo = cls._load_advanced_corpus(heldout_zh, store)
        train_sft.extend(adv_sft)
        train_dpo.extend(adv_dpo)
        extra_sft, extra_dpo = cls._build_slang_and_mixed_curriculum(specs, heldout_zh, train_by_cat)
        train_sft.extend(extra_sft)
        train_dpo.extend(extra_dpo)
        nat_sft, nat_dpo = build_natural_dialogue_curriculum(heldout_zh, store, train_by_cat)
        train_sft.extend(nat_sft)
        train_dpo.extend(nat_dpo)
        real_chunks = cls._rescue_clean_real_chunks(real_sft_path or (out_dir / "sft_from_real_tasks.jsonl"), heldout_zh, store)
        train_sft.extend(real_chunks)
        ho_path = out_dir / "heldout_eval_30.json"
        ho_path.parent.mkdir(parents=True, exist_ok=True)
        ho_path.write_text(json.dumps({"description": "30 câu thi kín (Unseen)", "items": heldout_items}, ensure_ascii=False, indent=2), encoding="utf-8")
        tr_sft_path = cls._write_jsonl(out_dir / "train_sft_clean.jsonl", train_sft)
        tr_dpo_path = cls._write_jsonl(out_dir / "train_dpo_clean.jsonl", train_dpo)
        return {"output_dir": str(out_dir), "train_sft_file": str(tr_sft_path), "train_sft_count": len(train_sft), "advanced_sft_count": len(adv_sft), "natural_dialogue_sft_count": len(nat_sft), "real_clean_chunks": len(real_chunks), "train_dpo_file": str(tr_dpo_path), "train_dpo_count": len(train_dpo), "heldout_file": str(ho_path), "heldout_count": len(heldout_items)}

    @classmethod
    def export_from_job_records(
        cls, jobs: List[Dict[str, Any]], output_file: Optional[Path] = None, rag_store: Optional[GlossaryRAGStore] = None
    ) -> Dict[str, Any]:
        """Chuyển đổi lịch sử dubbing_jobs đã hoàn thành sạch lỗi thành SFT JSONL bổ sung."""
        store = rag_store or GlossaryRAGStore()
        target = output_file or (settings.STORAGE_DIR / "dubbing_training" / "sft_from_jobs.jsonl")
        rows: List[Dict[str, Any]] = []
        for job in jobs:
            clean_segs = [
                {"zh": str(s.get("text_origin") or "").strip(), "gold_vi": str(s.get("text_translated") or "").strip(), "dur": float(s.get("duration") or 2.0), "speaker_cue": str(s.get("speaker_cue") or s.get("speaker_id") or "S0")}
                for s in (job.get("segments") or [])
                if str(s.get("text_origin") or "").strip() and is_clean_bilingual_pair(str(s.get("text_origin") or ""), str(s.get("text_translated") or ""))
            ]
            if len(clean_segs) < 2:
                continue
            h = store.detect_genre_heuristic([x["zh"] for x in clean_segs], title=str(job.get("title") or ""))
            scene_obj, prev_vi = {"genre": h["genre_name"], "pronouns": h["pronouns"]}, []
            for start in range(0, len(clean_segs), 8):
                chunk = clean_segs[start : start + 8]
                gl = store.retrieve_matching_terms([x["zh"] for x in chunk], genre_id=h["genre_id"])
                rows.append(cls._build_translator_turn(chunk, scene_obj, prev_vi, gl))
                prev_vi.extend([x["gold_vi"] for x in chunk])
        cls._write_jsonl(target, rows)
        return {"output_file": str(target), "records_exported": len(rows)}

    @classmethod
    async def export_from_mongodb(cls, output_file: Optional[Path] = None, limit: int = 200) -> Dict[str, Any]:
        """Đọc các tác vụ dubbing_tasks thật từ MongoDB và xuất ra tập SFT JSONL."""
        from src.core.database_mongo import get_mongo_db

        db = get_mongo_db()
        docs = await db["dubbing_tasks"].find({"segments.1": {"$exists": True}}).to_list(length=limit)
        return cls.export_from_job_records(docs, output_file=output_file)


if __name__ == "__main__":
    summary = TrainingDatasetBuilder.build_seed_corpus()
    print(json.dumps(summary, ensure_ascii=False, indent=2))
