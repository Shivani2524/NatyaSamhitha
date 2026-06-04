"""
Tests for /api/v1/admin/* — Role-protected admin endpoints.
"""

import pytest
from unittest.mock import patch, MagicMock, AsyncMock
import uuid


MOCK_DASHBOARD_STATS = {
    "count": 150,
    "total": 50,
    "positive": 40,
    "negative": 10,
}


class TestDashboard:
    @patch("app.routers.admin.supabase_admin_request")
    @patch("app.routers.admin.execute_query")
    def test_dashboard_returns_stats(self, mock_db, mock_supa, client_as_admin):
        """GET /dashboard returns stats object."""
        client, _ = client_as_admin
        mock_db.side_effect = [
            [{"count": 100}],  # shlokas
            [{"count": 10}],   # documents
            [{"total": 50, "positive": 40, "negative": 10}],  # feedback
            [{"count": 200}],  # queries
            [{"count": 5}],    # queries today
            [],                # query trend
            [],                # feedback trend
            [],                # recent queries
            [],                # recent feedback
        ]
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"total": 25, "users": []}
        mock_supa.return_value = mock_resp

        resp = client.get("/api/v1/admin/dashboard")
        assert resp.status_code == 200
        data = resp.json()
        assert "stats" in data

    def test_dashboard_no_auth(self, client_unauthenticated):
        """GET /dashboard without auth → 401."""
        resp = client_unauthenticated.get("/api/v1/admin/dashboard")
        assert resp.status_code in [401, 403]


class TestUserManagement:
    @patch("app.routers.admin.supabase_admin_request")
    @patch("app.routers.admin.execute_query")
    def test_list_users(self, mock_db, mock_supa, client_as_admin):
        """GET /users returns paginated list."""
        client, _ = client_as_admin
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "users": [{"id": "u1", "email": "a@b.com", "app_metadata": {}}],
            "total": 1,
        }
        mock_supa.return_value = mock_resp
        mock_db.return_value = []

        resp = client.get("/api/v1/admin/users")
        assert resp.status_code == 200
        data = resp.json()
        assert "users" in data

    @patch("app.routers.admin.supabase_admin_request")
    @patch("app.routers.admin.execute_query")
    def test_update_role_super_admin(self, mock_db, mock_supa, client_as_super_admin):
        """POST /users/{id}/role as super_admin → success."""
        client, _ = client_as_super_admin
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_supa.return_value = mock_resp
        mock_db.return_value = None

        resp = client.post(f"/api/v1/admin/users/{uuid.uuid4()}/role", json={
            "role": "moderator"
        })
        assert resp.status_code == 200

    @patch("app.routers.admin.supabase_admin_request")
    @patch("app.routers.admin.execute_query")
    def test_update_role_invalid(self, mock_db, mock_supa, client_as_super_admin):
        """POST /users/{id}/role with invalid role → 400."""
        client, _ = client_as_super_admin
        resp = client.post(f"/api/v1/admin/users/{uuid.uuid4()}/role", json={
            "role": "emperor"
        })
        assert resp.status_code == 400

    @patch("app.routers.admin.supabase_admin_request")
    @patch("app.routers.admin.execute_query")
    def test_ban_user(self, mock_db, mock_supa, client_as_super_admin):
        """POST /users/{id}/ban → success."""
        client, _ = client_as_super_admin
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_supa.return_value = mock_resp
        mock_db.return_value = None

        resp = client.post(f"/api/v1/admin/users/{uuid.uuid4()}/ban", json={
            "banned": True
        })
        assert resp.status_code == 200

    @patch("app.routers.admin.supabase_admin_request")
    @patch("app.routers.admin.execute_query")
    def test_delete_user(self, mock_db, mock_supa, client_as_super_admin):
        """DELETE /users/{id} → success."""
        client, _ = client_as_super_admin
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_supa.return_value = mock_resp
        mock_db.return_value = None

        resp = client.delete(f"/api/v1/admin/users/{uuid.uuid4()}")
        assert resp.status_code == 200


