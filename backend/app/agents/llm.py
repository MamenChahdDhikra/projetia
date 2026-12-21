from __future__ import annotations

import os
from typing import Any

from app.core.config import get_settings


def get_chat_model(task: str) -> Any | None:
    settings = get_settings()
    if not settings.groq_api_key:
        return None

    try:
        from langchain_groq import ChatGroq
    except Exception as exc:  # pragma: no cover - import guard
        raise RuntimeError("langchain-groq is required when GROQ_API_KEY is set.") from exc

    os.environ.setdefault("GROQ_API_KEY", settings.groq_api_key)
    if settings.langsmith_api_key:
        os.environ.setdefault("LANGSMITH_API_KEY", settings.langsmith_api_key)
        os.environ.setdefault("LANGSMITH_TRACING", "true" if settings.langsmith_tracing else "false")

    model_name = {
        "orchestrator": settings.orchestrator_model,
        "expert": settings.expert_model,
        "auditor": settings.auditor_model,
    }.get(task, settings.expert_model)

    return ChatGroq(
        model=model_name,
        temperature=settings.groq_temperature,
    )
