"""
Shared fixtures for Backend integration tests.
Provides FastAPI TestClient, mock DB, mock cache, and mock auth.
"""

import pytest
from unittest.mock import patch, MagicMock, AsyncMock
from fastapi.testclient import TestClient
import json


# ── Mock User Fixtures ─────────────────────────────────────

MOCK_USER = {
    "id": "user-001",
    "email": "test@example.com",
    "app_metadata": {"role": "user"},
}

MOCK_ADMIN = {
    "id": "admin-001",
    "email": "admin@example.com",
    "app_metadata": {"role": "admin"},
}

MOCK_SUPER_ADMIN = {
    "id": "super-001",
    "email": "super@example.com",
    "app_metadata": {"role": "super_admin"},
}

MOCK_MODERATOR = {
    "id": "mod-001",
    "email": "mod@example.com",
    "app_metadata": {"role": "moderator"},
}


def _make_auth_override(user_dict):
    """Create a dependency override that returns a specific user."""
    async def _override():
        return user_dict
    return _override


@pytest.fixture
def mock_execute_query():
    """Patch execute_query globally for all router tests."""
    with patch("app.services.database.execute_query") as mock:
        mock.return_value = []
        yield mock


@pytest.fixture
def mock_cache():
    """Patch cache_service globally."""
    with patch("app.services.cache_service.cache_service") as mock:
        mock.get_cached_query = AsyncMock(return_value=None)
        mock.set_cached_query = AsyncMock()
        mock.clear_all = AsyncMock()
        mock.enabled = True
        mock.client = MagicMock()
        mock.client.ping = AsyncMock()
        yield mock


@pytest.fixture
def client_as_user(mock_execute_query, mock_cache):
    """FastAPI TestClient authenticated as regular user."""
    from app.main import app
    from app.core.auth import get_current_user
    app.dependency_overrides[get_current_user] = _make_auth_override(MOCK_USER)
    client = TestClient(app, raise_server_exceptions=False)
    yield client, mock_execute_query
    app.dependency_overrides.clear()


@pytest.fixture
def client_as_admin(mock_execute_query, mock_cache):
    """FastAPI TestClient authenticated as admin."""
    from app.main import app
    from app.core.auth import get_current_user, require_admin, require_any_admin
    override = _make_auth_override(MOCK_ADMIN)
    app.dependency_overrides[get_current_user] = override
    app.dependency_overrides[require_admin] = override
    app.dependency_overrides[require_any_admin] = override
    client = TestClient(app, raise_server_exceptions=False)
    yield client, mock_execute_query
    app.dependency_overrides.clear()


@pytest.fixture
def client_as_super_admin(mock_execute_query, mock_cache):
    """FastAPI TestClient authenticated as super_admin."""
    from app.main import app
    from app.core.auth import (
        get_current_user, require_admin, require_super_admin, require_any_admin
    )
    override = _make_auth_override(MOCK_SUPER_ADMIN)
    app.dependency_overrides[get_current_user] = override
    app.dependency_overrides[require_admin] = override
    app.dependency_overrides[require_super_admin] = override
    app.dependency_overrides[require_any_admin] = override
    client = TestClient(app, raise_server_exceptions=False)
    yield client, mock_execute_query
    app.dependency_overrides.clear()


@pytest.fixture
def client_unauthenticated():
    """FastAPI TestClient with no auth — should get 401."""
    from app.main import app
    app.dependency_overrides.clear()
    client = TestClient(app, raise_server_exceptions=False)
    yield client
    app.dependency_overrides.clear()
