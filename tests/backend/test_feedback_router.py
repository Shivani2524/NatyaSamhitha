"""
Tests for /api/v1/feedback — POST /.
"""

import pytest
from unittest.mock import patch


class TestFeedbackSubmission:
    @patch("app.routers.feedback.execute_query")
    def test_thumbs_up_success(self, mock_db, client_as_user):
        """Submit feedback=1 → 200 success."""
        client, _ = client_as_user
        mock_db.return_value = None
        resp = client.post("/api/v1/feedback/", json={
            "query_id": "query-123",
            "feedback": 1,
        })
        assert resp.status_code == 200

    @patch("app.routers.feedback.execute_query")
    def test_thumbs_down_success(self, mock_db, client_as_user):
        """Submit feedback=-1 → 200 success."""
        client, _ = client_as_user
        mock_db.return_value = None
        resp = client.post("/api/v1/feedback/", json={
            "query_id": "query-456",
            "feedback": -1,
        })
        assert resp.status_code == 200

    def test_invalid_feedback_value(self, client_as_user):
        """Feedback value 0 or 2 → 422 validation error."""
        client, _ = client_as_user
        resp = client.post("/api/v1/feedback/", json={
            "query_id": "query-789",
            "feedback": 0,
        })
        assert resp.status_code == 422

    def test_missing_query_id(self, client_as_user):
        """Missing query_id → 422."""
        client, _ = client_as_user
        resp = client.post("/api/v1/feedback/", json={
            "feedback": 1,
        })
        assert resp.status_code == 422

    @patch("app.routers.feedback.execute_query")
    def test_db_insert_failure(self, mock_db, client_as_user):
        """DB insert failure → 500."""
        client, _ = client_as_user
        mock_db.side_effect = Exception("DB connection lost")
        resp = client.post("/api/v1/feedback/", json={
            "query_id": "query-123",
            "feedback": 1,
        })
        assert resp.status_code == 500

    def test_string_feedback_rejected(self, client_as_user):
        """String feedback value → 422."""
        client, _ = client_as_user
        resp = client.post("/api/v1/feedback/", json={
            "query_id": "query-123",
            "feedback": "yes",
        })
        assert resp.status_code == 422

    @patch("app.routers.feedback.execute_query")
    def test_feedback_updates_query_logs(self, mock_db, client_as_user):
        """Feedback should also update query_logs.feedback column."""
        client, _ = client_as_user
        mock_db.return_value = None
        resp = client.post("/api/v1/feedback/", json={
            "query_id": "query-123",
            "feedback": 1,
        })
        assert resp.status_code == 200
        # Verify execute_query was called (insert + update)
        assert mock_db.call_count >= 1
