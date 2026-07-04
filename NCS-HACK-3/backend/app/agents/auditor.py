from __future__ import annotations

from typing import Any

from langchain_core.messages import AIMessage
from langchain_core.runnables import RunnableConfig

from app.agents.llm import get_chat_model
from app.core.config import get_settings
from app.db.repositories import insert_audit_log
from app.schemas.state import WorkflowState
from app.schemas.workflow import ActionProposal, AuditReview


def _serialize_state(state: WorkflowState) -> dict[str, Any]:
    return {
        "query": state.get("query"),
        "user_role": state.get("user_role"),
        "company_id": state.get("company_id"),
        "actor_type": state.get("actor_type"),
        "actor_id": state.get("actor_id"),
        "actor_name": state.get("actor_name"),
        "actor_email": state.get("actor_email"),
        "request_count": state.get("request_count"),
        "is_on_leave": state.get("is_on_leave"),
        "leave_until": state.get("leave_until"),
        "leave_reason": state.get("leave_reason"),
        "department_routed": state.get("department_routed"),
        "extracted_intent": state.get("extracted_intent", {}),
        "expert_proposal": state.get("expert_proposal", {}),
        "auditor_feedback": state.get("auditor_feedback"),
        "is_approved": state.get("is_approved"),
        "revision_count": state.get("revision_count"),
        "final_status": state.get("final_status"),
        "logs": list(state.get("logs", [])),
    }


def _fallback_audit(state: WorkflowState, proposal: ActionProposal) -> AuditReview:
    if not proposal.actions:
        return AuditReview(
            approved=False,
            feedback="The proposal has no concrete actions and cannot be executed safely.",
            status="Rejected",
            risk_level="medium",
        )

    if any(action.requires_human_approval for action in proposal.actions):
        return AuditReview(
            approved=False,
            feedback="One or more actions require human approval before execution.",
            status="Rejected",
            risk_level="medium",
        )

    if proposal.confidence < 0.65:
        return AuditReview(
            approved=False,
            feedback="Proposal confidence is too low for autonomous execution.",
            status="Rejected",
            risk_level="medium",
        )

    return AuditReview(
        approved=True,
        feedback="Proposal is internally consistent and policy aligned.",
        status="Approved",
        risk_level="low",
    )


def _policy_alignment_notes(proposal: ActionProposal) -> str:
    if not proposal.actions:
        return "No concrete actions were proposed."

    action_descriptions = ", ".join(
        f"{action.action_type} on {action.table}" for action in proposal.actions
    )
    if any(action.requires_human_approval for action in proposal.actions):
        return f"Actions are present but at least one action requires human approval: {action_descriptions}."
    return f"Actions appear executable without human approval: {action_descriptions}."


def _inventory_budget_guard(state: WorkflowState, proposal: ActionProposal) -> AuditReview | None:
    inventory_actions = [action for action in proposal.actions if action.action_type in {"insert_inventory", "update_inventory"}]
    if not inventory_actions:
        return None

    budgets: list[dict[str, Any]] = []
    for fact in proposal.database_facts:
        if isinstance(fact, dict) and "budgets" in fact:
            maybe_budgets = fact.get("budgets") or []
            if isinstance(maybe_budgets, list):
                budgets.extend([budget for budget in maybe_budgets if isinstance(budget, dict)])

    if not budgets:
        return AuditReview(
            approved=False,
            feedback="Rejected because no department budget was found for this request, so the purchase cannot be validated.",
            status="Rejected",
            risk_level="medium",
        )

    department = str(state.get("department_routed", ""))
    scoped_budgets = [budget for budget in budgets if str(budget.get("department_name", "")).lower() == department.lower()]
    relevant_budgets = scoped_budgets or budgets

    for budget in relevant_budgets:
        allocated = float(budget.get("allocated_amount") or 0)
        spent = float(budget.get("spent_amount") or 0)
        remaining = allocated - spent
        if remaining <= 0:
            return AuditReview(
                approved=False,
                feedback=(
                    f"Rejected because the available budget is exhausted for {budget.get('department_name', department)}. "
                    f"Allocated {allocated:.2f}, spent {spent:.2f}, remaining {remaining:.2f}."
                ),
                status="Rejected",
                risk_level="high",
            )

    return None


