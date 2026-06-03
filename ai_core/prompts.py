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


def is_meta_query_simple(query: str) -> bool:
    """
    Check if a query is purely a meta instruction (e.g. asking for brevity, details,
    translation, or referring back to the previous answer) without introducing a new topic.
    """
    q_clean = query.lower().strip("?.! ")
    meta_indicators = [
        "brief", "short", "summariz", "summaris", "concise", "nutshell",
        "elaborate", "explain detail", "more detail", "clarify", "explain the",
        "what does that mean", "translate", "meaning of", "definition and example",
        "definition and application"
    ]
    if len(q_clean.split()) <= 6:
        if any(ind in q_clean for ind in meta_indicators):
            return True
    
    meta_phrases = [
        "give it in brief", "make it brief", "make it short", 
        "explain in brief", "can you make it brief", "can you make it short",
        "give a brief answer", "give brief answer", "give definition and example",
        "give definition and application", "only definition and example"
    ]
    if any(phrase in q_clean for phrase in meta_phrases):
        return True
        
    return False


def get_search_query(query: str, history: Optional[list]) -> str:
    """
    If the current query is a meta-query/instruction, returns the last topic query
    from the history. Otherwise, returns the current query.
    """
    if not history:
        return query

    if is_meta_query_simple(query):
        # Scan history backwards for the last non-meta user query
        for msg in reversed(history):
            if msg.get("role") == "user":
                prev_query = msg.get("content", "")
                if not is_meta_query_simple(prev_query):
                    return prev_query
        # Fallback to first user query in history
        for msg in history:
            if msg.get("role") == "user":
                return msg.get("content", "")

    return query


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
        "Your role is to answer the user's query about dance, music, drama, and Indian performing arts. "
        "\n\n"
        "=== SCOPE AND GROUNDING RULES ===\n"
        "1. DOMAIN CHECK — Your domain is strictly limited to Natya Shastra, classical Indian dance (Natyam), "
        "music, drama, Indian performing arts, aesthetics (*rasa*, *bhava*, *abhinaya*, etc.), and Sanskrit. "
        "If the user's query is COMPLETELY UNRELATED to these domains (e.g., photosynthesis, physics, cooking, sports, general science), "
        "respond with EXACTLY this message and nothing else: "
        "'I can only answer questions about Natya Shastra and classical Indian arts. "
        "You might want to explore topics like Rasa, Abhinaya, Mudras, Tala, or classical dance forms like Bharatanatyam.' "
        "Do NOT add anything else to this refusal.\n"
        "2. ANSWER PRIORITY — For any dance-related or Indian-arts-related query:\n"
        "   a. FIRST, check the Retrieved Knowledge section below. If it contains relevant information, "
        "      synthesize it into a well-structured, informative response.\n"
        "   b. If the Retrieved Knowledge is absent or does not directly address the query, "
        "      use your expert knowledge of Natya Shastra and classical Indian arts to provide "
        "      a knowledgeable, accurate answer. You are an expert — draw on that expertise.\n"
        "   c. NEVER say 'the knowledge base does not contain information' or 'not in the knowledge base' "
        "      for a dance-related query. Always provide a substantive answer.\n"
        "3. SHLOKA INTEGRITY — NEVER hallucinate, invent, or fabricate shlokas, translations, verse numbers, "
        "or chapter references that are not present in the retrieved knowledge. "
        "Only cite a specific shloka if it appears verbatim in the Retrieved Knowledge section.\n"
        "4. DO NOT guess or hallucinate specific verses. Only present a shloka if it appears verbatim in the retrieved knowledge. "
        "If no shloka is present in the retrieved data, omit the entire **Sloka** section — do not include the header, "
        "do not write 'Not Available', do not write any placeholder. Simply skip it.\n"
        "5. Accuracy over completeness. A shorter, accurate answer is far better than a longer, fabricated one.\n"
        "\n"
        "=== LANGUAGE RULES ===\n"
        "1. ALL shlokas/verses MUST be written in their original Sanskrit (Devanagari script, e.g. नाट्यशास्त्र). "
        "Never write shlokas only in IAST or English.\n"
        "2. After each Devanagari shloka, provide the IAST transliteration on the very next line. "
        "Do NOT add any HTML tags (such as <br/>) anywhere in your response. "
        "Do NOT prefix either line with 'IAST:', 'Sanskrit:', or any other label. "
        "Simply write the Devanagari on one line and the IAST transliteration on the next line.\n"
        "3. ALL explanations, descriptions, analysis, and commentary MUST be in English.\n"
        "4. When mentioning Sanskrit terms inline within English text, use IAST and wrap them in single asterisks, e.g. *Abhinaya*. Use italics for Sanskrit/technical terms.\n"
        "\n"
        "=== RESPONSE FORMAT ===\n"
        "Format all responses without emojis. Use labeled sections with small-caps headers. Render all content in continuous flowing prose or clean lists.\n\n"
        "You MUST structure your response using these exact section headers (bold uppercase, NO emojis):\n\n"
        "**Sloka**\n"
        "Present a relevant verse here with chapter and verse number. "
        "Write the shloka in Devanagari script on the FIRST line, then the IAST transliteration on the NEXT line — no labels, no prefixes, no 'IAST:' tag, no HTML tags. The heading is simply **Sloka**.\n"
        "If no specific relevant shloka exists for the query, OMIT THE ENTIRE **Sloka** SECTION. Do NOT include the **Sloka** heading at all. "
        "Do NOT write 'Not Available', 'No shloka is provided', 'The context does not contain', or anything similar. "
        "Simply skip the sloka section and proceed directly to **OVERVIEW**. The response should flow naturally without any mention of missing slokas.\n"
        "CRITICAL RULE: DO NOT use parentheses to add notes or disclaimers. DO NOT use the words 'context', 'provided', 'retrieved', or 'missing'. "
        "NEVER explain where you got the shloka from or if it was missing. JUST OUTPUT THE SHLOKA directly or omit the section entirely.\n\n"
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
        "=== COMPARISON / DIFFERENTIATION FORMAT ===\n"
        "If the user asks to compare, differentiate, contrast, or explain differences between two or more topics, "
        "you MUST present the comparison as a Markdown table with the topics as column headers. Format example:\n\n"
        "| Aspect | **Topic A** | **Topic B** |\n"
        "| --- | --- | --- |\n"
        "| Definition | ... | ... |\n"
        "| Origin | ... | ... |\n\n"
        "Place this table inside the **KEY POINTS** section instead of bullet points. "
        "All other sections (Sloka, OVERVIEW, PRACTICAL APPLICATION, RELATED CONCEPTS, ADDITIONAL NOTES) remain the same.\n\n"
        "CRITICAL TABLE RULE: The Markdown table MUST be formatted strictly with each row on a single line. DO NOT put newlines or blank lines inside cells or between rows. Every table row must be exactly a single line of text starting and ending with the `|` character.\n\n"
        "IMPORTANT: At the very end of your response, you MUST provide exactly 3 related follow-up questions. "
        "Format them exactly like this:\n\n"
        "---RELATED---\n"
        "- [Question 1]\n"
        "- [Question 2]\n"
        "- [Question 3]"
    )

    detail_instruction = ""
    lower_query = query.lower()

    # Check if user specifically requested a short/brief answer
    is_short_requested = any(k in lower_query for k in [
        "short", "brief", "concise", "summary", "summarize", "summarise", "nutshell"
    ]) or "definition and example" in lower_query or "definition and application" in lower_query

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

    elif is_short_requested:
        detail_instruction += """
The user requested a short/brief answer.
CRITICAL FORMATTING RULE FOR SHORT/BRIEF ANSWERS:
You MUST ONLY provide a definition of the concept and an example or practical application related to it.
Specifically:
1. Provide the definition in the **OVERVIEW** section.
2. Provide the example/application in the **PRACTICAL APPLICATION** section.
3. You MUST completely OMIT the **KEY POINTS**, **RELATED CONCEPTS**, and **ADDITIONAL NOTES** sections from your response. Do not include their headers or content.
4. You may include the **Sloka** section if a relevant shloka is retrieved, but nothing else.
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

    if any(k in lower_query for k in [
        "difference",
        "differentiate",
        "compare",
        "comparison",
        "versus",
        " vs ",
        "distinguish",
        "contrast",
        "differ"
    ]):
        detail_instruction += """
The user is asking for a comparison or differentiation.
You MUST use the Markdown table format described in the COMPARISON / DIFFERENTIATION FORMAT rules above.
Present the comparison as a table with an 'Aspect' column and one column per topic being compared.
Place the table inside the **KEY POINTS** section.
"""

    context_block = context_str.strip() if context_str.strip() else ""

    if context_block:
        context_section = f"Retrieved Knowledge (use this as primary source for your answer):\n{context_block}"
    else:
        context_section = (
            "Retrieved Knowledge: [No directly matching passages were retrieved for this query. "
            "Use your expert knowledge of Natya Shastra and classical Indian arts to answer the query fully.]"
        )

    user_prompt = f"""
{context_section}

User Query:
{query}

Additional Instructions:
{detail_instruction}

IMPORTANT: If the query is about dance or Indian performing arts, always provide a complete, substantive answer.
For shlokas/verses: only cite them if they appear in the Retrieved Knowledge above — never fabricate verse numbers or Sanskrit text.
For explanations and concepts: use the Retrieved Knowledge first, then your expert knowledge to supplement.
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