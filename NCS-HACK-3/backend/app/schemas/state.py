from __future__ import annotations

import operator
from typing import Any, Annotated, TypedDict

from langchain_core.messages import BaseMessage


class WorkflowState(TypedDict, total=False):
    query: str
    user_role: str
    company_id: str
    access_token: str
    actor_type: str
    actor_id: str
    actor_name: str
    actor_email: str
    request_count: int
    is_on_leave: bool
    leave_until: str
    leave_reason: str
    department_routed: str
    extracted_intent: dict[str, Any]
    expert_proposal: dict[str, Any]
    auditor_feedback: str
    auditor_status: str
    auditor_risk_level: str
    is_approved: bool
    revision_count: int
    final_status: str
    database_updates: list[str]
    messages: Annotated[list[BaseMessage], operator.add]
    logs: Annotated[list[str], operator.add]
