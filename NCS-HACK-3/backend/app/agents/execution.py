from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from psycopg.types.json import Jsonb

from app.db.enterprise import enterprise_connection
from app.schemas.state import WorkflowState
from app.schemas.workflow import ActionProposal, ProposedAction


def _jsonb(value: dict[str, Any] | None) -> Jsonb:
    return Jsonb(value or {})


def _serialize_state(state: WorkflowState) -> dict[str, Any]:
    serializable_messages = [
        {"type": message.type, "content": getattr(message, "content", str(message))}
        for message in state.get("messages", [])
    ]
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
        "auditor_feedback": state.get("auditor_feedback"),
        "is_approved": state.get("is_approved"),
        "revision_count": state.get("revision_count"),
        "final_status": state.get("final_status"),
        "messages": serializable_messages,
        "logs": list(state.get("logs", [])),
    }


def _ensure_required(value: Any, field_name: str) -> Any:
    if value is None or value == "":
        raise ValueError(f"Missing required field: {field_name}")
    return value


def _execute_action(cursor: Any, company_id: str, action: ProposedAction) -> str:
    payload = action.payload
    where = action.where

    if action.action_type == "insert_inventory":
        item_name = _ensure_required(payload.get("item_name"), "payload.item_name")
        stock_count = int(_ensure_required(payload.get("stock_count"), "payload.stock_count"))
        custom_attributes = payload.get("custom_attributes", {})
        cursor.execute(
            """
            INSERT INTO company_inventory (company_id, item_name, stock_count, custom_attributes)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (company_id, item_name)
            DO UPDATE SET
                stock_count = EXCLUDED.stock_count,
                custom_attributes = EXCLUDED.custom_attributes,
                updated_at = NOW()
            """,
            (company_id, item_name, stock_count, _jsonb(custom_attributes)),
        )
        return f"inventory upserted for {item_name}"

    if action.action_type == "update_inventory":
        item_name = _ensure_required(where.get("item_name") or payload.get("item_name"), "item_name")
        fields: list[str] = []
        params: list[Any] = []
        if "stock_count" in payload:
            fields.append("stock_count = %s")
            params.append(int(payload["stock_count"]))
        if "custom_attributes" in payload:
            fields.append("custom_attributes = %s")
            params.append(_jsonb(payload["custom_attributes"]))
        if not fields:
            raise ValueError("update_inventory requires at least one updatable field.")
        fields.append("updated_at = NOW()")
        params.extend([company_id, item_name])
        cursor.execute(
            f"""
            UPDATE company_inventory
            SET {", ".join(fields)}
            WHERE company_id = %s AND item_name = %s
            """,
            tuple(params),
        )
        return f"inventory updated for {item_name}"

    if action.action_type == "insert_department_budget":
        department_name = _ensure_required(payload.get("department_name"), "payload.department_name")
        allocated_amount = payload.get("allocated_amount", 0)
        spent_amount = payload.get("spent_amount", 0)
        currency = payload.get("currency", "USD")
        notes = payload.get("notes")
        cursor.execute(
            """
            INSERT INTO department_budgets (company_id, department_name, allocated_amount, spent_amount, currency, notes)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (company_id, department_name)
            DO UPDATE SET
                allocated_amount = EXCLUDED.allocated_amount,
                spent_amount = EXCLUDED.spent_amount,
                currency = EXCLUDED.currency,
                notes = EXCLUDED.notes,
                updated_at = NOW()
            """,
            (company_id, department_name, allocated_amount, spent_amount, currency, notes),
        )
        return f"department budget upserted for {department_name}"

    if action.action_type == "update_department_budget":
        department_name = _ensure_required(where.get("department_name") or payload.get("department_name"), "department_name")
        fields: list[str] = []
        params: list[Any] = []
        if "allocated_amount" in payload:
            fields.append("allocated_amount = %s")
            params.append(payload["allocated_amount"])
        if "spent_amount" in payload:
            fields.append("spent_amount = %s")
            params.append(payload["spent_amount"])
        if "currency" in payload:
            fields.append("currency = %s")
            params.append(payload["currency"])
        if "notes" in payload:
            fields.append("notes = %s")
            params.append(payload["notes"])
        if not fields:
            raise ValueError("update_department_budget requires at least one updatable field.")
        fields.append("updated_at = NOW()")
        params.extend([company_id, department_name])
        cursor.execute(
            f"""
            UPDATE department_budgets
            SET {", ".join(fields)}
            WHERE company_id = %s AND department_name = %s
            """,
            tuple(params),
        )
        return f"department budget updated for {department_name}"

    if action.action_type == "insert_employee":
        full_name = _ensure_required(payload.get("full_name"), "payload.full_name")
        email = _ensure_required(payload.get("email"), "payload.email")
        department_name = _ensure_required(payload.get("department_name"), "payload.department_name")
        job_title = _ensure_required(payload.get("job_title"), "payload.job_title")
        status = payload.get("status", "active")
        custom_attributes = payload.get("custom_attributes", {})
        cursor.execute(
            """
            INSERT INTO employees (company_id, full_name, email, department_name, job_title, status, custom_attributes)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (company_id, email)
            DO UPDATE SET
                full_name = EXCLUDED.full_name,
                department_name = EXCLUDED.department_name,
                job_title = EXCLUDED.job_title,
                status = EXCLUDED.status,
                custom_attributes = EXCLUDED.custom_attributes,
                updated_at = NOW()
            """,
            (company_id, full_name, email, department_name, job_title, status, _jsonb(custom_attributes)),
        )
        return f"employee upserted for {email}"

    if action.action_type == "update_employee":
        email = where.get("email") or payload.get("email")
        employee_id = where.get("id") or payload.get("id")
        fields: list[str] = []
        params: list[Any] = []
        for column in ("full_name", "department_name", "job_title", "status", "custom_attributes"):
            if column in payload:
                fields.append(f"{column} = %s")
                params.append(_jsonb(payload[column]) if column == "custom_attributes" else payload[column])
        if not fields:
            raise ValueError("update_employee requires at least one updatable field.")
        fields.append("updated_at = NOW()")
        if email:
            params.extend([company_id, email])
            predicate = "company_id = %s AND email = %s"
        elif employee_id:
            params.extend([company_id, employee_id])
            predicate = "company_id = %s AND id = %s"
        else:
            raise ValueError("update_employee requires id or email in where/payload.")
        cursor.execute(
            f"""
            UPDATE employees
            SET {", ".join(fields)}
            WHERE {predicate}
            """,
            tuple(params),
        )
        return "employee record updated"

    if action.action_type == "insert_customer":
        customer_name = _ensure_required(payload.get("customer_name"), "payload.customer_name")
        contact_email = payload.get("contact_email")
        status = payload.get("status", "active")
        custom_attributes = payload.get("custom_attributes", {})
        cursor.execute(
            """
            INSERT INTO customers (company_id, customer_name, contact_email, status, custom_attributes)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (company_id, customer_name)
            DO UPDATE SET
                contact_email = EXCLUDED.contact_email,
                status = EXCLUDED.status,
                custom_attributes = EXCLUDED.custom_attributes,
                updated_at = NOW()
            """,
            (company_id, customer_name, contact_email, status, _jsonb(custom_attributes)),
        )
        return f"customer upserted for {customer_name}"

    if action.action_type == "update_customer":
        customer_name = where.get("customer_name") or payload.get("customer_name")
        customer_id = where.get("id") or payload.get("id")
        fields: list[str] = []
        params: list[Any] = []
        for column in ("customer_name", "contact_email", "status", "custom_attributes"):
            if column in payload:
                fields.append(f"{column} = %s")
                params.append(_jsonb(payload[column]) if column == "custom_attributes" else payload[column])
        if not fields:
            raise ValueError("update_customer requires at least one updatable field.")
        fields.append("updated_at = NOW()")
        if customer_name:
            params.extend([company_id, customer_name])
            predicate = "company_id = %s AND customer_name = %s"
        elif customer_id:
            params.extend([company_id, customer_id])
            predicate = "company_id = %s AND id = %s"
        else:
            raise ValueError("update_customer requires id or customer_name in where/payload.")
        cursor.execute(
            f"""
            UPDATE customers
            SET {", ".join(fields)}
            WHERE {predicate}
            """,
            tuple(params),
        )
        return "customer record updated"

    if action.action_type == "append_audit_note":
        return str(payload.get("note", "audit note recorded"))

    raise ValueError(f"Unsupported action type: {action.action_type}")


