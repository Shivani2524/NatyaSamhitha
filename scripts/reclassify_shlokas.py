#!/usr/bin/env python3
"""
Option B-Lite: Re-classify existing shloka chunks.

Reads the 1,000 existing rows from the shlokas table, sends each chunk's
raw text to DeepSeek Chat to separate it into proper fields:
  - sanskrit    → Devanagari text only (or NULL)
  - shloka_iast → IAST transliteration only (or NULL)
  - translation → English translation / commentary
  - chapter     → Chapter name / number

No re-embedding or Vision OCR needed — just field reclassification.

Usage:
    cd NatyaSamhita
    python -m scripts.reclassify_shlokas            # full run (all 1,000 rows)
    python -m scripts.reclassify_shlokas --limit 5  # test run (5 rows)
    python -m scripts.reclassify_shlokas --dry-run  # preview without writing
"""

import argparse
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from openai import OpenAI
from ai_core.config import ai_settings
from ai_core.db import get_db_connection

# ── Configuration ──────────────────────────────────────────────────────────────

MODEL = "deepseek/deepseek-chat"  # Cheap & fast — ~$0.14/1M input tokens
MAX_WORKERS = 5                    # Concurrent API calls
BATCH_SIZE = 50                    # Commit to DB every N rows

CLASSIFY_PROMPT = """\
You are a Sanskrit text classification expert. I will give you a raw text chunk
from a Natya Shastra manuscript. Your job is to separate it into structured fields.

RULES:
1. "sanskrit": Extract ONLY lines written in Devanagari script (Unicode range U+0900–U+097F).
   If there is no Devanagari text, set to null.
2. "shloka_iast": Extract ONLY standalone Sanskrit verses/shlokas written in IAST
   (Latin script with diacritical marks like ā, ī, ū, ṛ, ś, ṣ, ṇ, ṭ, ḍ, ṃ, ḥ).
   This should be actual Sanskrit verses in IAST, NOT English sentences that happen
   to contain a few IAST terms. If none exist, set to null.
3. "translation": Extract the English translation, commentary, and footnotes.
   This is the primary content of most chunks. Clean up markdown artifacts
   (remove ## headers, **, etc.) but keep verse numbers (e.g., "117. A woman who...").
4. "chapter": Extract the chapter name or number if mentioned (e.g., "Chapter Thirteen"
   or "XIII"). If not mentioned in this chunk, set to null.

RESPOND WITH ONLY a valid JSON object, nothing else:
{"sanskrit": "...", "shloka_iast": "...", "translation": "...", "chapter": "..."}
"""


# ── API Client ─────────────────────────────────────────────────────────────────

def create_client() -> OpenAI:
    return OpenAI(
        api_key=ai_settings.OPENROUTER_API_KEY,
        base_url=ai_settings.OPENROUTER_BASE_URL,
    )


def classify_chunk(client: OpenAI, raw_text: str, row_id: str) -> dict | None:
    """Send a single chunk to DeepSeek for field classification."""
    try:
        response = client.chat.completions.create(
            model=MODEL,
            messages=[
                {"role": "system", "content": CLASSIFY_PROMPT},
                {"role": "user", "content": raw_text[:2000]},  # Cap input length
            ],
            max_tokens=1500,
            temperature=0.0,
            response_format={"type": "json_object"},
        )

        # Guard against empty/null responses (e.g., credits exhausted)
        if not response.choices or response.choices[0].message is None:
            print(f"   ✗ Empty response for {row_id[:8]}... (credits may be exhausted)")
            return None

        content = response.choices[0].message.content or "{}"

        # Parse the JSON response
        result = json.loads(content)
        return {
            "id": row_id,
            "sanskrit": result.get("sanskrit") or None,
            "shloka_iast": result.get("shloka_iast") or None,
            "translation": result.get("translation") or None,
            "chapter": result.get("chapter") or None,
        }

    except json.JSONDecodeError as e:
        print(f"   ⚠ JSON parse error for {row_id[:8]}...: {e}")
        return None
    except Exception as e:
        if "429" in str(e) or "rate" in str(e).lower():
            print(f"   ⏳ Rate limited, waiting 10s...")
            time.sleep(10)
            return classify_chunk(client, raw_text, row_id)  # retry once
        print(f"   ✗ API error for {row_id[:8]}...: {e}")
        return None


# ── Database Operations ────────────────────────────────────────────────────────

def fetch_all_shlokas(limit: int | None = None, skip_done: bool = False) -> list[dict]:
    """Fetch shloka rows from the database. Optionally skip already-classified rows."""
    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            query = "SELECT id, translation FROM shlokas"
            if skip_done:
                # If both are NULL, it's likely not processed yet.
                query += " WHERE sanskrit IS NULL AND shloka_iast IS NULL"
            query += " ORDER BY shloka_index"
            if limit:
                query += f" LIMIT {limit}"
            cur.execute(query)
            rows = cur.fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def update_shloka_batch(updates: list[dict]):
    """Batch-update reclassified rows in the database."""
    if not updates:
        return

    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            for u in updates:
                cur.execute(
                    """
                    UPDATE shlokas
                    SET sanskrit = %s,
                        shloka_iast = %s,
                        translation = %s,
                        chapter = %s
                    WHERE id = %s
                    """,
                    (
                        u["sanskrit"],
                        u["shloka_iast"],
                        u["translation"],
                        u["chapter"],
                        u["id"],
                    ),
                )
            conn.commit()
        print(f"   ✓ Updated {len(updates)} rows in database.")
    except Exception as e:
        conn.rollback()
        print(f"   ✗ DB update error: {e}")
        raise
    finally:
        conn.close()


