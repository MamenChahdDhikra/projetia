from __future__ import annotations

from typing import Any

from psycopg.errors import UniqueViolation
from psycopg.types.json import Jsonb

from app.db.enterprise import enterprise_connection
from app.core.security import issue_session_token


def _jsonb(value: dict[str, Any] | None) -> Jsonb:
    return Jsonb(value or {})


def fetch_company_inventory(company_id: str, item_name: str | None = None, limit: int = 50) -> list[dict[str, Any]]:
    query = """
        SELECT id, company_id, item_name, stock_count, custom_attributes, created_at, updated_at
        FROM company_inventory
        WHERE company_id = %s
    """
    params: list[Any] = [company_id]
    if item_name:
        query += " AND item_name ILIKE %s"
        params.append(f"%{item_name}%")
    query += " ORDER BY updated_at DESC, id DESC LIMIT %s"
    params.append(limit)

    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return list(cursor.fetchall())


def create_company(
    *,
    company_name: str,
    admin_email: str,
    password_hash: str,
    onboarding_metadata: dict[str, Any] | None = None,
) -> dict[str, Any]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            try:
                cursor.execute(
                    """
                    INSERT INTO companies (company_name, admin_email, password_hash, onboarding_metadata)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id::text AS id, company_name, admin_email, status, onboarding_metadata, created_at, updated_at
                    """,
                    (company_name, admin_email.lower(), password_hash, _jsonb(onboarding_metadata)),
                )
            except UniqueViolation as exc:
                raise ValueError("A company with this admin email already exists.") from exc
            return dict(cursor.fetchone())


def fetch_company_by_admin_email(admin_email: str) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_name, admin_email, password_hash, status, onboarding_metadata, created_at, updated_at
                FROM companies
                WHERE admin_email = %s
                """,
                (admin_email.lower(),),
            )
            row = cursor.fetchone()
            return dict(row) if row else None


def fetch_company(company_id: str) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_name, admin_email, status, onboarding_metadata, created_at, updated_at
                FROM companies
                WHERE id::text = %s
                """,
                (company_id,),
            )
            row = cursor.fetchone()
            return dict(row) if row else None


def update_company_onboarding_metadata(company_id: str, onboarding_metadata: dict[str, Any]) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE companies
                SET onboarding_metadata = onboarding_metadata || %s::jsonb,
                    updated_at = NOW()
                WHERE id::text = %s
                RETURNING id::text AS id, company_name, admin_email, status, onboarding_metadata, created_at, updated_at
                """,
                (_jsonb(onboarding_metadata), company_id),
            )
            row = cursor.fetchone()
            return dict(row) if row else None


def list_companies(limit: int = 50) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_name, admin_email, status, onboarding_metadata, created_at, updated_at
                FROM companies
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (limit,),
            )
            return list(cursor.fetchall())


def upsert_worker(
    *,
    company_id: str,
    full_name: str,
    email: str,
    password_hash: str,
    department_name: str,
    job_title: str,
    role: str = "worker",
    status: str = "active",
    availability_status: str = "available",
    leave_until: str | None = None,
    leave_reason: str | None = None,
    custom_attributes: dict[str, Any] | None = None,
) -> dict[str, Any]:
    attrs = custom_attributes or {}
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO workers (
                    company_id, full_name, email, password_hash, department_name, job_title, role, status, availability_status, leave_until, leave_reason, custom_attributes
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (company_id, email)
                DO UPDATE SET
                    full_name = EXCLUDED.full_name,
                    password_hash = EXCLUDED.password_hash,
                    department_name = EXCLUDED.department_name,
                    job_title = EXCLUDED.job_title,
                    role = EXCLUDED.role,
                    status = EXCLUDED.status,
                    availability_status = EXCLUDED.availability_status,
                    leave_until = EXCLUDED.leave_until,
                    leave_reason = EXCLUDED.leave_reason,
                    custom_attributes = EXCLUDED.custom_attributes,
                    updated_at = NOW()
                RETURNING id::text AS id, company_id, full_name, email, department_name, job_title, role, status, availability_status, leave_until, leave_reason, request_count, last_request_at, custom_attributes, created_at, updated_at
                """,
                (
                    company_id,
                    full_name,
                    email.lower(),
                    password_hash,
                    department_name,
                    job_title,
                    role,
                    status,
                    availability_status,
                    leave_until,
                    leave_reason,
                    _jsonb(attrs),
                ),
            )
            worker = dict(cursor.fetchone())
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
                (company_id, full_name, email.lower(), department_name, job_title, status, _jsonb(attrs)),
            )
            return worker


