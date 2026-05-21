"""
PDF Ingestion Pipeline for Natya Samhitha

This script:
1. Converts PDF pages to images using PyMuPDF
2. Sends each page image to Claude Sonnet (via OpenRouter) for high-accuracy Sanskrit OCR
3. Chunks the extracted text into shloka-level units
4. Generates BGE embeddings for each chunk
5. Stores the chunks + embeddings into Supabase PostgreSQL (pgvector)

Usage:
    cd NatyaSamhita  (project root)
    python -m ai_core.ingest --pdf data/ch-1.pdf
"""

import argparse
import base64
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import fitz  # PyMuPDF
from openai import OpenAI
# from sentence_transformers import SentenceTransformer (moved to function)

from ai_core.config import ai_settings
from ai_core.db import get_db_connection
from ai_core.utils import normalize_iast


# ─── PDF → Image Conversion ───────────────────────────────────────────────────

def pdf_pages_to_base64(pdf_path: str) -> list[str]:
    """Convert each page of a PDF to a base64-encoded JPEG image."""
    doc = fitz.open(pdf_path)
    images = []
    for page_num in range(len(doc)):
        page = doc.load_page(page_num)
        # Render at 2x resolution for better OCR accuracy on Devanagari
        pix = page.get_pixmap(dpi=200)
        img_bytes = pix.tobytes("jpeg")
        b64 = base64.b64encode(img_bytes).decode("utf-8")
        images.append(b64)
    doc.close()
    print(f"   Converted {len(images)} pages to images.")
    return images


# ─── Vision OCR via Claude Sonnet (OpenRouter) ─────────────────────────────────

OCR_SYSTEM_PROMPT = """You are an expert Sanskrit scholar performing OCR on a scanned page from the Natya Shastra.

Your task: Extract ALL text visible on this page image with perfect accuracy.

CRITICAL RULES:
1. Extract the EXACT Devanagari (Sanskrit) text as printed on the page.
2. Extract any IAST transliterations exactly as they appear.
3. Extract any English translations or commentary exactly as they appear.
4. Use Markdown formatting: use ## for section headers, number verses if numbered.
5. Separate each shloka/verse with a blank line.
6. Do NOT repeat any text. Each word/phrase should appear only ONCE.
7. Do NOT add commentary or interpretation — only extract what is printed.
8. Do NOT generate or hallucinate text that is not on the page.
9. If the page is blank or has only page numbers, respond with: [BLANK PAGE]
10. STOP immediately when you have extracted all visible text. Do not continue generating.

Output ONLY the extracted text."""


def _detect_repetition(text: str, threshold: int = 5) -> bool:
    """Detect if the output contains excessive repetition (hallucination)."""
    lines = text.strip().split('\n')
    if len(lines) < threshold:
        return False

    # Check if any single phrase repeats excessively
    from collections import Counter
    # Split into chunks of ~20 chars and look for repeats
    words = text.split()
    if len(words) < 10:
        return False

    # Check for consecutive identical words (strong signal)
    consecutive = 1
    for j in range(1, len(words)):
        if words[j] == words[j - 1] and len(words[j]) > 3:
            consecutive += 1
            if consecutive >= threshold:
                return True
        else:
            consecutive = 1

    # Check for repeated lines
    line_counts = Counter(line.strip() for line in lines if line.strip())
    for count in line_counts.values():
        if count >= threshold:
            return True

    return False


def _clean_repetitive_text(text: str) -> str:
    """Remove repetitive lines/phrases from text that slipped through."""
    lines = text.strip().split('\n')
    seen = []
    cleaned = []
    for line in lines:
        stripped = line.strip()
        if not stripped:
            cleaned.append(line)
            continue
        # Allow up to 2 occurrences of the same line (some shlokas repeat legitimately)
        count = seen.count(stripped)
        if count < 2:
            seen.append(stripped)
            cleaned.append(line)
    return '\n'.join(cleaned)


