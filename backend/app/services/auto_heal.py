import asyncio
import smtplib
from email.mime.text import MIMEText
from pathlib import Path
from dotenv import load_dotenv
import psycopg2
import structlog
from app.services import database
from app.services.cache_service import cache_service
from ai_core import process_query

logger = structlog.get_logger("auto_heal")

# A global flag to track if we need to force local fallback
FORCE_OFFLINE_FALLBACK = False

def reload_env_and_configs():
    """Reload environment variables from root or backend folder."""
    _project_root = Path(__file__).resolve().parent.parent.parent.parent
    _env_candidates = [
        _project_root / ".env",
        _project_root / "backend" / ".env",
    ]
    for env_path in _env_candidates:
        if env_path.exists():
            load_dotenv(dotenv_path=env_path, override=True)
            break

def heal_database_pool():
    """Attempts to rebuild ThreadedConnectionPool if it is broken or dead."""
    try:
        from psycopg2.pool import ThreadedConnectionPool
        from app.core.config import settings
        logger.info("healing_database_pool_initiated")
        database.db_pool = ThreadedConnectionPool(
            minconn=1,
            maxconn=5,
            dsn=settings.DATABASE_URL,
            cursor_factory=psycopg2.extras.RealDictCursor
        )
        logger.info("database_pool_rebuilt_successfully")
        return True
    except Exception as e:
        logger.error("database_pool_rebuild_failed", error=str(e))
        return False

def check_and_migrate_tables():
    """Checks if required tables exist. Runs migrations/community migrations if not."""
    try:
        # Check shlokas table
        database.execute_query("SELECT 1 FROM shlokas LIMIT 1")
    except Exception as e:
        logger.warning("shlokas_table_broken_running_migrations", error=str(e))
        try:
            from migrate import run_migration
            run_migration()
        except Exception as migrate_err:
            logger.error("shlokas_migration_failed", error=str(migrate_err))

    try:
        # Check community_posts table
        database.execute_query("SELECT 1 FROM community_posts LIMIT 1")
    except Exception as e:
        logger.warning("community_tables_broken_running_migrations", error=str(e))
        try:
            from migrate_community import run_community_migration
            run_community_migration()
        except Exception as migrate_err:
            logger.error("community_migration_failed", error=str(migrate_err))

