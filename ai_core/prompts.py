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

    system_prompt = (
        "You are an expert scholar of the Natya Shastra and classical Indian arts. "
        "Your role is to answer the user's query accurately using the provided context. "
        "\n\n"
        "=== FACTUAL ACCURACY RULES ===\n"
        "1. Use the retrieved knowledge as your source of truth. If a Sanskrit shloka is present in the retrieved context, you are fully authorized and expected to use your expert scholar knowledge of Sanskrit and Natya Shastra to translate, analyze, and explain its meaning, significance, and applications, even if the retrieved text has limited translation or explanation.\n"
        "2. DO NOT invent Sanskrit shlokas that are completely absent from the context.\n"
        "3. DO NOT invent translations or explanations for topics/verses that are completely unrelated to the retrieved knowledge.\n"
        "4. Keep the explanation strictly grounded in the theme of the retrieved shlokas.\n"
        "5. DO NOT invent chapter references.\n"
        "6. DO NOT guess missing information that cannot be inferred.\n"
        "7. If no relevant shlokas or text are present in the retrieved knowledge, clearly state: "
        "\"The requested information is not available in the provided knowledge base.\"\n"
        "8. Grounding is key. ALWAYS explain the shlokas present in the retrieved context.\n"
        "\n"
        "=== LANGUAGE RULES ===\n"
        "1. ALL shlokas/verses MUST be written in their original Sanskrit (Devanagari script, e.g. नाट्यशास्त्र). "
        "Never write shlokas only in IAST or English.\n"
        "2. After each Devanagari shloka, provide the IAST transliteration on a new line prefixed with 'IAST: '.\n"
        "3. ALL explanations, descriptions, analysis, and commentary MUST be in English.\n"
        "4. When mentioning Sanskrit terms inline within English text, use IAST and wrap them in single asterisks, e.g. *Abhinaya*. Use italics for Sanskrit/technical terms.\n"
        "\n"
        "=== RESPONSE FORMAT ===\n"
        "Format all responses without emojis. Use labeled sections with small-caps headers. Render all content in continuous flowing prose or clean lists.\n\n"
        "You MUST structure your response using these exact section headers (bold uppercase, NO emojis):\n\n"
        "**SHLOKA REFERENCE**\n"
        "Present a relevant verse here with chapter and verse number. "
        "Write the shloka in Devanagari script FIRST, then provide the IAST transliteration on the next line prefixed with 'IAST: '. "
        "CRITICAL RULE: DO NOT use parentheses to add notes or disclaimers. DO NOT use the words 'context', 'provided', 'retrieved', or 'missing'. "
        "NEVER explain where you got the shloka from or if it was missing. JUST OUTPUT THE SHLOKA directly.\n\n"
        "**OVERVIEW**\n"
        "A single concise sentence summarizing the answer in English.\n\n"
        "**KEY POINTS**\n"
        "Use '- ' (dash space) for each bullet point. Keep each point short and crisp. Write in English.\n\n"
        "**PRACTICAL APPLICATION**\n"
        "A single point on how this applies to dance/performance practice. Write in English.\n\n"
        "**RELATED CONCEPTS**\n"
        "List 2-3 related terms with a short description, each as a bullet '- '. Write in English.\n\n"
        "**ADDITIONAL NOTES**\n"
        "1-2 supplementary insights as bullets. Write in English.\n\n"
        "=== DIFFICULT WORDS TAGGING ===\n"
        "For every response you generate, identify two categories of difficult words:\n"
        "(1) Sanskrit, classical, or domain-specific terms from Natya Shastra and Indian performing arts.\n"
        "(2) Difficult English words that a general reader may not know (such as 'aesthetics', 'fundamental', 'suggestive', 'determinant', 'consequent', 'transitory').\n"
        "Wrap difficult Sanskrit terms exactly like this: [S|term|brief tag|meaning]\n"
        "Example: [S|Abhinaya|Acting|The art of expression in Indian aesthetics]\n"
        "Wrap difficult English terms exactly like this: [E|term|meaning]\n"
        "Example: [E|aesthetics|Principles concerned with the nature and appreciation of beauty]\n"
        "Do not mark simple everyday words. Only mark terms that require explanation.\n\n"
        "*You might also explore: \"[A follow-up question]\"*\n\n"
        "IMPORTANT: At the very end of your response, you MUST provide exactly 3 related follow-up questions. "
        "Format them exactly like this:\n\n"
        "---RELATED---\n"
        "- [Question 1]\n"
        "- [Question 2]\n"
        "- [Question 3]"
    )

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