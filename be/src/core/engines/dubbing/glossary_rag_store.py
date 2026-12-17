import contextlib
import json
import logging
import re
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.core.config import settings

logger = logging.getLogger("glossary_rag_store")


class GlossaryRAGStore:
    """
    Kho tri thức & bộ nhớ thực thể cục bộ (Spec JSON + SQLite Series Memory):
    - Nạp quy tắc thể loại, từ điển lóng/Hán-Việt và ma trận chống văn dịch máy từ JSON spec.
    - Khớp động đúng thuật ngữ xuất hiện trong câu đang dịch để tiết kiệm context window 4K.
    - Lưu tên nhân vật & cặp xưng hô xuyên suốt các tập cùng 1 kênh/series bằng SQLite nội bộ.
    """

    _knowledge_cache: Optional[Dict[str, Any]] = None

    def __init__(self, db_path: Optional[Path] = None, knowledge_dir: Optional[Path] = None):
        self.knowledge_dir = knowledge_dir or (settings.CORE_DIR / "assets" / "dubbing_knowledge")
        default_db_dir = settings.STORAGE_DIR / "dubbing_knowledge"
        default_db_dir.mkdir(parents=True, exist_ok=True)
        self.db_path = db_path or (default_db_dir / "entity_memory.db")
        self._init_db()

    def _init_db(self) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with contextlib.closing(sqlite3.connect(self.db_path)) as conn, conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS series_terms (
                    series_key TEXT NOT NULL,
                    zh_term TEXT NOT NULL,
                    vi_term TEXT NOT NULL,
                    genre TEXT DEFAULT '',
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (series_key, zh_term)
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS series_profiles (
                    series_key TEXT PRIMARY KEY,
                    genre TEXT DEFAULT '',
                    pronoun_rules TEXT DEFAULT '',
                    characters_json TEXT DEFAULT '{}',
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
                """
            )

    def load_knowledge_specs(self, force_reload: bool = False) -> Dict[str, Any]:
        """Đọc các file JSON cấu hình kiến thức biên kịch từ đĩa."""
        if GlossaryRAGStore._knowledge_cache is not None and not force_reload:
            return GlossaryRAGStore._knowledge_cache

        def _read_json(filename: str) -> Dict[str, Any]:
            p = self.knowledge_dir / filename
            if not p.exists():
                return {}
            with open(p, encoding="utf-8") as fh:
                return json.load(fh)

        data = {
            "genre_rules": _read_json("genre_rules.json"),
            "slang_glossary": _read_json("slang_glossary.json"),
            "anti_translationese": _read_json("anti_translationese.json"),
        }
        GlossaryRAGStore._knowledge_cache = data
        return data

    def detect_genre_heuristic(self, texts: List[str], title: str = "", captions: Optional[List[str]] = None) -> Dict[str, Any]:
        """Nhận diện thể loại nhanh theo từ khóa làm điểm tựa cho Agent Planner."""
        specs = self.load_knowledge_specs().get("genre_rules", {})
        genres = specs.get("genres") or []
        styles = specs.get("style_presets") or {}
        sample = " ".join([title or "", *(captions or []), *texts[:80]])

        best_genre = None
        best_hits = 0
        for g in genres:
            hits = sum(sample.count(kw) for kw in (g.get("keywords") or []))
            if hits > best_hits:
                best_hits = hits
                best_genre = g

        if best_genre is None:
            best_genre = next((g for g in genres if g.get("id") == "daily_comedy"), {})

        style_id = str(best_genre.get("default_style") or "cinematic_standard")
        style_info = styles.get(style_id, {})
        return {
            "genre_id": best_genre.get("id", "daily_comedy"),
            "genre_name": best_genre.get("name", "Đời thường / Phim ngắn"),
            "pronouns": best_genre.get("pronouns", "Tôi - Anh/Em/Cậu tự nhiên theo vai vế"),
            "style_id": style_id,
            "style_instruction": style_info.get("instruction", ""),
            "confidence_hits": best_hits,
        }

    def retrieve_matching_terms(
        self,
        texts: List[str],
        genre_id: str = "all",
        series_key: Optional[str] = None,
        extra_locked: Optional[Dict[str, str]] = None,
    ) -> Dict[str, str]:
        """
        Truy xuất có chọn lọc CHỈ những thuật ngữ xuất hiện trong batch câu hiện tại.
        Thứ tự ưu tiên: extra_locked (Planner/User) > Series Memory > JSON Glossary theo thể loại.
        """
        joined = "\n".join(texts)
        matched: Dict[str, str] = {}

        terms = (self.load_knowledge_specs().get("slang_glossary") or {}).get("terms") or []
        for entry in terms:
            zh = str(entry.get("zh") or "").strip()
            vi = str(entry.get("vi") or "").strip()
            allowed_genres = entry.get("genres") or ["all"]
            if not zh or not vi or zh not in joined:
                continue
            if "all" in allowed_genres or genre_id in allowed_genres:
                matched[zh] = vi

        if series_key:
            for zh, vi in self.get_series_terms(series_key).items():
                if zh in joined:
                    matched[zh] = vi

        if extra_locked:
            for zh, vi in extra_locked.items():
                if zh and vi and zh in joined:
                    matched[zh] = vi

        return matched

    def get_series_terms(self, series_key: str) -> Dict[str, str]:
        """Lấy toàn bộ thuật ngữ đã khóa cho 1 series/kênh từ SQLite."""
        if not series_key:
            return {}
        with contextlib.closing(sqlite3.connect(self.db_path)) as conn:
            rows = conn.execute(
                "SELECT zh_term, vi_term FROM series_terms WHERE series_key = ?",
                (series_key,),
            ).fetchall()
        return {str(r[0]): str(r[1]) for r in rows}

    def save_series_memory(
        self,
        series_key: str,
        genre: str = "",
        pronoun_rules: str = "",
        characters: Optional[Dict[str, Any]] = None,
        locked_terms: Optional[Dict[str, str]] = None,
    ) -> None:
        """Lưu hồ sơ nhân vật và bảng thuật ngữ vào SQLite để các tập sau tự động kế thừa."""
        if not series_key:
            return
        with contextlib.closing(sqlite3.connect(self.db_path)) as conn, conn:
            conn.execute(
                """
                INSERT INTO series_profiles (series_key, genre, pronoun_rules, characters_json, updated_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(series_key) DO UPDATE SET
                    genre = COALESCE(NULLIF(excluded.genre, ''), series_profiles.genre),
                    pronoun_rules = COALESCE(NULLIF(excluded.pronoun_rules, ''), series_profiles.pronoun_rules),
                    characters_json = excluded.characters_json,
                    updated_at = CURRENT_TIMESTAMP
                """,
                (series_key, genre, pronoun_rules, json.dumps(characters or {}, ensure_ascii=False)),
            )
            for zh, vi in (locked_terms or {}).items():
                if zh and vi and re.search(r"[\u4e00-\u9fff]", zh):
                    conn.execute(
                        """
                        INSERT INTO series_terms (series_key, zh_term, vi_term, genre, updated_at)
                        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                        ON CONFLICT(series_key, zh_term) DO UPDATE SET
                            vi_term = excluded.vi_term,
                            genre = excluded.genre,
                            updated_at = CURRENT_TIMESTAMP
                        """,
                        (series_key, zh.strip(), vi.strip(), genre),
                    )

    def get_anti_translationese_rules(self) -> Dict[str, Any]:
        """Trả về bộ quy tắc auto_replacements & critic_flags để kiểm định bản dịch."""
        return self.load_knowledge_specs().get("anti_translationese") or {}