def auditor_node(state: WorkflowState, config: RunnableConfig) -> dict[str, Any]:
    settings = get_settings()
    revision_count = int(state.get("revision_count", 0))
    proposal = ActionProposal.model_validate(state.get("expert_proposal", {}))
    model = get_chat_model("auditor")

    if revision_count >= settings.max_revisions:
        feedback = "Requires Human Intervention: revision limit reached."
        sanitized_state = _serialize_state(state)
        insert_audit_log(
            company_id=str(state.get("company_id", "")),
            request_id=str(config.get("configurable", {}).get("request_id", "request-unknown")),
            actor_type=str(state.get("actor_type", "")) or None,
            actor_id=str(state.get("actor_id", "")) or None,
            actor_name=str(state.get("actor_name", "")) or None,
            actor_email=str(state.get("actor_email", "")) or None,
            user_role=str(config.get("configurable", {}).get("user_role", state.get("user_role", "internal"))),
            department=str(state.get("department_routed", "Customer_Support")),
            query=str(state.get("query", "")),
            status="Requires Human Intervention",
            state_snapshot=sanitized_state,
            proposal_snapshot=proposal.model_dump(),
            auditor_snapshot={"approved": False, "feedback": feedback, "revision_count": revision_count},
        )
        return {
            "is_approved": False,
            "auditor_feedback": feedback,
            "auditor_status": "Requires Human Intervention",
            "auditor_risk_level": "high",
            "final_status": "Requires Human Intervention",
            "logs": [feedback],
            "messages": [AIMessage(content=feedback)],
        }

    if model is None:
        review = _fallback_audit(state, proposal)
    else:
        guard_review = _inventory_budget_guard(state, proposal)
        if guard_review is not None:
            review = guard_review
        else:
            structured_model = model.with_structured_output(AuditReview)
            prompt = (
                "You are the compliance auditor. Review the proposal against the current state and decide whether it can be executed now. "
                "Be practical, not overly conservative. Approve straightforward low-risk operational requests when the proposal is concrete, "
                "the action is aligned with the query, and there is no obvious policy conflict. Reject only when there is a real issue.\n\n"
                "When rejecting, mention the exact problems in plain language, such as missing item names, wrong department, budget conflict, "
                "policy conflict, missing quantity, or unclear impact.\n"
                "When approving, mention the key reason it is safe and include a short note about the expected database impact.\n"
                "Always return a concise status, a human-readable feedback string, and a realistic risk level.\n\n"
                f"Revision count: {revision_count}\n"
                f"Current state: {state}\n"
                f"Proposal: {proposal.model_dump()}\n"
                f"Alignment notes: {_policy_alignment_notes(proposal)}"
            )
            try:
                review = structured_model.invoke(prompt)
            except Exception as exc:
                review = _fallback_audit(state, proposal)
                review = AuditReview(
                    approved=review.approved,
                    feedback=f"{review.feedback} Auditor structured output failed; fallback review applied.",
                    status=review.status,
                    risk_level=review.risk_level,
                )
                print(f"[auditor] structured output failed, using fallback: {exc}")

    if review.approved and "database" not in review.feedback.lower():
        review = AuditReview(
            approved=review.approved,
            feedback=f"{review.feedback} Expected database impact: the approved action would upsert the requested record into the relevant table.",
            status=review.status,
            risk_level=review.risk_level,
        )

    if not review.approved and "because" not in review.feedback.lower():
        review = AuditReview(
            approved=review.approved,
            feedback=f"{review.feedback} Problems found: the proposal is not specific enough or has a risk mismatch for the requested action.",
            status=review.status,
            risk_level=review.risk_level,
        )

    if not review.approved:
        revision_count += 1

    final_status = review.status
    if revision_count >= settings.max_revisions and not review.approved:
        final_status = "Requires Human Intervention"
        review = AuditReview(
            approved=False,
            feedback=f"{review.feedback} Requires Human Intervention.",
            status="Requires Human Intervention",
            risk_level=review.risk_level,
        )

    sanitized_state = _serialize_state({**state, "revision_count": revision_count, "final_status": final_status, "auditor_feedback": review.feedback, "is_approved": review.approved})
    insert_audit_log(
        company_id=str(state.get("company_id", "")),
        request_id=str(config.get("configurable", {}).get("request_id", "request-unknown")),
        actor_type=str(state.get("actor_type", "")) or None,
        actor_id=str(state.get("actor_id", "")) or None,
        actor_name=str(state.get("actor_name", "")) or None,
        actor_email=str(state.get("actor_email", "")) or None,
        user_role=str(config.get("configurable", {}).get("user_role", state.get("user_role", "internal"))),
        department=str(state.get("department_routed", "Customer_Support")),
        query=str(state.get("query", "")),
        status=final_status,
        state_snapshot=sanitized_state,
        proposal_snapshot=proposal.model_dump(),
        auditor_snapshot=review.model_dump(),
    )

    return {
        "is_approved": review.approved,
        "auditor_feedback": review.feedback,
        "auditor_status": review.status,
        "auditor_risk_level": review.risk_level,
        "revision_count": revision_count,
        "final_status": final_status,
        "messages": [AIMessage(content=f"Auditor status: {final_status}.")],
        "logs": [
            f"Auditor reviewed proposal. status={final_status}, approved={review.approved}, revision_count={revision_count}."
        ],
    }
