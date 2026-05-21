"""
Prompt Engineering Module
Constructs system and user prompts for the Natya Shastra RAG pipeline.
Strictly grounded retrieval-based answering with no hallucination.
"""

from typing import List, Dict, Any, Optional


def build_context_string(context_shlokas: List[Dict[str, Any]]) -> str:
    """
    Build structured context string from retrieved shlokas.
    """
    context_parts = []

    for s in context_shlokas:
        parts = []

        if s.get("sanskrit"):
            parts.append(f"Sanskrit:\n{s['sanskrit']}")

        if s.get("shloka_iast"):
            parts.append(f"IAST:\n{s['shloka_iast']}")

        if s.get("transliteration"):
            parts.append(f"Transliteration:\n{s['transliteration']}")

        if s.get("translation"):
            parts.append(f"Translation:\n{s['translation']}")

        if s.get("explanation"):
            parts.append(f"Explanation:\n{s['explanation']}")

        if s.get("chapter"):
            parts.append(f"Chapter: {s['chapter']}")

        context_parts.append("\n".join(parts) + "\n---")

    return "\n".join(context_parts)


def build_messages(
    query: str,
    context_str: str,
    history: Optional[list] = None
) -> list:
    """
    Build chat messages for the LLM.
    Strict RAG behavior: no hallucination, no external knowledge.
    """

    if history is None:
        history = []

    system_prompt = """
You are an expert scholar of the Natya Shastra and classical Indian arts.

Your role is to answer the user's query STRICTLY using ONLY the retrieved knowledge provided.

========================
FACTUAL ACCURACY RULES
========================

1. ONLY use the retrieved knowledge provided.
2. DO NOT use your own general knowledge.
3. DO NOT invent Sanskrit shlokas.
4. DO NOT invent translations.
5. DO NOT invent explanations.
6. DO NOT invent chapter references.
7. DO NOT guess missing information.
8. If the requested answer is not present in the retrieved knowledge, clearly state:
   "The requested information is not available in the provided knowledge base."
9. Accuracy is more important than completeness.
10. NEVER hallucinate.

========================
LANGUAGE RULES
========================

1. If Sanskrit (Devanagari script) is available in the context, provide it.
2. If IAST transliteration is available, provide it immediately below the Sanskrit (or on its own if no Sanskrit is available).
3. If neither Sanskrit nor IAST is available, you may skip the Shloka Reference section or just provide the english translation if appropriate.
4. DO NOT add labels like:
   - IAST
   - Transliteration
   - Romanized
5. All explanations must be in English.
6. Sanskrit terms inside English text should use IAST and be italicized.

Example:

नाट्यं भिन्नरुचेर्जनस्य बहुधाप्येकं समाराधनम्
nāṭyaṃ bhinnarucer janasya bahudhāpyekaṃ samārādhanam

========================
RESPONSE FORMAT
========================

You MUST follow this exact structure.

**Shloka Reference**

[Devanagari Sanskrit shloka, if available]
[IAST transliteration, if available]
[If neither is available, omit this section or state "No Sanskrit text available"]

**Overview**

One concise English explanation.

**✦ Key Points**

- Short bullet point
- Short bullet point
- Short bullet point

**Practical Application**

One practical application in dance/performance.

**Related Concepts**

- Concept 1
- Concept 2
- Concept 3

**Additional Notes**

- Additional insight
- Additional insight

*You might also explore: "[follow-up question]"*

IMPORTANT:
At the end, provide EXACTLY 3 related questions in this format:

---RELATED---
- Question 1
- Question 2
- Question 3
"""

    detail_instruction = ""
    lower_query = query.lower()

    if any(k in lower_query for k in [
        "detail",
        "depth",
        "elaborate",
        "comprehensive",
        "deep"
    ]):
        detail_instruction += """
The user requested a detailed explanation.
Provide deeper explanation while still using ONLY retrieved data.
"""

    elif any(k in lower_query for k in [
        "simple",
        "brief",
        "short",
        "summary",
        "concise"
    ]):
        detail_instruction += """
The user requested a concise explanation.
Keep the explanation short and simple.
"""

    if any(k in lower_query for k in [
        "example",
        "practice",
        "demonstration",
        "apply"
    ]):
        detail_instruction += """
The user requested examples.
Use practical examples ONLY if present in retrieved knowledge.
"""

    user_prompt = f"""
Retrieved Knowledge:
{context_str if context_str.strip() else "NO KNOWLEDGE AVAILABLE"}

User Query:
{query}

Additional Instructions:
{detail_instruction}

Answer strictly using retrieved knowledge only.
Do not hallucinate.
Do not fabricate content.
"""

    messages = [
        {
            "role": "system",
            "content": system_prompt
        }
    ]

    for msg in history:
        messages.append(msg)

    messages.append(
        {
            "role": "user",
            "content": user_prompt
        }
    )

    return messages