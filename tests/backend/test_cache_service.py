"""
Tests for backend/app/services/cache_service.py — Multi-tier caching.
"""

import pytest
from unittest.mock import patch, MagicMock, AsyncMock
import time
import json


class TestCacheServiceL1:
    @patch("app.services.cache_service.Redis")
    async def test_l1_cache_hit(self, mock_redis):
        """L1 memory cache hit returns data immediately."""
        from app.services.cache_service import CacheService
        svc = CacheService()
        key = svc._generate_key("test_query")
        svc._l1_cache[key] = {
            "value": {"result": "cached"},
            "expire_at": time.time() + 300,
        }

        result = await svc.get_cached_query("test_query")
        assert result == {"result": "cached"}

    @patch("app.services.cache_service.Redis")
    async def test_l1_cache_expired_evicted(self, mock_redis):
        """Expired L1 entry should be evicted and return None."""
        from app.services.cache_service import CacheService
        svc = CacheService()
        key = svc._generate_key("expired_query")
        svc._l1_cache[key] = {
            "value": {"result": "old"},
            "expire_at": time.time() - 10,  # Expired 10s ago
        }

        result = await svc.get_cached_query("expired_query")
        # Should have evicted
        assert key not in svc._l1_cache
        assert result is None

    @patch("app.services.cache_service.Redis")
    async def test_cache_miss_returns_none(self, mock_redis):
        """Key not in L1 or L2 → None."""
        from app.services.cache_service import CacheService
        svc = CacheService()
        svc.client = None
        svc.enabled = False

        result = await svc.get_cached_query("nonexistent")
        assert result is None


class TestCacheServiceL2:
    @patch("app.services.cache_service.Redis")
    async def test_l2_hit_hydrates_l1(self, mock_redis):
        """L2 Redis hit should populate L1 cache."""
        mock_client = AsyncMock()
        mock_client.get = AsyncMock(return_value=json.dumps({"result": "from_redis"}))

        from app.services.cache_service import CacheService
        svc = CacheService()
        svc.client = mock_client
        svc.enabled = True

        result = await svc.get_cached_query("redis_query")
        assert result == {"result": "from_redis"}
        key = svc._generate_key("redis_query")
        assert key in svc._l1_cache
        assert svc._l1_cache[key]["value"] == {"result": "from_redis"}


class TestCacheServiceWrite:
    @patch("app.services.cache_service.Redis")
    async def test_set_stores_in_l1(self, mock_redis):
        """set_cached_query should store in L1."""
        from app.services.cache_service import CacheService
        svc = CacheService()
        svc.client = AsyncMock()
        svc.enabled = True

        await svc.set_cached_query("write_key", {"data": "value"})
        key = svc._generate_key("write_key")
        assert key in svc._l1_cache
        assert svc._l1_cache[key]["value"] == {"data": "value"}

    @patch("app.services.cache_service.Redis")
    async def test_clear_all_empties_l1(self, mock_redis):
        """clear_all should empty L1 cache dict."""
        from app.services.cache_service import CacheService
        svc = CacheService()
        key1 = svc._generate_key("key1")
        key2 = svc._generate_key("key2")
        svc._l1_cache[key1] = {"value": "v1", "expire_at": time.time() + 300}
        svc._l1_cache[key2] = {"value": "v2", "expire_at": time.time() + 300}
        svc.client = AsyncMock()
        svc.enabled = True

        await svc.clear_all()
        assert len(svc._l1_cache) == 0


class TestCacheServiceResilience:
    @patch("app.services.cache_service.Redis")
    async def test_redis_disabled_l1_only(self, mock_redis):
        """With Redis disabled, should work with L1 only."""
        from app.services.cache_service import CacheService
        svc = CacheService()
        svc.enabled = False
        svc.client = None

        # Set should not crash
        await svc.set_cached_query("l1_only", {"data": "test"})
        result = await svc.get_cached_query("l1_only")
        # L1 should still work
        assert result == {"data": "test"}
        key = svc._generate_key("l1_only")
        assert key in svc._l1_cache

    @patch("app.services.cache_service.Redis")
    async def test_redis_connection_error_graceful(self, mock_redis):
        """Redis connection error should not crash, returns None."""
        mock_client = AsyncMock()
        mock_client.get = AsyncMock(side_effect=Exception("Redis down"))

        from app.services.cache_service import CacheService
        svc = CacheService()
        svc.client = mock_client
        svc.enabled = True

        result = await svc.get_cached_query("any_key")
        # Should not raise, just return None
        assert result is None
