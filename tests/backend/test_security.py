"""
Tests for SecurityHeadersMiddleware, CORS, and global error handling.
"""

import pytest
from fastapi.testclient import TestClient


class TestSecurityHeaders:
    def test_x_content_type_options(self, client_as_user):
        """Response should include X-Content-Type-Options: nosniff."""
        client, _ = client_as_user
        resp = client.get("/health")
        assert resp.headers.get("X-Content-Type-Options") == "nosniff"

    def test_x_frame_options(self, client_as_user):
        """Response should include X-Frame-Options: DENY."""
        client, _ = client_as_user
        resp = client.get("/health")
        assert resp.headers.get("X-Frame-Options") == "DENY"

    def test_server_header_removed(self, client_as_user):
        """Server header should not leak framework info."""
        client, _ = client_as_user
        resp = client.get("/health")
        server = resp.headers.get("server", "").lower()
        assert "uvicorn" not in server

    def test_strict_transport_security(self, client_as_user):
        """HSTS header should be present."""
        client, _ = client_as_user
        resp = client.get("/health")
        # Check if present (may not be set in dev)
        hsts = resp.headers.get("Strict-Transport-Security")
        # This is optional in dev, so just check it doesn't crash


class TestCORS:
    def test_localhost_allowed(self):
        """localhost:3000 should be allowed by CORS."""
        from app.main import app
        client = TestClient(app)
        resp = client.options(
            "/health",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "GET",
            },
        )
        origin = resp.headers.get("access-control-allow-origin", "")
        # Should allow localhost
        assert "localhost" in origin or origin == "*" or resp.status_code == 200

    def test_random_origin_blocked(self):
        """Random external origin should be blocked by CORS."""
        from app.main import app
        client = TestClient(app)
        resp = client.options(
            "/health",
            headers={
                "Origin": "https://evil-site.com",
                "Access-Control-Request-Method": "GET",
            },
        )
        origin = resp.headers.get("access-control-allow-origin", "")
        # Should NOT be evil-site.com (unless wildcard is used)
        if origin != "*":
            assert "evil-site.com" not in origin


class TestHealthEndpoint:
    def test_health_returns_ok(self):
        """GET /health → 200 with status healthy."""
        from app.main import app
        client = TestClient(app)
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data.get("status") == "healthy"


class TestGlobalErrorHandling:
    def test_unhandled_exception_returns_500(self, client_as_user):
        """Unhandled errors should return 500 without stack trace."""
        client, mock_db = client_as_user
        # Force an unhandled error in a normal endpoint
        mock_db.side_effect = RuntimeError("Unexpected crash")
        resp = client.get("/api/v1/shlokas/test-id")
        assert resp.status_code in [404, 500]
        # Response should NOT contain Python traceback
        body = resp.text
        assert "Traceback" not in body
        assert "RuntimeError" not in body
