"""
Migration: Add guru_applications table.

Usage:
    cd /mnt/projects/Projects/NatyaSamhita
    python backend/migrate_guru.py
"""

import psycopg2
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
from app.core.config import settings


def run():
    print("Connecting to database...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    conn.autocommit = True

    try:
        with conn.cursor() as cur:
            print("Creating guru_applications table...")
            cur.execute("""
                CREATE TABLE IF NOT EXISTS guru_applications (
                    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
                    academy_reg  TEXT NOT NULL DEFAULT '',
                    status       TEXT NOT NULL DEFAULT 'pending'
                                 CHECK (status IN ('pending', 'approved', 'rejected')),
                    reviewed_by  UUID REFERENCES auth.users(id),
                    reviewed_at  TIMESTAMPTZ,
                    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
                );
            """)

            cur.execute("""
                CREATE INDEX IF NOT EXISTS guru_applications_user_id_idx
                ON guru_applications(user_id);
            """)
            cur.execute("""
                CREATE INDEX IF NOT EXISTS guru_applications_status_idx
                ON guru_applications(status);
            """)

            print("✅ guru_applications table ready.")

    except Exception as e:
        print(f"❌ Migration failed: {e}")
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    run()
