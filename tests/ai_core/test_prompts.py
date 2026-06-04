"""
Tests for ai_core/prompts.py — build_context_string(), build_messages(),
is_meta_query_simple(), get_search_query().
"""

from ai_core.prompts import (
    build_context_string,
    build_messages,
    is_meta_query_simple,
    get_search_query,
)


class TestBuildContextString:
    def test_full_shloka_data(self, sample_shloka):
        result = build_context_string([sample_shloka])
        assert "Sanskrit:" in result
        assert "IAST:" in result
        assert "Translation:" in result
        assert "Explanation:" in result
        assert "Chapter:" in result
        assert sample_shloka["sanskrit"] in result

    def test_missing_fields_omitted(self, sample_shloka_minimal):
        result = build_context_string([sample_shloka_minimal])
        assert "IAST:" not in result  # shloka_iast is None
        assert "Explanation:" not in result
        assert "Chapter:" not in result
        assert "Sanskrit:" in result  # sanskrit exists

    def test_empty_list_returns_empty(self):
        result = build_context_string([])
        assert result == ""

    def test_multiple_shlokas_separated(self, sample_shlokas_list):
        result = build_context_string(sample_shlokas_list)
        assert result.count("---") == len(sample_shlokas_list)

    def test_preserves_devanagari(self, sample_shloka):
        result = build_context_string([sample_shloka])
        assert "नाट्यशास्त्रमिदं" in result


class TestIsMetaQuerySimple:
    def test_brief_request_detected(self):
        assert is_meta_query_simple("give it in brief") is True

    def test_short_request_detected(self):
        assert is_meta_query_simple("make it short") is True

    def test_summarize_detected(self):
        assert is_meta_query_simple("summarize") is True

    def test_elaborate_detected(self):
        assert is_meta_query_simple("elaborate") is True

    def test_definition_and_example_detected(self):
        assert is_meta_query_simple("definition and example") is True

    def test_topic_query_not_meta(self):
        assert is_meta_query_simple("What is Abhinaya?") is False

    def test_long_query_not_meta(self):
        assert is_meta_query_simple("Can you explain the concept of rasa in detail with examples from Bharatanatyam?") is False

    def test_empty_string(self):
        assert is_meta_query_simple("") is False

    def test_translate_detected(self):
        assert is_meta_query_simple("translate") is True

    def test_what_does_that_mean(self):
        assert is_meta_query_simple("what does that mean?") is True


class TestGetSearchQuery:
    def test_no_history_returns_original(self):
        result = get_search_query("What is rasa?", None)
        assert result == "What is rasa?"

    def test_empty_history_returns_original(self):
        result = get_search_query("What is rasa?", [])
        assert result == "What is rasa?"

    def test_meta_query_returns_last_topic(self):
        history = [
            {"role": "user", "content": "What is Abhinaya?"},
            {"role": "assistant", "content": "Abhinaya is the art of expression..."},
        ]
        result = get_search_query("give it in brief", history)
        assert result == "What is Abhinaya?"

    def test_topic_query_ignores_history(self):
        history = [
            {"role": "user", "content": "What is Abhinaya?"},
            {"role": "assistant", "content": "..."},
        ]
        result = get_search_query("What is Rasa?", history)
        assert result == "What is Rasa?"

    def test_meta_query_skips_meta_history(self):
        history = [
            {"role": "user", "content": "What are mudras?"},
            {"role": "assistant", "content": "Mudras are..."},
            {"role": "user", "content": "elaborate"},
            {"role": "assistant", "content": "In more detail..."},
        ]
        result = get_search_query("make it brief", history)
        assert result == "What are mudras?"


class TestBuildMessages:
    def test_basic_message_structure(self):
        messages = build_messages("What is rasa?", "Some context")
        assert messages[0]["role"] == "system"
        assert messages[-1]["role"] == "user"
        assert "What is rasa?" in messages[-1]["content"]

    def test_context_included(self):
        messages = build_messages("query", "Retrieved shloka text here")
        user_msg = messages[-1]["content"]
        assert "Retrieved shloka text here" in user_msg

    def test_empty_context_fallback(self):
        messages = build_messages("What is rasa?", "   ")
        user_msg = messages[-1]["content"]
        assert "expert knowledge" in user_msg.lower()

    def test_detail_keyword_triggers_instruction(self):
        messages = build_messages("explain in detail about rasa", "context")
        user_msg = messages[-1]["content"]
        assert "detailed" in user_msg.lower() or "deeper" in user_msg.lower()

    def test_brief_keyword_triggers_short_format(self):
        messages = build_messages("give a brief answer about mudras", "context")
        user_msg = messages[-1]["content"]
        assert "short" in user_msg.lower() or "brief" in user_msg.lower()

    def test_compare_keyword_triggers_table_instruction(self):
        messages = build_messages("compare Bharatanatyam vs Kathak", "context")
        user_msg = messages[-1]["content"]
        assert "table" in user_msg.lower() or "comparison" in user_msg.lower()

    def test_history_included_in_chain(self):
        history = [
            {"role": "user", "content": "What is Abhinaya?"},
            {"role": "assistant", "content": "Abhinaya is..."},
        ]
        messages = build_messages("elaborate", "context", history)
        # system + 2 history + 1 user = 4 messages
        assert len(messages) == 4
        assert messages[1]["role"] == "user"
        assert messages[2]["role"] == "assistant"

    def test_system_prompt_contains_rules(self):
        messages = build_messages("test", "context")
        system = messages[0]["content"]
        assert "Natya Shastra" in system
        assert "DOMAIN CHECK" in system
        assert "SHLOKA INTEGRITY" in system