def fetch_worker_for_login(company_id: str, email: str) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_id, full_name, email, password_hash, department_name, job_title, role, status, availability_status, leave_until, leave_reason, request_count, last_request_at, custom_attributes
                FROM workers
                WHERE company_id = %s AND email = %s
                """,
                (company_id, email.lower()),
            )
            row = cursor.fetchone()
            return dict(row) if row else None


def fetch_worker_by_id(worker_id: str) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_id, full_name, email, department_name, job_title, role, status, availability_status, leave_until, leave_reason, request_count, last_request_at, custom_attributes
                FROM workers
                WHERE id::text = %s
                """,
                (worker_id,),
            )
            row = cursor.fetchone()
            return dict(row) if row else None


def fetch_workers(company_id: str, limit: int = 100) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_id, full_name, email, department_name, job_title, role, status, availability_status, leave_until, leave_reason, request_count, last_request_at, custom_attributes, created_at, updated_at
                FROM workers
                WHERE company_id = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (company_id, limit),
            )
            return list(cursor.fetchall())


def fetch_worker_availability_summary(company_id: str) -> dict[str, int]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    COUNT(*) FILTER (WHERE LOWER(COALESCE(availability_status, 'available')) IN ('available', 'active')) AS available,
                    COUNT(*) FILTER (WHERE LOWER(COALESCE(availability_status, 'available')) IN ('vacation', 'on_leave', 'leave')) AS on_leave,
                    COUNT(*) AS total
                FROM workers
                WHERE company_id = %s
                """,
                (company_id,),
            )
            row = cursor.fetchone() or {}
            return {
                "available": int(row.get("available", 0)),
                "on_leave": int(row.get("on_leave", 0)),
                "total": int(row.get("total", 0)),
            }


def touch_worker_request(worker_id: str) -> None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE workers
                SET request_count = request_count + 1,
                    last_request_at = NOW(),
                    updated_at = NOW()
                WHERE id::text = %s
                """,
                (worker_id,),
            )


def count_actor_requests(company_id: str, actor_id: str | None = None, actor_email: str | None = None) -> int:
    if not actor_id and not actor_email:
        return 0

    where_clause = "company_id = %s"
    params: list[Any] = [company_id]
    if actor_id:
        where_clause += " AND actor_id = %s"
        params.append(actor_id)
    elif actor_email:
        where_clause += " AND actor_email = %s"
        params.append(actor_email.lower())

    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(f"SELECT COUNT(*) AS count FROM audit_logs WHERE {where_clause}", params)
            row = cursor.fetchone()
            return int(row["count"]) if row else 0


def create_auth_session(
    *,
    actor_type: str,
    actor_id: str,
    email: str,
    user_role: str,
    company_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> dict[str, Any]:
    access_token = issue_session_token()
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO auth_sessions (
                    access_token,
                    actor_type,
                    actor_id,
                    company_id,
                    email,
                    user_role,
                    metadata
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id, access_token, actor_type, actor_id, company_id, email, user_role, metadata, created_at, last_seen_at
                """,
                (access_token, actor_type, actor_id, company_id, email.lower(), user_role, _jsonb(metadata)),
            )
            return dict(cursor.fetchone())


def fetch_auth_session(access_token: str) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, access_token, actor_type, actor_id, company_id, email, user_role, metadata, created_at, last_seen_at
                FROM auth_sessions
                WHERE access_token = %s
                """,
                (access_token,),
            )
            row = cursor.fetchone()
            return dict(row) if row else None


def create_external_user(
    *,
    full_name: str,
    email: str,
    password_hash: str,
    custom_attributes: dict[str, Any] | None = None,
) -> dict[str, Any]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            try:
                cursor.execute(
                    """
                    INSERT INTO external_users (full_name, email, password_hash, custom_attributes)
                    VALUES (%s, %s, %s, %s)
                    RETURNING id::text AS id, full_name, email, role, status, custom_attributes, created_at, updated_at
                    """,
                    (full_name, email.lower(), password_hash, _jsonb(custom_attributes)),
                )
            except UniqueViolation as exc:
                raise ValueError("An external user with this email already exists.") from exc
            return dict(cursor.fetchone())


def fetch_external_user_for_login(email: str) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, full_name, email, password_hash, role, status, custom_attributes
                FROM external_users
                WHERE email = %s
                """,
                (email.lower(),),
            )
            row = cursor.fetchone()
            return dict(row) if row else None


def fetch_department_budgets(company_id: str) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, company_id, department_name, allocated_amount, spent_amount, currency, notes, created_at, updated_at
                FROM department_budgets
                WHERE company_id = %s
                ORDER BY department_name ASC
                """,
                (company_id,),
            )
            return list(cursor.fetchall())


