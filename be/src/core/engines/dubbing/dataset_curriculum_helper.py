import json
from pathlib import Path
from typing import Any, Dict, List

from src.core.engines.dubbing.eval_harness import is_clean_bilingual_pair
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore

_SYS_TRANSLATOR = (
    "Bạn là Biên kịch phụ đề & lồng tiếng người Việt bản ngữ. "
    "Dịch 100% TIẾNG VIỆT THOÁT Ý theo khẩu ngữ tự nhiên đúng vai vế xưng hô, tuyệt đối KHÔNG dịch word-by-word, "
    "CHỈ dịch đúng nội dung câu gốc, TUYỆT ĐỐI KHÔNG bịa tên nhân vật lạ, KHÔNG sót chữ Trung hay tiếng Anh. "
    "Nếu câu gốc là rác BGM/follow hãy điền \"[SKIP]\". "
    "BẮT BUỘC trả về JSON Object dạng: {\"translations\": [{\"id\": 0, \"vi\": \"...\"}]}."
)

# Cặp DPO đặc trị lỗi cụt câu (fragment truncation), sai xưng hô/chức danh & văn dịch máy
_ANTI_TRUNCATION_AND_TITLE_DPO = [
    (
        "儿子啊，出门在外要是挨欺负了就给我打电话。",
        "Con trai à, ra ngoài mà bị bắt nạt thì gọi cho bố nhé.",
        "Con trai à, nếu.",
        "Tình cảm gia đình",
        "S0 (Nam lớn)",
        2.3,
    ),
    (
        "他竟然在最后三秒完成逆转，太不可思议了！",
        "Không ngờ ba giây cuối anh chàng lại lật kèo ngoạn mục thế!",
        "Không ngờ anh lại!",
        "Review Phim / Thuyết minh",
        "S0 (Giọng trung)",
        2.3,
    ),
    (
        "老人家年纪大了，这种重活让我来干吧。",
        "Ông lớn tuổi rồi, mấy việc nặng này để cháu làm cho.",
        "Ông già.",
        "Đời thường / Phim ngắn",
        "S0 (Nam trẻ)",
        2.1,
    ),
    (
        "别在这儿胡说八道，赶紧把欠的账算清楚！",
        "Đừng nói nhảm ở đây nữa, mau tính rõ số nợ đi!",
        "Đừng nói, mau tính!",
        "Hài / Đời thường",
        "S0 (Nam)",
        2.1,
    ),
    (
        "陛下，边关八百里加急战报到了！",
        "Bệ hạ, có chiến báo khẩn từ biên ải gửi về!",
        "Quý vương, chiến báo tám trăm dặm đến rồi!",
        "Cổ trang / Kiếm hiệp",
        "S0 (Nam)",
        2.2,
    ),
    (
        "王秘书，把这份合同送去法务部审核。",
        "Thư ký Vương, đem bản hợp đồng này sang phòng pháp chế duyệt đi.",
        "Trình thư Vương, đem bản hợp đồng này gửi đi thẩm định.",
        "Tổng tài / Công sở",
        "S1 (Nam)",
        2.2,
    ),
    (
        "阿姐，你今天这身旗袍真好看。",
        "Chị ơi, hôm nay chị mặc bộ sườn xám này đẹp quá.",
        "Bạn gái ơi, hôm nay bạn mặc cái bộ sườn xám này rất đẹp.",
        "Kỳ bí / Dân gian / Hội thoại đời thường",
        "S0 (Nữ trẻ)",
        1.9,
    ),
    (
        "妈，我发工资了，给您买了件新棉袄。",
        "Mẹ ơi, con lĩnh lương rồi, mua cho mẹ chiếc áo ấm mới này.",
        "Mẹ ơi, tôi phát lương rồi, mua cho bạn một cái áo bông mới.",
        "Tình cảm gia đình",
        "S0 (Con)",
        2.2,
    ),
    (
        "快跑！危险！",
        "Chạy mau! Nguy hiểm!",
        "快跑！危险！",
        "Hành động / Khẩu ngữ nhịp nhanh",
        "S0 (Nam)",
        1.1,
    ),
    (
        "别动！举起手来！",
        "Đứng yên! Giơ tay lên!",
        "别动！举起手来！",
        "Hành động / Khẩu ngữ nhịp nhanh",
        "S1 (Nam)",
        1.3,
    ),
    (
        "好吧，就这么定了！",
        "Ok, chốt vậy đi!",
        "好吧，就这么定了！",
        "Đời thường / Phim ngắn",
        "S1 (Nữ)",
        1.2,
    ),
    (
        "绝对不可能！",
        "Tuyệt đối không đời nào!",
        "绝对不可能！",
        "Hành động / Khẩu ngữ nhịp nhanh",
        "S0 (Nam)",
        1.1,
    ),
]


