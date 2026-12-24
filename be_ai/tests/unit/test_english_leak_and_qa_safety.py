from __future__ import annotations

import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

BE_AI_DIR = Path(__file__).resolve().parents[2]
if str(BE_AI_DIR) not in sys.path:
    sys.path.insert(0, str(BE_AI_DIR))

from src.core.engines.dubbing.agent_critic import CriticAlignerAgent  # noqa: E402
from src.core.engines.dubbing.english_leak_guard import (  # noqa: E402
    deduplicate_consecutive_segments,
    has_excessive_english,
)
from src.core.engines.dubbing.qa_gate import AutomatedQAGate  # noqa: E402
from src.core.engines.dubbing.subtitle_exporter import export_segments_to_ass  # noqa: E402


def _parse_srt_segments(srt_path: Path):
    content = srt_path.read_text(encoding="utf-8", errors="ignore")
    blocks = re.split(r"\n\s*\n", content.strip())
    parsed = []
    ts_re = re.compile(r"(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})")

    def to_sec(h, m, s, ms):
        return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0

    for blk in blocks:
        lines = [ln.strip() for ln in blk.splitlines() if ln.strip()]
        if len(lines) < 3:
            continue
        m = ts_re.search(lines[1])
        if not m:
            continue
        st = to_sec(*m.groups()[:4])
        ed = to_sec(*m.groups()[4:])
        parsed.append({"id": len(parsed), "start": st, "end": ed, "text_translated": " ".join(lines[2:])})
    return parsed


