from __future__ import annotations

from typing import Any

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig

from app.core.config import get_settings
from app.schemas.state import WorkflowState
from app.schemas.workflow import IntentVariables, OrchestratorDecision
from app.agents.llm import get_chat_model


DEPARTMENT_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Finance": ("budget", "invoice", "expense", "cost", "payment", "finance", "revenue"),
    "HR": ("employee", "hiring", "onboarding", "benefit", "leave", "payroll", "hr"),
    "Operations": ("inventory", "stock", "warehouse", "shipment", "ops", "logistics"),
    "IT": ("system", "server", "access", "software", "security", "it", "laptop"),
    "Legal": ("contract", "policy", "compliance", "legal", "nda", "regulation"),
    "Sales": ("lead", "customer", "renewal", "deal", "sales", "pricing"),
    "Customer_Support": ("support", "complaint", "ticket", "refund", "customer", "issue"),
}


def _fallback_orchestrator(state: WorkflowState) -> OrchestratorDecision:
    settings = get_settings()
    query = state["query"].lower()
    user_role = state.get("user_role", "internal").lower()

    if user_role == "external":
        department = settings.external_customer_department
        is_external = True
    else:
        department = settings.external_customer_department
        score = 0
        for routed_department, keywords in DEPARTMENT_KEYWORDS.items():
            keyword_hits = sum(1 for keyword in keywords if keyword in query)
            if keyword_hits > score:
                score = keyword_hits
                department = routed_department
        is_external = False

    entities: dict[str, Any] = {}
    for token in ("budget", "inventory", "stock", "employee", "customer", "policy"):
        if token in query:
            entities[token] = True

    return OrchestratorDecision(
        department_routed=department,
        extracted_intent=IntentVariables(
            entities=entities,
            constraints=[f"user_role={user_role}", f"company_id={state.get('company_id', '')}"],
            requested_action=state["query"],
            priority="normal",
        ),
        reasoning="Heuristic routing fallback used because no LLM credentials were configured.",
        is_external_customer=is_external,
    )


def orchestrator_node(state: WorkflowState, config: RunnableConfig) -> dict[str, Any]:
    settings = get_settings()
    user_role = config.get("configurable", {}).get("user_role", state.get("user_role", "internal"))
    company_id = config.get("configurable", {}).get("company_id", state.get("company_id", ""))
    model = get_chat_model("orchestrator")

    if model is None:
        decision = _fallback_orchestrator({**state, "user_role": str(user_role), "company_id": str(company_id)})
    else:
        structured_model = model.with_structured_output(OrchestratorDecision)
        prompt = [
            SystemMessage(
                content=(
                    "You are the enterprise orchestrator. Route strictly and safely. "
                    f"If the user is external, route only to {settings.external_customer_department}. "
                    "Return a strict JSON object with department_routed, extracted_intent, reasoning, and is_external_customer."
                )
            ),
            HumanMessage(
                content=(
                    f"company_id: {company_id}\n"
                    f"user_role: {user_role}\n"
                    f"query: {state['query']}"
                )
            ),
        ]
        try:
            decision = structured_model.invoke(prompt)
        except Exception as exc:
            decision = _fallback_orchestrator({**state, "user_role": str(user_role), "company_id": str(company_id)})
            return {
                "user_role": str(user_role),
                "company_id": str(company_id),
                "department_routed": decision.department_routed,
                "extracted_intent": decision.extracted_intent.model_dump(),
                "messages": [AIMessage(content=f"Orchestrator routed request to {decision.department_routed}.")],
                "logs": [
                    f"Orchestrator completed for company_id={company_id}, user_role={user_role}, department={decision.department_routed}.",
                    f"Orchestrator fallback used after structured output failure: {exc}",
                ],
            }

    if str(user_role).lower() == "external":
        decision = OrchestratorDecision(
            department_routed=settings.external_customer_department,
            extracted_intent=decision.extracted_intent,
            reasoning=decision.reasoning,
            is_external_customer=True,
        )
    elif decision.department_routed not in set(DEPARTMENT_KEYWORDS) | {settings.external_customer_department}:
        decision = _fallback_orchestrator({**state, "user_role": str(user_role), "company_id": str(company_id)})

    return {
        "user_role": str(user_role),
        "company_id": str(company_id),
        "department_routed": decision.department_routed,
        "extracted_intent": decision.extracted_intent.model_dump(),
        "messages": [AIMessage(content=f"Orchestrator routed request to {decision.department_routed}.")],
        "logs": [
            f"Orchestrator completed for company_id={company_id}, user_role={user_role}, department={decision.department_routed}."
        ],
    }
