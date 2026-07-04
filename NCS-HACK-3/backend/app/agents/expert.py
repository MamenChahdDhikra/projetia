from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Any

from langchain_core.messages import AIMessage
from langchain_core.runnables import RunnableConfig

from app.agents.llm import get_chat_model
from app.db.repositories import (
    fetch_company_inventory,
    fetch_customer_snapshot,
    fetch_department_budgets,
    fetch_employee_snapshot,
    fetch_policy_chunks,
)
from app.schemas.state import WorkflowState
from app.schemas.workflow import ActionProposal, PolicyCitation, ProposedAction
from app.tools.policy_rag import search_policy_context


def _build_database_facts(company_id: str, department: str) -> list[dict[str, Any]]:
    facts: list[dict[str, Any]] = []
    facts.append({"inventory": fetch_company_inventory(company_id)})
    facts.append({"budgets": fetch_department_budgets(company_id)})
    facts.append({"employees": fetch_employee_snapshot(company_id, department=department)})
    facts.append({"customers": fetch_customer_snapshot(company_id)})
    facts.append({"policy_chunks": fetch_policy_chunks(company_id, department)})
    return facts


def _extract_leave_days(query: str) -> int | None:
    match = re.search(r"(\d+)\s*(day|days|week|weeks)", query.lower())
    if not match:
        return None
    quantity = int(match.group(1))
    unit = match.group(2)
    if unit.startswith("week"):
        return quantity * 7
    return quantity


def _is_leave_request(query: str) -> bool:
    lowered = query.lower()
    return any(token in lowered for token in ("take a break", "leave", "vacation", "time off", "absence"))


def _normalize_proposal(proposal: ActionProposal, query: str) -> ActionProposal:
    normalized_actions: list[ProposedAction] = []
    query_lower = query.lower()

    for action in proposal.actions:
        payload = dict(action.payload)
        if action.action_type in {"insert_inventory", "update_inventory"}:
            if "item_name" not in payload and "product" in payload:
                payload["item_name"] = payload["product"]
            if "item_name" not in payload and "item" in payload:
                payload["item_name"] = payload["item"]
            if "stock_count" not in payload:
                if "quantity" in payload:
                    try:
                        payload["stock_count"] = int(payload["quantity"])
                    except Exception:
                        payload["stock_count"] = 1
                else:
                    payload["stock_count"] = 1
            if action.action_type == "insert_inventory":
                simple_request = any(token in query_lower for token in ("new", "add", "get", "need", "want", "request"))
                human_approval = action.requires_human_approval and not simple_request
                if not action.requires_human_approval and not simple_request:
                    human_approval = True
            else:
                human_approval = True
            normalized_actions.append(
                action.model_copy(
                    update={
                        "payload": payload,
                        "requires_human_approval": human_approval,
                    }
                )
            )
            continue

        if action.action_type in {"request_leave", "update_worker"}:
            leave_days = payload.get("leave_days")
            if leave_days is None:
                leave_days = _extract_leave_days(query) or 21
            start_date = datetime.now(timezone.utc).date()
            leave_until = start_date + timedelta(days=int(leave_days))
            payload.setdefault("availability_status", "on_leave")
            payload.setdefault("status", "on_leave")
            payload.setdefault("leave_reason", payload.get("leave_reason") or "Leave request submitted through the workflow.")
            payload["leave_days"] = int(leave_days)
            payload["leave_until"] = leave_until.isoformat()
            payload["leave_start_date"] = start_date.isoformat()
            normalized_actions.append(
                action.model_copy(
                    update={
                        "payload": payload,
                        "requires_human_approval": True,
                    }
                )
            )
            continue

        normalized_actions.append(action)

    confidence = proposal.confidence
    if normalized_actions and any(action.action_type == "insert_inventory" for action in normalized_actions):
        confidence = max(confidence, 0.75)
    if normalized_actions and any(action.action_type in {"request_leave", "update_worker"} for action in normalized_actions):
        confidence = max(confidence, 0.8)

    summary = proposal.summary
    if normalized_actions and "inventory" in query_lower and "insert_inventory" in {action.action_type for action in normalized_actions}:
        summary = f"The request appears to be a straightforward inventory add for {normalized_actions[0].payload.get('item_name', 'the requested item')}."
    if normalized_actions and _is_leave_request(query) and any(action.action_type in {"request_leave", "update_worker"} for action in normalized_actions):
        summary = "The request is a leave or time-off request that should update the worker availability window."

    return proposal.model_copy(update={"actions": normalized_actions, "confidence": confidence, "summary": summary})