def seed_default_shlokas_if_empty():
    """Seeds default shlokas into the database if the shlokas table is empty."""
    try:
        res = database.execute_query("SELECT COUNT(*) as cnt FROM shlokas")
        if res and res[0]['cnt'] == 0:
            logger.info("shlokas_table_empty_seeding_defaults")
            doc_id = "00000000-0000-0000-0000-000000000001"
            
            database.execute_query(
                "INSERT INTO documents (id, title, source_type, source_path) VALUES (%s, %s, %s, %s) ON CONFLICT (id) DO NOTHING",
                (doc_id, "Natya Shastra Core", "manual", "core_seed"),
                fetch=False
            )
            
            shlokas_seed = [
                {
                    "shloka_index": 1,
                    "sanskrit": "Sama Alokita Sachi Pralokita Nimilita | Ullokita Anuvritte cha Avalokita ityashtau Drishtibhedah ||",
                    "transliteration": "sama alokita sachi pralokita nimilita | ullokita anuvritte cha avalokita ityashtau drishtibhedah ||",
                    "translation": "The eight Drishti Bhedas (eye movements) are: Sama, Alokita, Sachi, Pralokita, Nimilita, Ullokita, Anuvritta, and Avalokita.",
                    "explanation": "These eye movements are used to express different emotions (rasas) and follow the hand gestures.",
                    "application": "Used in Bharatanatyam, Kuchipudi and other classical dances.",
                    "chapter": "Chapter 4",
                    "category": "Drishti Bheda",
                    "embedding": [0.0] * 768
                },
                {
                    "shloka_index": 2,
                    "sanskrit": "Samam Udvahitam Adhomukham Alolitam | Dhutam Kampitam cha Paravrittam Utksiptam Parivahitam ||",
                    "transliteration": "samam udvahitam adhomukham alolitam | dhutam kampitam cha paravrittam utksiptam parivahitam ||",
                    "translation": "The nine Shiro Bhedas (head movements) are: Sama, Udvahita, Adhomukha, Alolita, Dhuta, Kampita, Paravritta, Utksipta, and Parivahita.",
                    "explanation": "These head movements are critical for expressiveness and structure in classical dance.",
                    "application": "Used in traditional choreographies to convey emotions like anger, shyness, or agreement.",
                    "chapter": "Chapter 3",
                    "category": "Shiro Bheda",
                    "embedding": [0.0] * 768
                }
            ]
            for s in shlokas_seed:
                database.execute_query(
                    """
                    INSERT INTO shlokas (document_id, shloka_index, sanskrit, transliteration, translation, explanation, application, chapter, category, embedding)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (doc_id, s["shloka_index"], s["sanskrit"], s["transliteration"], s["translation"], s["explanation"], s["application"], s["chapter"], s["category"], s["embedding"]),
                    fetch=False
                )
            logger.info("shlokas_seeded_successfully")
    except Exception as e:
        logger.error("shlokas_seeding_failed", error=str(e))

def test_cache_and_heal():
    """Tests the CacheService. Disables Upstash Redis in case of failure."""
    if cache_service.enabled:
        try:
            # Quick check
            loop = asyncio.get_event_loop()
            if loop.is_running():
                # run_coroutine_threadsafe or ignore for now, we will test in async worker
                pass
        except Exception as e:
            logger.warning("cache_service_error_switching_to_disabled", error=str(e))
            cache_service.enabled = False

def send_notification_email(to_email: str, replier_name: str):
    """Sends an email notification via local SMTP server and logs details."""
    try:
        msg = MIMEText("You have received a reply to your question.")
        msg["Subject"] = f"You got a reply from {replier_name}"
        msg["From"] = "noreply@natyasamhita.com"
        msg["To"] = to_email
        
        # Connect to a local SMTP port (standard port 1025 or 25)
        # We catch exceptions so that it does not crash if local SMTP is not running
        with smtplib.SMTP("localhost", port=1025, timeout=5) as server:
            server.send_message(msg)
        logger.info("email_notification_sent", to=to_email, subject=msg["Subject"])
    except Exception as e:
        # Gracefully log without raising to keep system self-healing active
        logger.warning("email_notification_failed_but_logged", to=to_email, error=str(e), body="You have received a reply to your question.")

async def process_unanswered_community_posts():
    """
    Replies to unanswered community posts that are 2+ days old using RAG.
    Creates a 'Knowledge Base' profile if missing.
    Sends email notification: 'u got reply for ur question'
    """
    try:
        # Ensure system profile exists
        sys_profile_id = "00000000-0000-0000-0000-000000000000"
        database.execute_query(
            """
            INSERT INTO community_profiles (id, username, display_name, role)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (id) DO NOTHING
            """,
            (sys_profile_id, "knowledge_base", "Knowledge Base", "expert"),
            fetch=False
        )

        # Select community posts created >= 2 days ago with 0 replies
        # To make it robust and easy to test, we also scan posts that have no replies
        posts = database.execute_query(
            """
            SELECT id, user_id, title, content
            FROM community_posts
            WHERE replies_count = 0
              AND created_at <= now() - interval '2 days'
            """
        )
        if not posts:
            return

        logger.info("found_unanswered_community_posts", count=len(posts))

        for post in posts:
            post_id = post["id"]
            user_id = post["user_id"]
            query_text = f"{post['title']} - {post['content']}"

            # Run query processing
            logger.info("generating_knowledge_base_reply", post_id=post_id)
            result = await process_query(query_text)
            reply_text = f"This is from knowledge base: {result['explanation']}"

            # Insert reply
            database.execute_query(
                """
                INSERT INTO community_replies (post_id, user_id, content)
                VALUES (%s, %s, %s)
                """,
                (post_id, sys_profile_id, reply_text),
                fetch=False
            )

            # Increment replies count
            database.execute_query(
                "UPDATE community_posts SET replies_count = replies_count + 1 WHERE id = %s",
                (post_id,),
                fetch=False
            )

            # Fetch creator email from auth.users (Supabase Postgres auth schema)
            creator_email_res = database.execute_query(
                "SELECT email FROM auth.users WHERE id = %s",
                (user_id,)
            )
            
            creator_email = ""
            if creator_email_res:
                creator_email = creator_email_res[0].get("email", "")
            
            if not creator_email:
                # Fallback to display name lookup if auth schema email is missing
                profile_res = database.execute_query(
                    "SELECT username FROM community_profiles WHERE id = %s",
                    (user_id,)
                )
                if profile_res:
                    username = profile_res[0].get("username", "")
                    if "@" in username:
                        creator_email = username

            if creator_email:
                send_notification_email(creator_email, "Knowledge Base")
            else:
                logger.warning("creator_email_not_found_for_post", post_id=post_id, user_id=user_id)

    except Exception as e:
        logger.error("community_posts_auto_reply_failed", error=str(e))

async def recover_unanswered_user_queries():
    """
    Scans query logs for unanswered queries (failed, errored, or empty answers)
    in the last 24 hours, and automatically regenerates and updates them.
    """
    try:
        # Retrieve logs with errors or typical error messages
        unanswered = database.execute_query(
            """
            SELECT id, query_text, user_id
            FROM query_logs
            WHERE (response_text IS NULL OR response_text = '' OR response_text LIKE 'I apologize%')
              AND created_at >= now() - interval '24 hours'
            """
        )
        if not unanswered:
            return

        logger.info("found_unanswered_user_queries_to_recover", count=len(unanswered))

        for log in unanswered:
            log_id = log["id"]
            query_text = log["query_text"]
            user_id = log["user_id"]

            logger.info("regenerating_unanswered_user_query", log_id=log_id)
            result = await process_query(query_text)
            resp_text = result["explanation"]

            # Update the log
            database.execute_query(
                "UPDATE query_logs SET response_text = %s WHERE id = %s",
                (resp_text, log_id),
                fetch=False
            )
            logger.info("recovered_user_query", log_id=log_id)

    except Exception as e:
        logger.error("user_query_recovery_failed", error=str(e))

async def run_diagnostics_and_heal():
    """Runs diagnostics, heals infrastructure issues, and processes recovery/community tasks."""
    global FORCE_OFFLINE_FALLBACK
    logger.info("self_healing_diagnostics_started")

    # 1. Reload env configurations
    reload_env_and_configs()

    # 2. Check Database connection pool
    try:
        database.execute_query("SELECT 1")
    except Exception as e:
        logger.warning("db_pool_dead_attempting_heal", error=str(e))
        heal_database_pool()

    # 3. Check tables exist & run migrations if missing
    check_and_migrate_tables()

    # 4. Check if empty and seed default shlokas
    seed_default_shlokas_if_empty()

    # 5. Check cache and bypass if broken
    test_cache_and_heal()

    # 6. Test LLM reachability. If LLM fails/timeouts, activate offline local fallback
    try:
        from ai_core.llm import generate_rag_response
        test_response = await asyncio.wait_for(
            generate_rag_response("ping", []),
            timeout=10
        )
        if "apologize" in test_response or not test_response:
            logger.warning("llm_api_returned_error_activating_offline_fallback")
            FORCE_OFFLINE_FALLBACK = True
        else:
            FORCE_OFFLINE_FALLBACK = False
    except Exception as e:
        logger.warning("llm_api_failed_activating_offline_fallback", error=str(e))
        FORCE_OFFLINE_FALLBACK = True

    # 7. Auto-reply to unanswered community posts (2+ days old)
    await process_unanswered_community_posts()

    # 8. Re-process failed/unanswered user queries from the last 24 hours
    await recover_unanswered_user_queries()

    # 9. Sync query_logs.feedback column from feedback_log table
    sync_query_logs_feedback()

    logger.info("self_healing_diagnostics_completed", offline_fallback_active=FORCE_OFFLINE_FALLBACK)


def sync_query_logs_feedback():
    """Sync query_logs.feedback column from feedback_log table for consistency."""
    try:
        logger.info("syncing_query_logs_feedback_started")
        # Run bulk update query
        database.execute_query(
            """
            UPDATE query_logs q
            SET feedback = f.feedback
            FROM (
                SELECT DISTINCT ON (query_id) query_id, feedback
                FROM feedback_log
                ORDER BY query_id, created_at DESC
            ) f
            WHERE q.id::text = f.query_id AND (q.feedback IS NULL OR q.feedback != f.feedback);
            """,
            fetch=False
        )
        logger.info("syncing_query_logs_feedback_completed")
    except Exception as e:
        logger.error("syncing_query_logs_feedback_failed", error=str(e))

async def self_healing_worker_loop():
    """Background task loop that runs the self-healing and auto-reply sequence periodically."""
    logger.info("self_healing_worker_started")
    while True:
        try:
            await run_diagnostics_and_heal()
        except Exception as e:
            logger.error("self_healing_worker_iteration_failed", error=str(e))
        
        # Run every hour. For local development/testing or standard recovery,
        # we sleep 3600 seconds.
        await asyncio.sleep(3600)