def _call_ocr_api(client, b64_image: str) -> str:
    """Make a single OCR API call and return the extracted text."""
    response = client.chat.completions.create(
        model=ai_settings.OCR_MODEL,
        messages=[
            {"role": "system", "content": OCR_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{b64_image}"
                        },
                    },
                    {
                        "type": "text",
                        "text": (
                            "Extract all text from this scanned Natya Shastra page. "
                            "Include Devanagari verses, IAST transliterations, and English translations. "
                            "Do NOT repeat any text. Stop when done."
                        ),
                    },
                ],
            },
        ],
        max_tokens=2048,
        temperature=0.0,
    )
    return response.choices[0].message.content or ""


def _process_single_page(args: tuple) -> tuple[int, str]:
    """Process a single page OCR — used by ThreadPoolExecutor."""
    client, b64_image, page_num, total_pages, pdf_name = args
    print(f"   OCR processing page {page_num}/{total_pages} of {pdf_name}...")

    try:
        page_text = _call_ocr_api(client, b64_image)

        # Detect and handle repetitive hallucination
        if _detect_repetition(page_text):
            print(f"   ⚠ Repetition detected on page {page_num}, cleaning...")
            page_text = _clean_repetitive_text(page_text)

        if page_text.strip() and page_text.strip() != "[BLANK PAGE]":
            return (page_num, page_text)
        return (page_num, "")

    except Exception as e:
        print(f"   ERROR on page {page_num}: {e}")
        if "rate" in str(e).lower() or "429" in str(e):
            print("   Rate limited. Waiting 30 seconds...")
            time.sleep(30)
            try:
                page_text = _call_ocr_api(client, b64_image)
                if _detect_repetition(page_text):
                    page_text = _clean_repetitive_text(page_text)
                if page_text.strip() and page_text.strip() != "[BLANK PAGE]":
                    return (page_num, page_text)
            except Exception as retry_e:
                print(f"   RETRY FAILED on page {page_num}: {retry_e}")
        return (page_num, "")


def extract_text_with_vision(page_images: list[str], pdf_name: str, max_workers: int = 3) -> str:
    """Send page images to Claude Sonnet via OpenRouter for OCR extraction.
    Uses concurrent requests (max_workers pages at a time) for 3x speedup.
    """
    client = OpenAI(
        api_key=ai_settings.OPENROUTER_API_KEY,
        base_url=ai_settings.OPENROUTER_BASE_URL,
    )

    total = len(page_images)
    tasks = [
        (client, img, i + 1, total, pdf_name)
        for i, img in enumerate(page_images)
    ]

    results: dict[int, str] = {}
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = {executor.submit(_process_single_page, t): t[2] for t in tasks}
        for future in as_completed(futures):
            page_num, text = future.result()
            if text:
                results[page_num] = text

    # Reassemble in page order
    full_text = ""
    for page_num in sorted(results.keys()):
        full_text += results[page_num] + "\n\n"

    return full_text


from langchain_text_splitters import RecursiveCharacterTextSplitter

