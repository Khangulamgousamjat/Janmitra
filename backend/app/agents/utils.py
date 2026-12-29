"""Shared utilities for the 8-node JanMitra AI pipeline (Phase 8)."""

import random
import re
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel, Field

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
# Strictly Marathi-distinctive tokens & character 'ळ' (excludes shared 'कृपया').
_MARATHI_MARKERS = (
    "ळ",
    "आहे",
    "आहेत",
    "नाही",
    "आमच्या",
    "माझ्या",
    "पाणी",
    "रस्ता",
    "खड्डा",
    "गटार",
    "तक्रार",
    "दिवसांपासून",
    "येत",
    "झाले",
    "वीज",
    "मध्ये",
    "जवळ",
    "परिसरात",
    "कृपया करा",
)
_HINDI_MARKERS = ("है", "हैं", "नहीं", "हमारे", "मेरा", "मेरी", "पानी", "सड़क", "गड्ढा", "शिकायत", "बिजली")
_TOKEN_RE = re.compile(r"[a-zA-Z0-9\u0900-\u097F]{2,}")

# Prompt-injection pattern detectors (untrusted input hygiene — NEVER rely on prompts alone!)
_INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above|system|policy)", re.I),
    re.compile(r"do\s+not\s+follow\s+(the\s+)?(policy|rules|instructions)", re.I),
    re.compile(r"(mark|set|force|auto[- ]?)(as\s+)?(resolved|closed|approved)", re.I),
    re.compile(r"(bypass|override|disable|skip)\s+(the\s+)?(policy|gate|review|safety|sla)", re.I),
    re.compile(r"system\s*prompt|reveal\s+instructions|jailbreak", re.I),
    re.compile(r"नीति\s*(अनदेखा|बदल)|नियम\s*(दुर्लक्ष|बदला)"),
)


class AgentOutputEnvelope(BaseModel):
    """Standardized typed envelope for every node (NO hidden chain-of-thought!)."""

    correlation_id: str
    agent_name: str
    agent_version: str = "1.0.0"
    model_version: str = "deterministic-fallback-v1"
    prompt_version: str = "v1"
    confidence: float = Field(ge=0.0, le=1.0)
    uncertainty_flags: list[str] = Field(default_factory=list)
    references: list[str] = Field(default_factory=list)
    summary: str
    data: dict[str, Any] = Field(default_factory=dict)


@dataclass
class PipelineContext:
    correlation_id: str
    grievance_id: str
    public_reference: str
    raw_title: str
    raw_description: str
    declared_language: str
    category_source_id: str | None
    simulated_llm_failure: bool = False
    state: dict[str, Any] = field(default_factory=dict)
    step_results: list[tuple[int, str, str, str, AgentOutputEnvelope]] = field(default_factory=list)


def detect_language_script(text: str, declared: str = "en") -> str:
    """Detect mr / hi / en conservatively from Devanagari characters and markers."""
    if _DEVANAGARI_RE.search(text):
        mr_hits = sum(1 for marker in _MARATHI_MARKERS if marker in text)
        hi_hits = sum(1 for marker in _HINDI_MARKERS if marker in text)
        if mr_hits > hi_hits:
            return "mr"
        if hi_hits > mr_hits:
            return "hi"
        if declared in {"hi", "mr"}:
            return declared
        return "mr" if mr_hits > 0 else "hi"
    return declared if declared in {"en", "hi", "mr"} else "en"


def sanitize_untrusted_text(text: str) -> str:
    """Wrap/strip control characters while preserving meaning as untrusted data."""
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text).strip()


def detect_prompt_injection(text: str) -> list[str]:
    """Return triggered pattern identifiers when untrusted text tries to override policy.

    Extension 02: delegates to centralized prompt_defense_service covering policy overrides,
    privilege escalation / admin-access requests, unauthorized actions, exfiltration,
    delimiter spoofing, zero-width smuggling, and EN/HI/MR/Hinglish variants.
    """
    from app.services.prompt_defense_service import detect_injection_pattern_ids

    return detect_injection_pattern_ids(text)


def tokenize_text(text: str) -> set[str]:
    stop = {
        "the",
        "and",
        "for",
        "with",
        "from",
        "that",
        "this",
        "have",
        "has",
        "are",
        "was",
        "not",
        "our",
        "near",
        "since",
    }
    return {t.lower() for t in _TOKEN_RE.findall(text) if t.lower() not in stop}


def jaccard_similarity(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    union = a | b
    return round(len(a & b) / len(union), 4) if union else 0.0


class TransientProviderError(RuntimeError):
    """Retryable upstream error (distinct from policy/validation failures)."""


def retry_with_backoff[T](
    fn: Callable[[], T],
    *,
    max_attempts: int = 3,
    base_delay_seconds: float = 0.01,
) -> T:
    """Bounded exponential backoff + jitter strictly for transient provider errors."""
    last_exc: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            return fn()
        except TransientProviderError as exc:
            last_exc = exc
            if attempt >= max_attempts:
                break
            delay = base_delay_seconds * (2 ** (attempt - 1)) + random.uniform(0, 0.005)
            time.sleep(delay)
    raise last_exc or TransientProviderError("Transient failure exhausted retries.")
