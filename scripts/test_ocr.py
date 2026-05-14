"""Test Claude Sonnet Vision OCR on a single page of ch-1.pdf."""
import sys
sys.path.insert(0, ".")

from ai_core.config import ai_settings
from ai_core.ingest import pdf_pages_to_base64, extract_text_with_vision

PDF_PATH = "data/ch-1.pdf"

print(f"=== OCR Test: {PDF_PATH} (page 1 only) ===\n")

# Convert only page 1
print("[1/2] Converting page 1 to image...")
all_images = pdf_pages_to_base64(PDF_PATH)
test_images = [all_images[0]]  # Just the first page

print(f"[2/2] Sending to Claude Sonnet ({ai_settings.OCR_MODEL})...")
extracted = extract_text_with_vision(test_images, "ch-1.pdf")

print("\n" + "=" * 60)
print("EXTRACTED TEXT:")
print("=" * 60)
print(extracted)
print("=" * 60)
print(f"\nCharacters extracted: {len(extracted)}")
print("✅ OCR test complete!")