def _make_translator_sft_row(
    batch_items: List[Dict[str, Any]], scene: Dict[str, str], prev_vi: List[str], glossary: Dict[str, str]
) -> Dict[str, Any]:
    payload = {
        "scene": scene,
        "prev_vi": prev_vi[-3:],
        "glossary": glossary,
        "items": [
            {
                "id": idx,
                "spk": str(it.get("speaker_cue") or "S0"),
                "dur": round(float(it.get("dur") or 2.0), 2),
                "max_c": max(14, int(round(float(it.get("dur") or 2.0) * 18.0))),
                "zh": it["zh"],
            }
            for idx, it in enumerate(batch_items)
        ],
    }
    answer = {"translations": [{"id": idx, "vi": it["gold_vi"]} for idx, it in enumerate(batch_items)]}
    return {
        "messages": [
            {"role": "system", "content": _SYS_TRANSLATOR},
            {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
            {"role": "assistant", "content": json.dumps(answer, ensure_ascii=False)},
        ]
    }


def _make_dpo_row(
    zh: str, chosen_vi: str, rejected_vi: str, genre_name: str, speaker_cue: str = "S0", dur: float = 2.0
) -> Dict[str, Any]:
    prompt_obj = {
        "scene": {"genre": genre_name},
        "items": [{"id": 0, "spk": speaker_cue, "dur": dur, "max_c": max(14, int(dur * 18)), "zh": zh}],
    }
    return {
        "prompt": json.dumps(prompt_obj, ensure_ascii=False),
        "chosen": json.dumps({"translations": [{"id": 0, "vi": chosen_vi}]}, ensure_ascii=False),
        "rejected": json.dumps({"translations": [{"id": 0, "vi": rejected_vi}]}, ensure_ascii=False),
    }


def build_natural_dialogue_curriculum(
    heldout_zh: set[str],
    store: GlossaryRAGStore,
    train_by_cat: Dict[str, List[Dict[str, Any]]],
) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Sinh giáo trình SFT + DPO từ các trích đoạn hội thoại người dịch thực tế (`natural_dialogue_corpus.json`),
    cộng thêm cặp DPO chống cắt cụt câu / sai chức danh và bài luyện nhịp ngắn (`fast_rhythm`).
    Tuyệt đối lọc bỏ mọi câu trùng `heldout_zh` để đảm bảo 0% rò rỉ đề thi.
    """
    sft_rows: List[Dict[str, Any]] = []
    dpo_rows: List[Dict[str, Any]] = []

    corpus_path: Path = store.knowledge_dir / "natural_dialogue_corpus.json"
    if corpus_path.exists():
        raw = json.loads(corpus_path.read_text(encoding="utf-8"))
        for sc in raw.get("scenes") or []:
            scene_obj = {
                "genre": str(sc.get("genre") or "Đời thường / Phim ngắn"),
                "pronouns": str(sc.get("pronouns") or "Linh hoạt theo vai vế, cấm Tôi-Bạn"),
            }
            turns = []
            for t in sc.get("turns") or []:
                zh = str(t.get("zh") or "").strip()
                vi = str(t.get("vi") or "").strip()
                if not zh or zh in heldout_zh or not is_clean_bilingual_pair(zh, vi):
                    continue
                turns.append(
                    {
                        "zh": zh,
                        "gold_vi": vi,
                        "bad_vi": str(t.get("bad_vi") or "").strip(),
                        "dur": float(t.get("dur") or 2.0),
                        "speaker_cue": str(t.get("spk") or "S0"),
                    }
                )
            if not turns:
                continue

            # Sliding batches kích thước 6 (khớp đúng Eval Harness) + 4 để học mạch chuyển xưng hô
            for step_size, repeat in ((6, 2), (4, 1)):
                prev_vi: List[str] = []
                for idx in range(0, len(turns), step_size):
                    chunk = turns[idx : idx + step_size]
                    gl = store.retrieve_matching_terms([x["zh"] for x in chunk], genre_id=str(sc.get("genre_id") or "all"))
                    sft_rows.extend([_make_translator_sft_row(chunk, scene_obj, prev_vi, gl)] * repeat)
                    prev_vi.extend([x["gold_vi"] for x in chunk])

            for it in turns:
                if it["bad_vi"]:
                    dpo_rows.append(
                        _make_dpo_row(
                            it["zh"], it["gold_vi"], it["bad_vi"],
                            scene_obj["genre"], it["speaker_cue"], it["dur"],
                        )
                    )

    for zh, ok_vi, bad_vi, genre_name, spk, dur in _ANTI_TRUNCATION_AND_TITLE_DPO:
        if zh not in heldout_zh:
            dpo_rows.append(_make_dpo_row(zh, ok_vi, bad_vi, genre_name, spk, dur))

    # Tăng cường batch ngắn dứt khoát cho tập train `fast_rhythm` (đã tách khỏi heldout_zh)
    fast_items = [
        x for x in (train_by_cat.get("fast_rhythm") or [])
        if str(x.get("zh") or "").strip() not in heldout_zh
    ]
    if len(fast_items) >= 4:
        fast_scene = {"genre": "Hành động / Khẩu ngữ nhịp nhanh", "pronouns": "Gọn dứt khoát 1 câu trọn ý"}
        for start in range(0, len(fast_items), 6):
            batch = fast_items[start : start + 6]
            gl = store.retrieve_matching_terms([x["zh"] for x in batch])
            sft_rows.extend([_make_translator_sft_row(batch, fast_scene, [], gl)] * 3)
        rev_fast = list(reversed(fast_items))
        for start in range(0, len(rev_fast), 5):
            batch = rev_fast[start : start + 5]
            gl = store.retrieve_matching_terms([x["zh"] for x in batch])
            sft_rows.append(_make_translator_sft_row(batch, fast_scene, [], gl))
        for it in fast_items:
            gl = store.retrieve_matching_terms([it["zh"]])
            sft_rows.append(_make_translator_sft_row([it], fast_scene, [], gl))

    return sft_rows, dpo_rows