class TestContentManagement:
    @patch("app.routers.admin.execute_query")
    def test_list_shlokas_paginated(self, mock_db, client_as_admin):
        """GET /shlokas returns paginated list."""
        client, _ = client_as_admin
        mock_db.side_effect = [
            [{"count": 100}],  # Total
            [{"id": "1", "shloka_index": 1, "chapter": "Ch1", "category": "Intro",
              "sanskrit_preview": "test", "iast_preview": "test",
              "translation_preview": "test", "created_at": "2024-01-01"}],
        ]
        resp = client.get("/api/v1/admin/shlokas")
        assert resp.status_code == 200
        data = resp.json()
        assert "shlokas" in data

    @patch("app.routers.admin.execute_query")
    def test_update_shloka(self, mock_db, client_as_admin):
        """PUT /shlokas/{id} updates allowed fields."""
        client, _ = client_as_admin
        mock_db.return_value = None
        resp = client.put(f"/api/v1/admin/shlokas/{uuid.uuid4()}", json={
            "translation": "Updated translation text.",
        })
        assert resp.status_code == 200

    @patch("app.routers.admin.execute_query")
    def test_update_shloka_no_valid_fields(self, mock_db, client_as_admin):
        """PUT /shlokas/{id} with no valid fields → 400."""
        client, _ = client_as_admin
        resp = client.put(f"/api/v1/admin/shlokas/{uuid.uuid4()}", json={
            "hacker_field": "drop table",
        })
        assert resp.status_code == 400


class TestQueryMonitoring:
    @patch("app.routers.admin.execute_query")
    def test_list_queries(self, mock_db, client_as_admin):
        """GET /queries returns paginated query logs."""
        client, _ = client_as_admin
        mock_db.side_effect = [[{"count": 10}], []]
        resp = client.get("/api/v1/admin/queries")
        assert resp.status_code == 200

    @patch("app.routers.admin.execute_query")
    def test_flagged_queries(self, mock_db, client_as_admin):
        """GET /queries/flagged returns counts."""
        client, _ = client_as_admin
        mock_db.side_effect = [[{"count": 3}], [{"count": 5}], [{"count": 1}]]
        resp = client.get("/api/v1/admin/queries/flagged")
        assert resp.status_code == 200
        data = resp.json()
        assert "slow_queries" in data


class TestFeedbackAnalytics:
    @patch("app.routers.admin.execute_query")
    def test_feedback_summary(self, mock_db, client_as_admin):
        """GET /feedback/summary returns aggregates."""
        client, _ = client_as_admin
        mock_db.return_value = [{"total": 100, "positive": 80, "negative": 20}]
        resp = client.get("/api/v1/admin/feedback/summary")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 100

    @patch("app.routers.admin.execute_query")
    def test_feedback_trend(self, mock_db, client_as_admin):
        """GET /feedback/trend returns daily data."""
        client, _ = client_as_admin
        mock_db.return_value = []
        resp = client.get("/api/v1/admin/feedback/trend")
        assert resp.status_code == 200


class TestSystemOps:
    def test_cache_clear(self, client_as_admin):
        """POST /cache/clear clears cache."""
        client, _ = client_as_admin
        resp = client.post("/api/v1/admin/cache/clear")
        assert resp.status_code == 200

    @patch("app.routers.admin.execute_query")
    def test_export_shlokas_csv(self, mock_db, client_as_admin):
        """POST /export/shlokas returns CSV stream."""
        client, _ = client_as_admin
        mock_db.side_effect = [
            [{"shloka_index": 1, "chapter": "Ch1", "category": "Intro",
              "sanskrit": "test", "shloka_iast": "test", "transliteration": "test",
              "translation": "test", "explanation": "test", "application": "test"}],
            None,  # audit log
        ]
        resp = client.post("/api/v1/admin/export/shlokas")
        assert resp.status_code == 200
        assert "text/csv" in resp.headers.get("content-type", "")

    @patch("app.routers.admin.execute_query")
    def test_system_health(self, mock_db, client_as_admin):
        """GET /system/health returns service statuses."""
        client, _ = client_as_admin
        mock_db.return_value = [{"ok": 1}]
        resp = client.get("/api/v1/admin/system/health")
        assert resp.status_code == 200
        data = resp.json()
        assert "database" in data


class TestAuditLog:
    @patch("app.routers.admin.execute_query")
    def test_audit_log_super_admin(self, mock_db, client_as_super_admin):
        """GET /audit-log as super_admin → success."""
        client, _ = client_as_super_admin
        mock_db.side_effect = [[{"count": 5}], []]
        resp = client.get("/api/v1/admin/audit-log")
        assert resp.status_code == 200


class TestQualityScan:
    @patch("app.routers.admin.execute_query")
    def test_quality_scan(self, mock_db, client_as_admin):
        """POST /quality/scan returns scores."""
        client, _ = client_as_admin
        mock_db.return_value = [
            {"id": "1", "shloka_index": 1, "chapter": "Ch1",
             "sanskrit": "नाट्यशास्त्रमिदं प्रोक्तं",
             "iast": "nāṭyaśāstram",
             "translation": "This Natya Shastra was proclaimed",
             "explanation": "The opening verse."}
        ]
        resp = client.post("/api/v1/admin/quality/scan")
        assert resp.status_code == 200