def upsert_department_budget(
    *,
    company_id: str,
    department_name: str,
    allocated_amount: float,
    spent_amount: float,
    currency: str,
    notes: str | None = None,
) -> dict[str, Any]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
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
                RETURNING id, company_id, department_name, allocated_amount, spent_amount, currency, notes, created_at, updated_at
                """,
                (company_id, department_name, allocated_amount, spent_amount, currency, notes),
            )
            return dict(cursor.fetchone())


def fetch_employee_snapshot(company_id: str, department: str | None = None, limit: int = 25) -> list[dict[str, Any]]:
    query = """
        SELECT id, company_id, full_name, email, department_name, job_title, status, custom_attributes, created_at, updated_at
        FROM employees
        WHERE company_id = %s
    """
    params: list[Any] = [company_id]
    if department:
        query += " AND department_name = %s"
        params.append(department)
    query += " ORDER BY updated_at DESC, id DESC LIMIT %s"
    params.append(limit)

    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return list(cursor.fetchall())


def upsert_employee(
    *,
    company_id: str,
    full_name: str,
    email: str,
    department_name: str,
    job_title: str,
    status: str,
    custom_attributes: dict[str, Any],
) -> dict[str, Any]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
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
                RETURNING id, company_id, full_name, email, department_name, job_title, status, custom_attributes, created_at, updated_at
                """,
                (company_id, full_name, email, department_name, job_title, status, _jsonb(custom_attributes)),
            )
            return dict(cursor.fetchone())


def fetch_customer_snapshot(company_id: str, limit: int = 25) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, company_id, customer_name, contact_email, status, custom_attributes, created_at, updated_at
                FROM customers
                WHERE company_id = %s
                ORDER BY updated_at DESC, id DESC
                LIMIT %s
                """,
                (company_id, limit),
            )
            return list(cursor.fetchall())


def upsert_customer(
    *,
    company_id: str,
    customer_name: str,
    contact_email: str | None,
    status: str,
    custom_attributes: dict[str, Any],
) -> dict[str, Any]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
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
                RETURNING id, company_id, customer_name, contact_email, status, custom_attributes, created_at, updated_at
                """,
                (company_id, customer_name, contact_email, status, _jsonb(custom_attributes)),
            )
            return dict(cursor.fetchone())


def fetch_policy_chunks(company_id: str, department: str, limit: int = 5) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, company_id, department, source_name, page_number, chunk_index, chunk_text, metadata, created_at
                FROM policy_chunks
                WHERE company_id = %s AND department = %s
                ORDER BY created_at DESC, chunk_index ASC
                LIMIT %s
                """,
                (company_id, department, limit),
            )
            return list(cursor.fetchall())


def fetch_policy_documents(company_id: str, department: str | None = None, limit: int = 50) -> list[dict[str, Any]]:
    query = """
        SELECT id, company_id, department, source_name, filename, chunk_count, metadata, created_at
        FROM policy_documents
        WHERE company_id = %s
    """
    params: list[Any] = [company_id]
    if department:
        query += " AND department = %s"
        params.append(department)
    query += " ORDER BY created_at DESC LIMIT %s"
    params.append(limit)

    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return list(cursor.fetchall())


def insert_policy_document(
    *,
    company_id: str,
    department: str,
    source_name: str,
    filename: str,
    chunk_count: int,
    metadata: dict[str, Any],
) -> None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO policy_documents (company_id, department, source_name, filename, chunk_count, metadata)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (company_id, department, source_name, filename, chunk_count, _jsonb(metadata)),
            )


def insert_policy_chunks(
    *,
    company_id: str,
    department: str,
    source_name: str,
    filename: str,
    chunks: list[dict[str, Any]],
) -> None:
    if not chunks:
        return

    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.executemany(
                """
                INSERT INTO policy_chunks (
                    company_id,
                    department,
                    source_name,
                    filename,
                    page_number,
                    chunk_index,
                    chunk_text,
                    metadata
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                [
                    (
                        company_id,
                        department,
                        source_name,
                        filename,
                        chunk.get("page_number"),
                        chunk.get("chunk_index"),
                        chunk.get("chunk_text"),
                        _jsonb(chunk.get("metadata", {})),
                    )
                    for chunk in chunks
                ],
            )


