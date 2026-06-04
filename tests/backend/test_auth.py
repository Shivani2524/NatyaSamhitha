"""
Tests for backend/app/core/auth.py — Token validation & RBAC.
"""

import pytest
from unittest.mock import patch, MagicMock, AsyncMock
from fastapi import HTTPException


class TestGetCurrentUser:
    @patch("app.core.auth.httpx.AsyncClient")
    @pytest.mark.asyncio
    async def test_valid_bearer_token(self, mock_client_class):
        """Valid token → returns user dict."""
        mock_client = AsyncMock()
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "id": "user-123",
            "email": "test@test.com",
            "app_metadata": {"role": "user"},
        }
        mock_client.get.return_value = mock_resp
        mock_client_class.return_value.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client_class.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_request = MagicMock()
        mock_request.headers = {"Authorization": "Bearer valid-token-123"}

        from app.core.auth import get_current_user
        user = await get_current_user(mock_request)
        assert user["id"] == "user-123"
        assert user["_role"] == "user"

    @pytest.mark.asyncio
    async def test_missing_authorization_header(self):
        """No Authorization header → 401."""
        mock_request = MagicMock()
        mock_request.headers = {}

        from app.core.auth import get_current_user
        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(mock_request)
        assert exc_info.value.status_code == 401

    @pytest.mark.asyncio
    async def test_malformed_token_no_bearer_prefix(self):
        """Token without 'Bearer ' prefix → 401."""
        mock_request = MagicMock()
        mock_request.headers = {"Authorization": "just-a-token"}

        from app.core.auth import get_current_user
        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(mock_request)
        assert exc_info.value.status_code == 401

    @patch("app.core.auth.httpx.AsyncClient")
    @pytest.mark.asyncio
    async def test_expired_token_rejected(self, mock_client_class):
        """Expired/invalid token (Supabase 401) → 401."""
        mock_client = AsyncMock()
        mock_resp = MagicMock()
        mock_resp.status_code = 401
        mock_client.get.return_value = mock_resp
        mock_client_class.return_value.__aenter__ = AsyncMock(return_value=mock_client)
        mock_client_class.return_value.__aexit__ = AsyncMock(return_value=False)

        mock_request = MagicMock()
        mock_request.headers = {"Authorization": "Bearer expired-token"}

        from app.core.auth import get_current_user
        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(mock_request)
        assert exc_info.value.status_code == 401


class TestRoleHierarchy:
    def test_role_ordering(self):
        """Role hierarchy: super_admin > admin > moderator > user."""
        from app.core.auth import ROLE_HIERARCHY, has_permission
        
        # Test hierarchy ordering directly
        assert ROLE_HIERARCHY["super_admin"] > ROLE_HIERARCHY["admin"]
        assert ROLE_HIERARCHY["admin"] > ROLE_HIERARCHY["moderator"]
        assert ROLE_HIERARCHY["moderator"] > ROLE_HIERARCHY["user"]
        
        # Test has_permission helper
        super_admin_user = {"_role": "super_admin"}
        admin_user = {"_role": "admin"}
        mod_user = {"_role": "moderator"}
        normal_user = {"_role": "user"}

        assert has_permission(super_admin_user, "admin") is True
        assert has_permission(admin_user, "super_admin") is False
        assert has_permission(admin_user, "moderator") is True
        assert has_permission(mod_user, "admin") is False
        assert has_permission(normal_user, "moderator") is False
        assert has_permission(normal_user, "user") is True

    def test_require_admin_blocks_user(self, client_as_user):
        """Regular user accessing admin endpoint → 403."""
        client, _ = client_as_user
        response = client.post("/api/v1/admin/cache/clear")
        assert response.status_code == 403

    def test_require_super_admin_blocks_admin(self, client_as_admin):
        """Admin accessing super_admin endpoint → 403."""
        client, _ = client_as_admin
        response = client.post("/api/v1/admin/users/123/role", json={"role": "admin"})
        assert response.status_code == 403
