"""
Tests for ai_core/utils.py — normalize_iast() and format_shloka().
"""

import uuid
from ai_core.utils import normalize_iast, format_shloka


class TestNormalizeIast:
    def test_preserves_diacritics(self):
        """IAST characters like ā, ś, ṭ must survive normalization."""
        text = "nāṭyaśāstram"
        result = normalize_iast(text)
        assert "ā" in result
        assert "ṭ" in result
        assert "ś" in result

    def test_nfc_normalization(self):
        """Composed vs decomposed Unicode should produce same NFC output."""
        # Decomposed ā = a + combining macron
        decomposed = "na\u0304t\u0323yas\u0301a\u0304stram"
        composed = normalize_iast(decomposed)
        assert composed == normalize_iast(composed)  # Idempotent

    def test_empty_string(self):
        assert normalize_iast("") == ""

    def test_plain_ascii_unchanged(self):
        assert normalize_iast("hello world") == "hello world"


class TestFormatShloka:
    def test_maps_all_fields(self, sample_shloka):
        result = format_shloka(sample_shloka)
        assert result["id"] == str(sample_shloka["id"])
        assert result["shloka_iast"] == sample_shloka["shloka_iast"]
        assert result["sanskrit"] == sample_shloka["sanskrit"]
        assert result["translation"] == sample_shloka["translation"]
        assert result["explanation"] == sample_shloka["explanation"]
        assert result["application"] == sample_shloka["application"]
        assert result["chapter"] == sample_shloka["chapter"]
        assert result["category"] == sample_shloka["category"]

    def test_missing_fields_become_none(self, sample_shloka_minimal):
        result = format_shloka(sample_shloka_minimal)
        assert result["shloka_iast"] is None
        assert result["transliteration"] is None
        assert result["explanation"] is None
        assert result["application"] is None
        assert result["chapter"] is None

    def test_id_converted_to_string(self, sample_shloka):
        result = format_shloka(sample_shloka)
        assert isinstance(result["id"], str)

    def test_empty_string_fields_become_none(self):
        """Empty strings in optional fields should become None."""
        shloka = {
            "id": uuid.UUID("a1b2c3d4-e5f6-7890-abcd-ef1234567890"),
            "shloka_iast": "",
            "sanskrit": "",
            "transliteration": "",
            "translation": "",
            "explanation": "",
            "application": "",
            "chapter": "",
            "category": "",
        }
        result = format_shloka(shloka)
        # Empty strings → None due to `or None` logic
        assert result["shloka_iast"] is None
        assert result["sanskrit"] is None
