"""
Shared fixtures for AI Core unit tests.
"""

import pytest
from unittest.mock import MagicMock, AsyncMock, patch
import uuid


SAMPLE_SHLOKA_ROW = {
    "id": uuid.UUID("a1b2c3d4-e5f6-7890-abcd-ef1234567890"),
    "shloka_iast": "nāṭyaśāstram idaṃ proktaṃ",
    "sanskrit": "नाट्यशास्त्रमिदं प्रोक्तं",
    "transliteration": "natyashastram idam proktam",
    "translation": "This Natya Shastra was proclaimed",
    "explanation": "The opening verse of the Natya Shastra.",
    "application": "Foundation of Indian performing arts.",
    "chapter": "Chapter 1",
    "category": "Introduction",
}

SAMPLE_SHLOKA_ROW_MINIMAL = {
    "id": uuid.UUID("b2c3d4e5-f6a7-8901-bcde-f12345678901"),
    "shloka_iast": None,
    "sanskrit": "कर्मण्येवाधिकारस्ते",
    "transliteration": None,
    "translation": "You have the right to action alone.",
    "explanation": None,
    "application": None,
    "chapter": None,
    "category": None,
}

SAMPLE_EMBEDDING_768 = [0.01] * 768


@pytest.fixture
def sample_shloka():
    return SAMPLE_SHLOKA_ROW.copy()


@pytest.fixture
def sample_shloka_minimal():
    return SAMPLE_SHLOKA_ROW_MINIMAL.copy()


@pytest.fixture
def sample_shlokas_list():
    return [
        SAMPLE_SHLOKA_ROW.copy(),
        SAMPLE_SHLOKA_ROW_MINIMAL.copy(),
        {
            **SAMPLE_SHLOKA_ROW.copy(),
            "id": uuid.UUID("c3d4e5f6-a7b8-9012-cdef-123456789012"),
            "shloka_iast": "raso vai saḥ",
            "translation": "He indeed is rasa.",
            "chapter": "Chapter 6",
        },
    ]


@pytest.fixture
def sample_embedding():
    return SAMPLE_EMBEDDING_768.copy()


@pytest.fixture
def mock_openrouter_response():
    return {
        "choices": [{"message": {"content": "Test response about Natya Shastra."}}]
    }


@pytest.fixture
def mock_openrouter_stream_chunks():
    return [
        'data: {"choices":[{"delta":{"content":"This "}}]}',
        'data: {"choices":[{"delta":{"content":"is "}}]}',
        'data: {"choices":[{"delta":{"content":"a test."}}]}',
        "data: [DONE]",
    ]