def insert_audit_log(
    *,
    company_id: str,
    request_id: str,
    actor_type: str | None = None,
    actor_id: str | None = None,
    actor_name: str | None = None,
    actor_email: str | None = None,
    user_role: str,
    department: str,
    query: str,
    status: str,
    state_snapshot: dict[str, Any],
    proposal_snapshot: dict[str, Any] | None = None,
    auditor_snapshot: dict[str, Any] | None = None,
    execution_snapshot: dict[str, Any] | None = None,
) -> int:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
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
                RETURNING id
                """,
                (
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
                    _jsonb(state_snapshot),
                    _jsonb(proposal_snapshot),
                    _jsonb(auditor_snapshot),
                    _jsonb(execution_snapshot),
                ),
            )
            row = cursor.fetchone()
            return int(row["id"])


def fetch_audit_logs(company_id: str, limit: int = 50) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, company_id, request_id, actor_type, actor_id, actor_name, actor_email, user_role, department, query, status, created_at
                FROM audit_logs
                WHERE company_id = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (company_id, limit),
            )
            return list(cursor.fetchall())


def update_inventory_item(
    *,
    company_id: str,
    item_name: str,
    stock_count: int,
    custom_attributes: dict[str, Any] | None = None,
) -> dict[str, Any]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO company_inventory (company_id, item_name, stock_count, custom_attributes)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (company_id, item_name)
                DO UPDATE SET
                    stock_count = EXCLUDED.stock_count,
                    custom_attributes = COALESCE(EXCLUDED.custom_attributes, company_inventory.custom_attributes),
                    updated_at = NOW()
                RETURNING id, company_id, item_name, stock_count, custom_attributes, created_at, updated_at
                """,
                (company_id, item_name, stock_count, _jsonb(custom_attributes)),
            )
            return dict(cursor.fetchone())


def update_department_budget(
    *,
    company_id: str,
    department_name: str,
    allocated_amount: float | None = None,
    spent_amount: float | None = None,
    currency: str | None = None,
    notes: str | None = None,
) -> None:
    columns: list[str] = []
    values: list[Any] = []
    if allocated_amount is not None:
        columns.append("allocated_amount = COALESCE(%s, allocated_amount)")
        values.append(allocated_amount)
    if spent_amount is not None:
        columns.append("spent_amount = COALESCE(%s, spent_amount)")
        values.append(spent_amount)
    if currency is not None:
        columns.append("currency = COALESCE(%s, currency)")
        values.append(currency)
    if notes is not None:
        columns.append("notes = COALESCE(%s, notes)")
        values.append(notes)

    if not columns:
        return

    set_clause = ", ".join(columns + ["updated_at = NOW()"])
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                f"""
                UPDATE department_budgets
                SET {set_clause}
                WHERE company_id = %s AND department_name = %s
                """,
                tuple(values + [company_id, department_name]),
            )


def create_ticket(
    *,
    company_id: str | None,
    external_user_id: str | None,
    subject: str,
    description: str,
    priority: str = "medium",
    department: str | None = None,
) -> dict[str, Any]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO tickets (company_id, external_user_id, subject, description, priority, status, department)
                VALUES (%s, %s, %s, %s, %s, 'pending', %s)
                RETURNING id::text AS id, company_id, external_user_id, subject, description, priority, status, department, assigned_to, created_at, updated_at
                """,
                (company_id, external_user_id, subject, description, priority, department),
            )
            return dict(cursor.fetchone())


def fetch_tickets_by_user(external_user_id: str, limit: int = 50) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_id, external_user_id, subject, description, priority, status, department, assigned_to, created_at, updated_at
                FROM tickets
                WHERE external_user_id = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (external_user_id, limit),
            )
            return list(cursor.fetchall())


def fetch_tickets_by_company(company_id: str, limit: int = 50) -> list[dict[str, Any]]:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_id, external_user_id, subject, description, priority, status, department, assigned_to, created_at, updated_at
                FROM tickets
                WHERE company_id = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (company_id, limit),
            )
            return list(cursor.fetchall())


def fetch_ticket_by_id(ticket_id: str) -> dict[str, Any] | None:
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id::text AS id, company_id, external_user_id, subject, description, priority, status, department, assigned_to, created_at, updated_at
                FROM tickets
                WHERE id::text = %s
                """,
                (ticket_id,),
            )
            row = cursor.fetchone()
            return dict(row) if row else None
