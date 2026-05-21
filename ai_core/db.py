import psycopg2
from psycopg2.pool import ThreadedConnectionPool
from psycopg2.extras import RealDictCursor
from ai_core.config import ai_settings
from typing import Optional, List, Dict, Any, cast
import structlog

logger = structlog.get_logger("ai_database")

# Initialize the pool lazily or on import
try:
    db_pool = ThreadedConnectionPool(
        minconn=2,
        maxconn=15,
        dsn=ai_settings.DATABASE_URL,
        cursor_factory=RealDictCursor
    )
    logger.info("ai_db_pool_initialized", minconn=2, maxconn=15)
except Exception as e:
    logger.error("ai_db_pool_init_failed", error=str(e))
    db_pool = None


def get_db_connection():
    """
    Returns a raw psycopg2 connection.
    If the pool is available, leases from pool; otherwise fallback to new connection.
    """
    if db_pool:
        return db_pool.getconn()
    return psycopg2.connect(ai_settings.DATABASE_URL, cursor_factory=RealDictCursor)


def execute_query(query: str, params: Optional[tuple] = None, fetch: bool = True) -> Optional[List[Dict[str, Any]]]:
    """Execute a SQL query using connection pooling and optionally fetch results."""
    use_pool = db_pool is not None
    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(query, params)
            if fetch:
                results = cur.fetchall()
            else:
                results = None
            conn.commit()
        return cast(Optional[List[Dict[str, Any]]], results)
    except Exception as e:
        try:
            conn.rollback()
        except Exception:
            pass
        raise e
    finally:
        if use_pool:
            db_pool.putconn(conn)
        else:
            conn.close()

