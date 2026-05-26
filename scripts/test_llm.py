import asyncio
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from ai_core.llm import generate_rag_response
from ai_core.config import ai_settings

async def main():
    print("Testing LLM generation via OpenRouter...")
    print(f"API Key: {ai_settings.OPENROUTER_API_KEY[:10]}...")
    print(f"Base URL: {ai_settings.OPENROUTER_BASE_URL}")
    print(f"Model: {ai_settings.LLM_MODEL}")
    
    test_context = [
        {
            "sanskrit": "नाट्यशास्त्रं प्रवक्ष्यामि",
            "shloka_iast": "nāṭyaśāstraṃ pravakṣyāmi",
            "translation": "I shall explain the Natya Shastra.",
            "explanation": "Introduction to Natya Shastra."
        }
    ]
    
    try:
        response = await generate_rag_response(
            query="What is Natya Shastra?",
            context_shlokas=test_context,
            history=[]
        )
        print("\n--- Response ---")
        print(response)
        print("----------------")
    except Exception as e:
        print(f"Error during response generation: {e}")

if __name__ == "__main__":
    asyncio.run(main())