def _summarize_execution(execution_results: list[dict[str, Any]]) -> list[str]:
    summaries: list[str] = []
    for result in execution_results:
        summaries.append(str(result.get("result", "")))
    return summaries


def execution_node(state: WorkflowState, config: Any) -> dict[str, Any]:
    if not state.get("is_approved"):
        return {
            "final_status": state.get("final_status", "Pending"),
        }

    company_id = str(config.get("configurable", {}).get("company_id", state.get("company_id", "")))
    request_id = str(config.get("configurable", {}).get("request_id", "request-unknown"))
    user_role = str(config.get("configurable", {}).get("user_role", state.get("user_role", "internal")))
    actor_type = str(config.get("configurable", {}).get("actor_type", state.get("actor_type", "")))
    actor_id = str(config.get("configurable", {}).get("actor_id", state.get("actor_id", "")))
    actor_name = str(config.get("configurable", {}).get("actor_name", state.get("actor_name", "")))
    actor_email = str(config.get("configurable", {}).get("actor_email", state.get("actor_email", "")))
    proposal = ActionProposal.model_validate(state.get("expert_proposal", {}))

    execution_results: list[dict[str, Any]] = []
    sanitized_state = _serialize_state(state)
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            for action in proposal.actions:
                result = _execute_action(cursor, company_id, action)
                execution_results.append({"action_type": action.action_type, "result": result})

            snapshot = {
                "state": sanitized_state,
                "proposal": proposal.model_dump(),
                "execution_results": execution_results,
                "executed_at": datetime.now(timezone.utc).isoformat(),
            }
            cursor.execute(
                """
                INSERT INTO audit_logs (
                    company_id,
                    request_id,
                    actor_type,
                    actor_id,
                    actor_name,
                    actor_email,
                    user_role,
                    department,
                    query,
                    status,
                    state_snapshot,
                    proposal_snapshot,
                    auditor_snapshot,
                    execution_snapshot
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    company_id,
                    request_id,
                    actor_type or None,
                    actor_id or None,
                    actor_name or None,
                    actor_email or None,
                    user_role,
                    str(state.get("department_routed", "Customer_Support")),
                    state["query"],
                    "Executed",
                    _jsonb(sanitized_state),
                    _jsonb(proposal.model_dump()),
                    _jsonb({"approved": True, "feedback": state.get("auditor_feedback", "")}),
                    _jsonb(snapshot),
                ),
            )

    return {
        "final_status": "Executed",
        "database_updates": _summarize_execution(execution_results),
        "logs": ["Execution completed and persisted to Neon Postgres."],
    }
