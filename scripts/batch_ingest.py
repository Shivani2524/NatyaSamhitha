#!/usr/bin/env python3
"""
Batch Ingestion Script for Natya Samhitha

Processes all PDF files in the data/ folder through the Vision OCR pipeline.
Each PDF is converted to images, sent to Claude Sonnet for extraction,
chunked, embedded, and stored in Supabase.

Usage:
    cd NatyaSamhita  (project root)
    python -m scripts.batch_ingest

    # Or to process a single file:
    python -m scripts.batch_ingest --file data/ch-1.pdf
"""

import argparse
import glob
import os
import sys
import time
from pathlib import Path

# Ensure project root is on the path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from typing import Optional

from ai_core.ingest import ingest_pdf
from ai_core.db import get_db_connection


def _get_already_ingested() -> set[str]:
    """Check which source_paths have already been ingested into the database."""
    try:
        conn = get_db_connection()
        with conn.cursor() as cur:
            cur.execute("SELECT source_path FROM documents")
            rows = cur.fetchall()
        conn.close()
        return {row['source_path'] for row in rows}  # type: ignore[index]
    except Exception:
        return set()


def batch_ingest(data_dir: str = "data", single_file: Optional[str] = None):
    """Process all PDFs in data_dir, or a single file if specified."""

    if single_file:
        pdf_files = [single_file]
    else:
        pdf_files = sorted(glob.glob(os.path.join(data_dir, "*.pdf")))

    if not pdf_files:
        print(f"No PDF files found in '{data_dir}/'.")
        return

    # Check which files are already ingested
    already_done = _get_already_ingested()
    print(f"\n{'#'*60}")
    print(f"  BATCH INGESTION: {len(pdf_files)} PDF files")
    print(f"  Already ingested: {len([f for f in pdf_files if f in already_done])}")
    print(f"{'#'*60}\n")

    success = 0
    skipped = 0
    failed = []

    for i, pdf_path in enumerate(pdf_files):
        if pdf_path in already_done:
            print(f"\n--- [{i + 1}/{len(pdf_files)}] SKIPPING (already ingested): {pdf_path} ---")
            skipped += 1
            continue

        print(f"\n--- [{i + 1}/{len(pdf_files)}] Processing: {pdf_path} ---")
        try:
            ingest_pdf(pdf_path)
            success += 1
        except Exception as e:
            print(f"FAILED: {pdf_path} — {e}")
            failed.append((pdf_path, str(e)))

        # Small delay between files to respect rate limits
        if i < len(pdf_files) - 1:
            print("   Waiting 3 seconds before next file...")
            time.sleep(3)

    # Summary
    print(f"\n{'#'*60}")
    print(f"  BATCH COMPLETE")
    print(f"  Success: {success}/{len(pdf_files)}")
    if failed:
        print(f"  Failed:  {len(failed)}")
        for path, err in failed:
            print(f"    - {path}: {err}")
    print(f"{'#'*60}\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Batch ingest PDFs into Supabase")
    parser.add_argument("--dir", default="data", help="Directory containing PDF files (default: data)")
    parser.add_argument("--file", default=None, help="Process a single PDF file instead of the entire directory")
    args = parser.parse_args()

    batch_ingest(data_dir=args.dir, single_file=args.file)
