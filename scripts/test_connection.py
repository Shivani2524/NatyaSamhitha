"""Quick test to verify OpenRouter connection with DeepSeek V3."""
import sys
sys.path.insert(0, ".")

from ai_core.config import ai_settings

print("=== Config Check ===")
print(f"API Key: {'✅ Set (' + ai_settings.OPENROUTER_API_KEY[:12] + '...)' if ai_settings.OPENROUTER_API_KEY else '❌ MISSING'}")
print(f"Base URL: {ai_settings.OPENROUTER_BASE_URL}")
print(f"LLM Model: {ai_settings.LLM_MODEL}")
print(f"OCR Model: {ai_settings.OCR_MODEL}")
print()

if not ai_settings.OPENROUTER_API_KEY:
    print("ERROR: OPENROUTER_API_KEY not found in .env!")
    print("Add this line to backend/.env:")
    print("  OPENROUTER_API_KEY=sk-or-v1-your-key-here")
    sys.exit(1)

from openai import OpenAI

client = OpenAI(
    api_key=ai_settings.OPENROUTER_API_KEY,
    base_url=ai_settings.OPENROUTER_BASE_URL,
)

print("=== Testing DeepSeek V3 Connection ===")
try:
    response = client.chat.completions.create(
        model=ai_settings.LLM_MODEL,
        messages=[{"role": "user", "content": "Say 'Namaste! DeepSeek V3 is working.' in exactly those words."}],
        max_tokens=50,
        temperature=0.0,
    )
    print(f"Response: {response.choices[0].message.content}")
    print("✅ DeepSeek V3 connection successful!")
except Exception as e:
    print(f"❌ Error: {e}")