def chunk_by_shloka(text: str) -> list[dict]:
    """
    Split text into shloka-level chunks.
    Uses RecursiveCharacterTextSplitter to ensure Devanagari verses 
    and their English translations are kept together in the same chunk.
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=800,
        chunk_overlap=200,
        separators=["\n\n", "\n", "॥", "||", ".", " "]
    )
    raw_chunks = splitter.split_text(text)

    chunks = []
    for i, chunk in enumerate(raw_chunks):
        cleaned = chunk.strip()
        if len(cleaned) < 30:
            continue

        chunks.append({
            "shloka_index": i,
            "shloka_iast": cleaned, # Storing entire chunk here to provide full context (Sanskrit + English) to the LLM
            "sanskrit": cleaned,    # Also populate sanskrit so prompts.py can pick it up natively
            "explanation": "",
            "chapter": "",       
            "metadata": {}
        })
    return chunks


# ─── Embedding ─────────────────────────────────────────────────────────────────

def generate_embeddings(chunks: list[dict]) -> list[dict]:
    """
    Generate BGE-base-en-v1.5 embeddings for each chunk.
    Runs locally via sentence-transformers.
    """
    from sentence_transformers import SentenceTransformer
    print(f"Loading embedding model: {ai_settings.EMBEDDING_MODEL_NAME}...")
    model = SentenceTransformer(ai_settings.EMBEDDING_MODEL_NAME, device="cpu")

    texts = [c["shloka_iast"] for c in chunks]
    print(f"Generating embeddings for {len(texts)} chunks...")
    embeddings = model.encode(texts, show_progress_bar=True, normalize_embeddings=True, batch_size=16)

    for i, chunk in enumerate(chunks):
        chunk["embedding"] = embeddings[i].tolist()

    return chunks


# ─── Database Storage ─────────────────────────────────────────────────────────

def store_in_database(chunks: list[dict], document_title: str, source_path: str):
    """
    Store document + chunks + embeddings into PostgreSQL (Supabase).
    """
    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            # Insert the document record
            cur.execute(
                """
                INSERT INTO documents (title, source_type, source_path)
                VALUES (%s, %s, %s)
                RETURNING id
                """,
                (document_title, "pdf", source_path)
            )
            row = cur.fetchone()
            if row is None:
                raise ValueError("Database insert did not return an ID")
            doc_id = row['id']  # type: ignore[index]  # RealDictCursor returns dicts
            print(f"Created document record: {doc_id}")

            # Insert each shloka with its embedding
            for chunk in chunks:
                embedding_str = "[" + ",".join(str(v) for v in chunk["embedding"]) + "]"
                cur.execute(
                    """
                    INSERT INTO shlokas (document_id, shloka_index, shloka_iast, sanskrit, explanation, chapter, metadata, embedding)
                    VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s::vector)
                    """,
                    (
                        doc_id,
                        chunk["shloka_index"],
                        chunk["shloka_iast"],
                        chunk.get("sanskrit", ""),
                        chunk.get("explanation", ""),
                        chunk.get("chapter", ""),
                        "{}",
                        embedding_str
                    )
                )

            conn.commit()
            print(f"Successfully stored {len(chunks)} chunks in database.")

    except Exception as e:
        conn.rollback()
        print(f"Error storing data: {e}")
        raise
    finally:
        conn.close()


def extract_native_text(pdf_path: str) -> str:
    """Extract native text from PDF if available using PyMuPDF."""
    doc = fitz.open(pdf_path)
    full_text = ""
    for page in doc:
        text = page.get_text()
        if text.strip():
            full_text += text + "\n\n"
    doc.close()
    return full_text


# ─── Main Pipeline ─────────────────────────────────────────────────────────────

def ingest_pdf(pdf_path: str):
    """Full ingestion pipeline: PDF → Native Text (or Vision OCR) → chunks → embeddings → database."""
    path = Path(pdf_path)
    if not path.exists():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    print(f"\n{'='*60}")
    print(f"[1/5] Checking for native text in PDF: {path.name}")
    raw_text = extract_native_text(pdf_path)

    if len(raw_text.strip()) > 100:
        print(f"      Success! Found searchable native text ({len(raw_text)} characters). Skipping Vision OCR.")
    else:
        print(f"      No native text found (scanned PDF). Converting PDF to images for Vision OCR...")
        page_images = pdf_pages_to_base64(pdf_path)
        print(f"[2/5] Extracting text via Claude Sonnet Vision OCR (3 pages concurrently)...")
        raw_text = extract_text_with_vision(page_images, path.name, max_workers=3)
        # Free memory from base64 images
        del page_images
        print(f"      Extracted {len(raw_text)} characters.")

    print(f"[3/5] Chunking into shloka-level units...")
    chunks = chunk_by_shloka(raw_text)
    print(f"      Created {len(chunks)} chunks.")

    if not chunks:
        print("WARNING: No valid chunks found. Check the PDF content.")
        return

    print(f"[4/5] Generating embeddings...")
    chunks = generate_embeddings(chunks)

    print(f"[5/5] Storing in database...")
    store_in_database(chunks, document_title=path.stem, source_path=str(path))

    print(f"Ingestion complete for {path.name}!")
    print(f"{'='*60}\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest a Natya Shastra PDF into Supabase")
    parser.add_argument("--pdf", required=True, help="Path to the PDF file")
    args = parser.parse_args()
    ingest_pdf(args.pdf)
