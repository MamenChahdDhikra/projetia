from __future__ import annotations

from typing import Any

from functools import lru_cache

from langchain_core.messages import HumanMessage
from langgraph.graph import END, START, StateGraph

from app.agents.auditor import auditor_node
from app.agents.execution import execution_node
from app.agents.expert import expert_node
from app.agents.orchestrator import orchestrator_node
from app.schemas.state import WorkflowState
from app.core.config import get_settings


def _route_after_auditor(state: WorkflowState) -> str:
    if state.get("final_status") == "Requires Human Intervention":
        return END
    if state.get("is_approved"):
        return "execution"
    if int(state.get("revision_count", 0)) >= get_settings().max_revisions:
        return END
    return "expert"


def build_workflow_graph():
    graph = StateGraph(WorkflowState)
    graph.add_node("orchestrator", orchestrator_node)
    graph.add_node("expert", expert_node)
    graph.add_node("auditor", auditor_node)
    graph.add_node("execution", execution_node)

    graph.add_edge(START, "orchestrator")
    graph.add_edge("orchestrator", "expert")
    graph.add_edge("expert", "auditor")
    graph.add_conditional_edges("auditor", _route_after_auditor, {"expert": "expert", "execution": "execution", END: END})
    graph.add_edge("execution", END)
    return graph.compile()


@lru_cache
def get_workflow_graph():
    return build_workflow_graph()


def initial_workflow_state(query: str, user_role: str, company_id: str) -> dict[str, Any]:
    return {
        "query": query,
        "user_role": user_role,
        "company_id": company_id,
        "access_token": "",
        "actor_type": "unknown",
        "actor_id": "",
        "actor_name": "Unknown",
        "actor_email": "",
        "request_count": 0,
        "is_on_leave": False,
        "leave_until": "",
        "leave_reason": "",
        "revision_count": 0,
        "is_approved": False,
        "final_status": "Pending",
        "auditor_status": "",
        "auditor_risk_level": "",
        "database_updates": [],
        "messages": [HumanMessage(content=query)],
        "logs": [f"Workflow started for company_id={company_id}, user_role={user_role}."],
    }