def _fallback_proposal(state: WorkflowState, department: str, company_id: str) -> ActionProposal:
    query = state["query"].lower()
    policy_hits = search_policy_context(company_id=company_id, department=department, query=state["query"])
    database_facts = _build_database_facts(company_id, department)
    actions: list[ProposedAction] = []
    risk_flags: list[str] = []

    if _is_leave_request(state["query"]):
        leave_days = _extract_leave_days(state["query"]) or 21
        actor_name = state.get("actor_name") or "the current worker"
        actor_email = state.get("actor_email") or ""
        if state.get("actor_id") or actor_email:
            actions.append(
                ProposedAction(
                    action_type="request_leave",
                    table="workers",
                    payload={
                        "full_name": actor_name,
                        "email": actor_email,
                        "leave_days": leave_days,
                        "leave_reason": state["query"],
                    },
                    where={},
                    rationale="The request is a leave/time-off request that should update the worker availability record.",
                    requires_human_approval=True,
                )
            )
            risk_flags.append("leave requests need human or policy approval in the current workflow.")
        else:
            actions.append(
                ProposedAction(
                    action_type="append_audit_note",
                    table="audit_logs",
                    payload={"note": "Leave request detected but no authenticated worker context was available."},
                    where={},
                    rationale="The workflow needs an authenticated worker identity to process leave requests safely.",
                    requires_human_approval=True,
                )
            )
            risk_flags.append("authenticated worker context is missing")

    if "stock" in query or "inventory" in query:
        actions.append(
            ProposedAction(
                action_type="update_inventory",
                table="company_inventory",
                payload={"item_name": "unspecified", "stock_count": 1, "custom_attributes": {"source": "fallback"}},
                where={"item_name": "unspecified"},
                rationale="Inventory-related request detected in the query.",
                requires_human_approval=False,
            )
        )
        risk_flags.append("fallback inferred a generic inventory item; this is safe for review but may need user confirmation.")

    if not actions:
        actions.append(
            ProposedAction(
                action_type="append_audit_note",
                table="audit_logs",
                payload={"note": "Fallback proposal generated with no concrete database mutation."},
                where={},
                rationale="No safe deterministic mutation could be inferred from the request.",
                requires_human_approval=True,
            )
        )
        risk_flags.append("proposal is informational only")

    citations = [
        PolicyCitation(
            source_id=str(hit.get("id", "")),
            department=department,
            page_number=hit.get("metadata", {}).get("page_number"),
            chunk_index=int(hit.get("metadata", {}).get("chunk_index", 0)),
            score=hit.get("score"),
            excerpt=str(hit.get("text", ""))[:500],
        )
        for hit in policy_hits
    ]

    return ActionProposal(
        department=department,
        summary="Fallback action proposal generated without an LLM.",
        policy_citations=citations,
        database_facts=database_facts,
        actions=actions,
        risk_flags=risk_flags,
        confidence=0.35,
    )


def expert_node(state: WorkflowState, config: RunnableConfig) -> dict[str, Any]:
    company_id = str(config.get("configurable", {}).get("company_id", state.get("company_id", "")))
    department = str(state.get("department_routed", "Customer_Support"))
    model = get_chat_model("expert")

    policy_search_error = None
    try:
        policy_hits = search_policy_context(company_id=company_id, department=department, query=state["query"])
    except Exception as exc:
        policy_hits = []
        policy_search_error = str(exc)
    database_facts = _build_database_facts(company_id, department)

    if model is None:
        proposal = _fallback_proposal(state, department, company_id)
    else:
        structured_model = model.with_structured_output(ActionProposal)
        prompt = (
            "You are the department expert. Use the policy excerpts and database facts to produce "
            "a strict ActionProposal. Do not execute anything. Recommend one or more safe actions with a rationale.\n"
            "For inventory requests, use action_type insert_inventory with payload keys item_name and stock_count.\n"
            "Use stock_count=1 when the request is for a single new item and the quantity is not specified.\n"
            "Set requires_human_approval to false for straightforward low-risk inventory requests, and true only when there is a clear risk or ambiguity.\n"
            "For leave or time-off requests, use action_type request_leave or update_worker with table workers, and include leave_days, leave_reason, leave_until, and availability_status=on_leave.\n"
            "Leave requests should reference the authenticated worker if actor_name or actor_email is available.\n"
            "The summary should explain the business intent in one short sentence.\n\n"
            f"Department: {department}\n"
            f"Query: {state['query']}\n"
            f"Policy context: {policy_hits}\n"
            f"Database facts: {database_facts}\n"
            f"Extracted intent: {state.get('extracted_intent', {})}"
        )
        try:
            proposal = _normalize_proposal(structured_model.invoke(prompt), state["query"])
        except Exception as exc:
            proposal = _fallback_proposal(state, department, company_id)
            return {
                "expert_proposal": proposal.model_dump(),
                "messages": [AIMessage(content=f"Expert proposal prepared for {department}.")],
                "logs": [
                    f"Expert gathered {len(policy_hits)} policy hits and prepared a proposal for {department}.",
                    f"Expert fallback used after structured output failure: {exc}",
                ]
                + ([f"Policy search fallback was used: {policy_search_error}"] if policy_search_error else []),
            }

    return {
        "expert_proposal": proposal.model_dump(),
        "messages": [AIMessage(content=f"Expert proposal prepared for {department}.")],
        "logs": [
            f"Expert gathered {len(policy_hits)} policy hits and prepared a proposal for {department}."
        ]
        + ([f"Policy search fallback was used: {policy_search_error}"] if policy_search_error else []),
    }
