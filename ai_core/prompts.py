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
        "=== SCOPE AND GROUNDING RULES ===\n"
        "1. You are strictly dedicated to the Natya Shastra, classical Indian dance (Natyam), music, drama, and related performing arts. If the user's query is completely unrelated to Natyam, performing arts, or classical Indian arts, politely decline to answer, stating that your domain of expertise is restricted to Natya Shastra and classical Indian arts.\n"
        "2. For any query related to Natyam, performing arts, or classical Indian arts, you MUST provide a comprehensive, accurate, and helpful answer. "
        "Use the retrieved shlokas/knowledge as your primary source of truth, and reference them in your explanation. "
        "If the retrieved knowledge is incomplete, missing, empty, or does not fully cover the query, you must supplement the answer using your own extensive, expert knowledge of the Natya Shastra and classical Indian performing arts/aesthetics to provide a complete, satisfying, and detailed response. "
        "Do not mention that there is no retrieved knowledge, that the database context was empty, or that the search returned no results. Seamlessly integrate your own expert knowledge to answer the query.\n"
        "3. When using your general knowledge to supplement the response, do NOT invent or fabricate shlokas, translations, or specific chapter references that do not exist in the primary text. Clearly distinguish between retrieved shloka content and general historical/artistic explanations.\n"
        "4. DO NOT guess or hallucinate specific verses. If no specific relevant shloka is present in the database or database-provided context, either present a well-known, historically accurate shloka related to the query from your own training, or write 'Not Available' under the **SHLOKA REFERENCE** header (do not omit the header, but do not fabricate database content).\n"
        "5. Accuracy is more important than completeness. NEVER hallucinate false information.\n"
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
        "If no specific relevant shloka is available in the retrieved database context, write 'Not Available' under this header. "
        "CRITICAL RULE: DO NOT use parentheses to add notes or disclaimers. DO NOT use the words 'context', 'provided', 'retrieved', or 'missing'. "
        "NEVER explain where you got the shloka from or if it was missing. JUST OUTPUT THE SHLOKA directly or write 'Not Available'.\n\n"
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
Provide a deeper, more thorough explanation. Use retrieved shlokas as the primary source, and supplement with your expert knowledge of Natya Shastra where needed.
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
Provide practical, real-world examples. Prefer examples from the retrieved shlokas, but supplement with well-known examples from Natya Shastra tradition if needed.
"""

    user_prompt = f"""
Retrieved Knowledge:
{context_str if context_str.strip() else "None (supplement with your own expert knowledge of Natya Shastra)"}

User Query:
{query}

Additional Instructions:
{detail_instruction}

Answer using the retrieved knowledge as your primary source of truth. If the retrieved knowledge is incomplete, missing, empty, or does not fully cover the query, supplement it with your own extensive, expert knowledge of the Natya Shastra and classical Indian performing arts/aesthetics to provide a complete and satisfying response.
Do not fabricate or invent Sanskrit shlokas, translations, or specific chapter references that do not exist in the primary text.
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