# ── Main Pipeline ──────────────────────────────────────────────────────────────

def reclassify(limit: int | None = None, dry_run: bool = False, skip_done: bool = False):
    """Main reclassification pipeline."""
    print(f"\n{'#' * 60}")
    print(f"  SHLOKA RECLASSIFICATION (Option B-Lite)")
    print(f"  Model: {MODEL}")
    print(f"  Workers: {MAX_WORKERS}")
    if limit:
        print(f"  Limit: {limit} rows")
    if skip_done:
        print(f"  Skipping: already-classified rows")
    if dry_run:
        print(f"  Mode: DRY RUN (no database writes)")
    print(f"{'#' * 60}\n")

    # 1. Fetch rows
    print("[1/3] Fetching shlokas from database...")
    rows = fetch_all_shlokas(limit, skip_done=skip_done)
    print(f"      Found {len(rows)} rows to process.\n")

    if not rows:
        print("No rows to process. All rows are already classified!")
        return

    # 2. Classify with LLM
    print(f"[2/3] Classifying chunks via {MODEL}...")
    client = create_client()

    results: list[dict] = []
    failed = 0
    consecutive_failures = 0
    batch_updates: list[dict] = []
    abort = False

    def process_row(row):
        return classify_chunk(client, row["translation"], str(row["id"]))

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
        futures = {executor.submit(process_row, row): i for i, row in enumerate(rows)}

        for future in as_completed(futures):
            if abort:
                future.cancel()
                continue

            result = future.result()
            progress = len(results) + failed + 1

            if result:
                results.append(result)
                batch_updates.append(result)
                consecutive_failures = 0  # Reset on success

                # Commit in batches
                if not dry_run and len(batch_updates) >= BATCH_SIZE:
                    update_shloka_batch(batch_updates)
                    batch_updates = []
            else:
                failed += 1
                consecutive_failures += 1

                # If 20 in a row fail, credits are likely exhausted — abort early
                if consecutive_failures >= 20:
                    print(f"\n   🛑 {consecutive_failures} consecutive failures — "
                          f"API credits likely exhausted. Aborting.")
                    print(f"      Top up OpenRouter credits, then re-run with --skip-done")
                    abort = True

            # Progress indicator
            if progress % 25 == 0 or progress == len(rows):
                print(f"   [{progress}/{len(rows)}] classified — "
                      f"{len(results)} success, {failed} failed")

    # Flush remaining batch
    if not dry_run and batch_updates:
        update_shloka_batch(batch_updates)

    # 3. Summary
    print(f"\n[3/3] Summary")
    print(f"      Total processed: {len(results) + failed}")
    print(f"      Successful:      {len(results)}")
    print(f"      Failed:          {failed}")

    # Stats on what was extracted
    has_sanskrit = sum(1 for r in results if r["sanskrit"])
    has_iast = sum(1 for r in results if r["shloka_iast"])
    has_translation = sum(1 for r in results if r["translation"])
    has_chapter = sum(1 for r in results if r["chapter"])

    print(f"\n      Fields populated:")
    print(f"        sanskrit (Devanagari): {has_sanskrit}/{len(results)}")
    print(f"        shloka_iast (IAST):    {has_iast}/{len(results)}")
    print(f"        translation (English): {has_translation}/{len(results)}")
    print(f"        chapter:               {has_chapter}/{len(results)}")

    if dry_run:
        print(f"\n      [DRY RUN] No changes written to database.")
        # Show a sample
        if results:
            print(f"\n      Sample output (first result):")
            sample = results[0]
            print(f"        sanskrit:    {(sample['sanskrit'] or 'NULL')[:80]}")
            print(f"        shloka_iast: {(sample['shloka_iast'] or 'NULL')[:80]}")
            print(f"        translation: {(sample['translation'] or 'NULL')[:80]}")
            print(f"        chapter:     {sample['chapter'] or 'NULL'}")

    print(f"\n{'#' * 60}")
    print(f"  RECLASSIFICATION COMPLETE")
    print(f"{'#' * 60}\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Re-classify shloka fields using LLM")
    parser.add_argument("--limit", type=int, default=None,
                        help="Limit number of rows to process (for testing)")
    parser.add_argument("--dry-run", action="store_true",
                        help="Preview results without writing to database")
    parser.add_argument("--skip-done", action="store_true", default=True,
                        help="Skip rows that already have a translation (default: True)")
    parser.add_argument("--reprocess-all", action="store_true",
                        help="Force re-process ALL rows, even already classified ones")
    args = parser.parse_args()

    skip = args.skip_done and not args.reprocess_all
    reclassify(limit=args.limit, dry_run=args.dry_run, skip_done=skip)