class TestEnglishLeakAndQaSafety(unittest.TestCase):
    def test_has_excessive_english_detection(self) -> None:
        self.assertTrue(has_excessive_english("Green Demon's plan is to completely ruin Blue Fox."))
        self.assertTrue(has_excessive_english("Unlock new skill: Bound Trap Detector"))
        self.assertTrue(has_excessive_english("Anh ấy đang ở dưới ground floor"))
        self.assertTrue(has_excessive_english("Hóa ra đó chỉ là một projection thôi"))
        self.assertTrue(has_excessive_english("Mr. Vương đang đợi bên ngoài"))

        self.assertFalse(has_excessive_english("Lam Hồ vừa kích hoạt kỹ năng mới rồi!"))
        self.assertFalse(has_excessive_english("Hệ thống nâng cấp tài khoản VIP thành công."))
        self.assertFalse(has_excessive_english(""))

    def test_qa_gate_cleans_safety_leaks_and_collapses_duplicates(self) -> None:
        raw = [
            {"id": 0, "start": 0.0, "end": 1.8, "text_translated": "Tên người cưỡng hiếp đó sắp trả giá rồi"},
            {"id": 1, "start": 1.9, "end": 3.4, "text_translated": "Anh ta xử dụng một con tia sáng ở ground floor"},
            {"id": 2, "start": 3.5, "end": 4.9, "text_translated": "Unlock new skill: Bound Trap Detector"},
            {"id": 3, "start": 5.0, "end": 6.4, "text_translated": "Để tôi nghỉ ngơi đầu tiên đã nhé"},
            {"id": 4, "start": 6.5, "end": 7.8, "text_translated": "Để tôi nghỉ ngơi đầu tiên đã nhé!"},
        ]
        cleaned, report = AutomatedQAGate.audit_and_clean_subtitles(raw, total_duration=10.0)
        joined = " | ".join(s["text_translated"] for s in cleaned)
        self.assertNotIn("cưỡng hiếp", joined.lower())
        self.assertNotIn("xử dụng", joined.lower())
        self.assertNotIn("một con tia", joined.lower())
        self.assertNotIn("ground floor", joined.lower())
        self.assertNotIn("unlock new skill", joined.lower())
        self.assertEqual(len(cleaned), 4)
        self.assertEqual(report["repetitions_removed"], 1)
        self.assertEqual(report["english_leaks_detected"], 0)

    def test_deduplicate_consecutive_near_duplicates(self) -> None:
        segs = [
            {"id": 0, "start": 10.0, "end": 11.4, "text": "Mở khóa kỹ năng mới: Dò bẫy"},
            {"id": 1, "start": 11.6, "end": 13.1, "text": "Mở khóa kỹ năng mới Dò bẫy!"},
            {"id": 2, "start": 15.0, "end": 16.5, "text": "Hắn đã chạy thoát từ lâu rồi"},
        ]
        deduped = deduplicate_consecutive_segments(segs, text_key="text")
        self.assertEqual(len(deduped), 2)
        self.assertEqual(deduped[0]["end"], 13.1)

    def test_ass_export_wraps_long_lines_with_newline_tag(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_ass = str(Path(tmp) / "wrap.ass")
            segs = [
                {
                    "id": 0,
                    "start": 0.5,
                    "end": 3.8,
                    "text_translated": "Kế hoạch của Lục Ma là hủy hoại hoàn toàn danh tiếng của Lam Hồ trước mặt mọi người.",
                }
            ]
            export_segments_to_ass(segs, out_ass, font_size=31, margin_v=100)
            ass_txt = Path(out_ass).read_text(encoding="utf-8")
            self.assertIn(",70,70,100,1", ass_txt)
            self.assertIn("\\N", ass_txt)

    def test_critic_invokes_english_rescue_when_stubborn_english_present(self) -> None:
        segs = [
            {
                "id": 0,
                "start": 0.0,
                "end": 3.0,
                "duration": 3.0,
                "text_origin": "绿魔的计划是彻底毁掉蓝狐",
                "text_translated": "Shadow wizard wants to destroy everything now.",
            }
        ]
        with patch("src.core.engines.dubbing.agent_critic.LocalLLMClient.chat_json") as mock_llm:
            mock_llm.return_value = {"fixes": [{"id": 0, "vi": "Kế hoạch của Lục Ma là hủy diệt Lam Hồ."}]}
            out, report = CriticAlignerAgent.refine_and_audit(
                segs, {"genre": "action", "genre_id": "movie_review"}, enable_llm_refine=True
            )
        mock_llm.assert_called_once()
        self.assertFalse(has_excessive_english(out[0]["text_translated"]))
        self.assertGreaterEqual(report["critic_fixed_count"], 1)

    def test_real_sample_fixture_patterns_and_srt_file(self) -> None:
        fixture_segs = [
            {"id": 0, "start": 40.0, "end": 41.5, "text_translated": "Green Demon's plan is to completely ruin Blue Fox."},
            {"id": 1, "start": 42.0, "end": 43.2, "text_translated": "Để tôi nghỉ ngơi đầu tiên đã"},
            {"id": 2, "start": 43.4, "end": 44.6, "text_translated": "Để tôi nghỉ ngơi đầu tiên đã."},
            {"id": 3, "start": 96.0, "end": 97.6, "text_translated": "Unlock new skill: Bound Trap Detector"},
            {"id": 4, "start": 97.8, "end": 99.1, "text_translated": "Unlock new skill: Bound Trap Detector!"},
        ]
        cleaned, report = AutomatedQAGate.audit_and_clean_subtitles(fixture_segs, total_duration=110.0)
        joined = " | ".join(s["text_translated"] for s in cleaned)
        self.assertEqual(len(cleaned), 3)
        self.assertEqual(report["repetitions_removed"], 2)
        self.assertNotIn("unlock new skill", joined.lower())
        self.assertNotIn("nghỉ ngơi đầu tiên", joined.lower())
        self.assertTrue(has_excessive_english(cleaned[0]["text_translated"]))

        sample_srt = BE_AI_DIR / "storage" / "dubbing_output" / "sub_6b21da566c2f91bf6ff066a2.srt"
        if sample_srt.exists():
            segs = _parse_srt_segments(sample_srt)
            srt_cleaned, srt_report = AutomatedQAGate.audit_and_clean_subtitles(segs, total_duration=248.94)
            self.assertLess(len(srt_cleaned), len(segs))
            self.assertGreaterEqual(srt_report["repetitions_removed"], 2)

    def test_no_character_name_prompt_or_glossary_contamination(self) -> None:
        from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent
        from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
        from src.core.engines.dubbing.local_agent_brain import LocalAgentBrain

        for forbidden in ("Lam Hồ", "Lục Ma", "Blue Fox", "Green Demon"):
            self.assertNotIn(forbidden, ScriptTranslatorAgent.SYSTEM_PROMPT)
            self.assertNotIn(forbidden, CriticAlignerAgent.SYSTEM_PROMPT)

        store = GlossaryRAGStore()
        matched = store.retrieve_matching_terms(["蓝星online提醒您", "序列DLC正在加载中", "你盯着天空看已经引起裂口男的注意"])
        self.assertNotIn("Lam Hồ", matched.values())
        self.assertNotIn("Lục Ma", matched.values())
        self.assertEqual(matched.get("蓝星"), "Lam Tinh")
        self.assertEqual(matched.get("裂口男"), "Gã miệng rách")

        self.assertIsNone(LocalAgentBrain.derive_series_key("Video Douyin"))
        self.assertIsNone(LocalAgentBrain.derive_series_key("douyin"))
        self.assertIsNone(LocalAgentBrain.derive_series_key("untitled"))

    def test_single_word_english_leaks_and_punctuation_sanitization(self) -> None:
        from src.core.engines.dubbing.hallucination_filter import is_cta_or_metadata_noise
        from src.core.utils.text_sanitizer import clean_subtitle_text

        self.assertTrue(has_excessive_english("Chump, bạn có giấy không?"))
        self.assertTrue(has_excessive_english("Just now có vẻ như có thứ gì đi vào mắt bạn"))
        self.assertTrue(has_excessive_english("Họ lấy hết everything của người"))
        self.assertTrue(has_excessive_english("Bro bạn có giấy không vừa now có vật gì"))
        self.assertFalse(has_excessive_english("Bản mở rộng DLC đang tải trên Lam Tinh online."))

        cleaned = clean_subtitle_text("Phần mở rộngDLC này quá dãm，")
        self.assertIn("mở rộng DLC", cleaned)
        self.assertNotIn("，", cleaned)
        self.assertFalse(cleaned.endswith(","))

        self.assertTrue(is_cta_or_metadata_noise("点击左下角关注看下集"))
        self.assertTrue(is_cta_or_metadata_noise("下期视频再见"))
        self.assertTrue(is_cta_or_metadata_noise("抖音号123456"))
        self.assertFalse(is_cta_or_metadata_noise("蓝星online提醒您"))
        self.assertFalse(is_cta_or_metadata_noise("你盯着天空看已经引起裂口男的注意"))

    def test_prev_vi_echo_triggers_single_line_rescue(self) -> None:
        from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent

        segs = [
            {"id": 0, "start": 0.0, "end": 2.0, "duration": 2.0, "text_origin": "你盯着天空看已经引起裂口男的注意"},
            {"id": 1, "start": 2.0, "end": 4.0, "duration": 2.0, "text_origin": "我靠这不是上次那个同行吗"},
        ]
        batch_returns = [
            {"translations": [{"id": 0, "vi": "Bạn nhìn lên trời đã khiến gã miệng rách chú ý"}]},
            {"translations": [{"id": 1, "vi": "Bạn nhìn lên trời đã khiến gã miệng rách chú ý"}]},
        ]
        with patch("src.core.engines.dubbing.agent_translator.LocalLLMClient.chat_json", side_effect=batch_returns), patch(
            "src.core.engines.dubbing.agent_translator.LocalLLMClient.chat_completion",
            return_value="Trời ơi chẳng phải đồng nghiệp lần trước sao",
        ) as mock_rescue:
            out = ScriptTranslatorAgent.translate_segments(segs, {"genre": "horror_system_game"}, batch_size=1)
        mock_rescue.assert_called_once()
        self.assertEqual(out[1]["text_translated"], "Trời ơi chẳng phải đồng nghiệp lần trước sao")

    def test_timeout_triggers_chunk_bisect_instead_of_aborting(self) -> None:
        from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent

        calls = []

        def fake_chat_json(*args, **kwargs):
            calls.append(kwargs.get("user_prompt") or (args[1] if len(args) > 1 else ""))
            if len(calls) == 1:
                raise TimeoutError("Read timed out")
            return {"translations": [{"id": 0 if len(calls) == 2 else 1, "vi": "Câu dịch sạch"}]}

        segs = [
            {"id": 0, "start": 0.0, "end": 2.0, "duration": 2.0, "text_origin": "蓝星online提醒您"},
            {"id": 1, "start": 2.0, "end": 4.0, "duration": 2.0, "text_origin": "序列DLC正在加载中"},
        ]
        with patch("src.core.engines.dubbing.agent_translator.LocalLLMClient.chat_json", side_effect=fake_chat_json):
            out = ScriptTranslatorAgent.translate_segments(segs, {"genre": "horror_system_game"}, batch_size=2)
        self.assertEqual(len(calls), 3)
        self.assertEqual(len(out), 2)
        self.assertEqual(out[0]["text_translated"], "Câu dịch sạch")
        self.assertEqual(out[1]["text_translated"], "Câu dịch sạch")

    def test_dedup_keeps_distinct_origins_and_planner_blocks_english_calques(self) -> None:
        from src.core.engines.dubbing.story_chapter_planner import _clean_locked_terms
        from src.core.engines.dubbing.translator_response_parser import translate_single_plain_fallback

        segs = [
            {"id": 0, "start": 0.0, "end": 1.5, "text_origin": "闭嘴！", "text_translated": "Đừng nói nữa!"},
            {"id": 1, "start": 1.6, "end": 3.0, "text_origin": "妈，他就是被您惯坏了。", "text_translated": "Đừng nói nữa"},
        ]
        deduped = deduplicate_consecutive_segments(segs, text_key="text_translated")
        self.assertEqual(len(deduped), 2)

        filtered = _clean_locked_terms(
            {"木生": "Wood-born", "蛇见愁": "Snake Fear", "静兰": "Tĩnh Lan", "李公公": "Miss Li"},
            allowed_text="木生 蛇见愁 静兰 李公公",
        )
        self.assertEqual(filtered, {"静兰": "Tĩnh Lan"})

        with patch("src.core.engines.dubbing.local_llm_client.LocalLLMClient.chat_completion", return_value="Bản dịch:\nMẹ ơi, nó bị mẹ chiều hư rồi."):
            rescued = translate_single_plain_fallback(
                {"id": 11, "zh": "妈，他就是被您惯坏了。", "max_c": 45},
                {"genre": "Gia đình", "pronoun_rules": "Mẹ - Con"},
                [],
                {},
                model=None,
                base_url=None,
            )
        self.assertEqual(rescued[11], "Mẹ ơi, nó bị mẹ chiều hư rồi.")


if __name__ == "__main__":
    unittest.main()
