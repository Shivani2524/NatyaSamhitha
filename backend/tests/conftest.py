import pytest
import os
from unittest.mock import MagicMock, patch

# Force test settings before importing app
os.environ["DATABASE_URL"] = "postgresql://test_user:test_pass@localhost:5432/test_db"
os.environ["SUPABASE_URL"] = "https://test.supabase.co"
os.environ["SUPABASE_ANON_KEY"] = "test-anon-key"
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = "test-service-key"
os.environ["OPENROUTER_API_KEY"] = "test-openrouter-key"
os.environ["UPSTASH_REDIS_URL"] = "https://test-redis.upstash.io"
os.environ["UPSTASH_REDIS_TOKEN"] = "test-redis-token"

from fastapi.testclient import TestClient
from backend.app.main import app

@pytest.fixture(scope="session")
def client():
    """
    Test client for FastAPI app.
    """
    with TestClient(app) as c:
        yield c

@pytest.fixture
def mock_db():
    """
    Fixture to mock database execute_query.
    """
    with patch("backend.app.services.database.execute_query") as mock:
        yield mock

@pytest.fixture
def mock_redis():
    """
    Fixture to mock Upstash Redis services.
    """
    with patch("backend.app.services.cache_service.cache_get") as mock_get, \
         patch("backend.app.services.cache_service.cache_set") as mock_set:
        yield {
            "get": mock_get,
            "set": mock_set
        }
