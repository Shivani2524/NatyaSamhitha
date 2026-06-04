import hashlib
import json
import time
from typing import Any, Dict, Optional
from upstash_redis.asyncio import Redis
from ai_core.config import ai_settings
import structlog

logger = structlog.get_logger("cache")

class CacheService:
    def __init__(self):
        self.url = ai_settings.UPSTASH_REDIS_REST_URL.strip('"\'') if ai_settings.UPSTASH_REDIS_REST_URL else ""
        self.token = ai_settings.UPSTASH_REDIS_REST_TOKEN.strip('"\'') if ai_settings.UPSTASH_REDIS_REST_TOKEN else ""
        self.client = None
        self.enabled = False
        
        # L1 Local Memory Cache: dict of {key: {"value": dict, "expire_at": float}}
        self._l1_cache: Dict[str, Dict[str, Any]] = {}

        if self.url and self.token:
            try:
                self.client = Redis(url=self.url, token=self.token)
                self.enabled = True
            except Exception as e:
                logger.error("redis_init_failed", error=str(e))

    def _generate_key(self, query: str) -> str:
        """Generate a consistent cache key for a given query."""
        normalized_query = query.strip().lower()
        query_hash = hashlib.md5(normalized_query.encode("utf-8")).hexdigest()
        return f"natya:query:{query_hash}"

    async def get_cached_query(self, query: str) -> Optional[Dict[str, Any]]:
        """Retrieve cached query response from L1 (Memory) or L2 (Redis)."""
        key = self._generate_key(query)
        
        # 1. Check L1 Memory Cache (Sub-millisecond latency)
        now = time.time()
        if key in self._l1_cache:
            entry = self._l1_cache[key]
            if entry["expire_at"] > now:
                logger.info("l1_cache_hit", query=query[:50])
                # Return a deepcopy/copy of cached data to prevent mutability issues
                return json.loads(json.dumps(entry["value"]))
            else:
                # Evict expired L1 entry
                del self._l1_cache[key]

        if not self.enabled or not self.client:
            return None

        # 2. Check L2 Redis Cache
        try:
            cached_data = await self.client.get(key)
            if cached_data:
                # upstash-redis auto-deserializes JSON if it can, but let's be safe
                if isinstance(cached_data, str):
                    parsed_data = json.loads(cached_data)
                else:
                    parsed_data = cached_data
                
                # Hydrate L1 cache (default L1 TTL of 1 hour to prevent memory bloat)
                self._l1_cache[key] = {
                    "value": parsed_data,
                    "expire_at": now + 3600
                }
                logger.info("l2_cache_hit", query=query[:50])
                return parsed_data
        except Exception as e:
            logger.warning("cache_get_error", error=str(e))
        return None

    async def set_cached_query(self, query: str, response_data: Dict[str, Any], ttl: int = 86400):
        """Store the query response in both L1 (Memory) and L2 (Redis)."""
        key = self._generate_key(query)
        now = time.time()
        
        # 1. Save to L1 Memory Cache (expires in min(ttl, 1 hour) to keep footprint low)
        l1_ttl = min(ttl, 3600)
        self._l1_cache[key] = {
            "value": response_data,
            "expire_at": now + l1_ttl
        }

        if not self.enabled or not self.client:
            return
        
        # 2. Save to L2 Redis Cache
        try:
            await self.client.set(key, json.dumps(response_data), ex=ttl)
        except Exception as e:
            logger.warning("cache_set_error", error=str(e))

    async def clear_all(self):
        """Flush all keys from L1 Memory and L2 Redis Cache."""
        # 1. Clear local memory cache
        self._l1_cache.clear()
        logger.info("l1_cache_cleared")

        if not self.enabled or not self.client:
            return
        
        # 2. Clear remote Redis cache
        try:
            await self.client.flushdb()
            logger.info("l2_cache_flushed")
        except Exception as e:
            logger.error("cache_flush_error", error=str(e))
            raise

# Global singleton
cache_service = CacheService()
