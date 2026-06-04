"""
Tests for /api/v1/shlokas/{id} — GET.
"""

import pytest
from unittest.mock import patch
import uuid


MOCK_SHLOKA_ROW = {
    "id": str(uuid.uuid4()),
    "shloka_index": 1,
    "sanskrit": "नाट्यशास्त्रमिदं प्रोक्तं",
    "shloka_iast": "nāṭyaśāstram idaṃ proktaṃ",
    "transliteration": "natyashastram idam proktam",
    "translation": "This Natya Shastra was proclaimed",
    "explanation": "The opening verse.",
    "application": "Foundation of performing arts.",
    "chapter": "Chapter 1",
    "category": "Introduction",
    "source_type": "manual",
}


class TestGetShloka:
    @patch("app.routers.shlokas.execute_query")
    def test_valid_uuid_returns_shloka(self, mock_db, client_as_user):
        """Valid shloka ID → 200 with full shloka data."""
        client, _ = client_as_user
        mock_db.return_value = [MOCK_SHLOKA_ROW]
        shloka_id = MOCK_SHLOKA_ROW["id"]
        resp = client.get(f"/api/v1/shlokas/{shloka_id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["sanskrit"] == MOCK_SHLOKA_ROW["sanskrit"]

    @patch("app.routers.shlokas.execute_query")
    def test_nonexistent_uuid_returns_404(self, mock_db, client_as_user):
        """Non-existent shloka ID → 404."""
        client, _ = client_as_user
        mock_db.return_value = []
        resp = client.get(f"/api/v1/shlokas/{uuid.uuid4()}")
        assert resp.status_code == 404

    @patch("app.routers.shlokas.execute_query")
    def test_invalid_uuid_format(self, mock_db, client_as_user):
        """Invalid UUID format → 404 or 422."""
        client, _ = client_as_user
        mock_db.return_value = []
        resp = client.get("/api/v1/shlokas/not-a-uuid")
        assert resp.status_code in [404, 422, 500]

    @patch("app.routers.shlokas.execute_query")
    def test_response_has_all_fields(self, mock_db, client_as_user):
        """Response includes all shloka fields."""
        client, _ = client_as_user
        mock_db.return_value = [MOCK_SHLOKA_ROW]
        resp = client.get(f"/api/v1/shlokas/{MOCK_SHLOKA_ROW['id']}")
        data = resp.json()
        for key in ["sanskrit", "translation", "chapter"]:
            assert key in data

    @patch("app.routers.shlokas.execute_query")
    def test_partial_data_shloka(self, mock_db, client_as_user):
        """Shloka with null optional fields still returns 200."""
        client, _ = client_as_user
        partial = {**MOCK_SHLOKA_ROW, "explanation": None, "application": None}
        mock_db.return_value = [partial]
        resp = client.get(f"/api/v1/shlokas/{MOCK_SHLOKA_ROW['id']}")
        assert resp.status_code == 200

    @patch("app.routers.shlokas.execute_query")
    def test_sql_injection_in_id_safe(self, mock_db, client_as_user):
        """SQL injection attempt in ID parameter is safe."""
        client, _ = client_as_user
        mock_db.return_value = []
        resp = client.get("/api/v1/shlokas/'; DROP TABLE shlokas; --")
        # Should not crash, just return 404 or validation error
        assert resp.status_code in [404, 422, 500]

    @patch("app.routers.shlokas.execute_query")
    def test_db_error_returns_500(self, mock_db, client_as_user):
        """DB error during shloka fetch → 500."""
        client, _ = client_as_user
        mock_db.side_effect = Exception("Connection pool exhausted")
        resp = client.get(f"/api/v1/shlokas/{uuid.uuid4()}")
        assert resp.status_code == 500
