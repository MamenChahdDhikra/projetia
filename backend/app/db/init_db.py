from __future__ import annotations

from app.core.config import get_settings
from app.db.enterprise import enterprise_connection


DDL_STATEMENTS = (
    """
    CREATE EXTENSION IF NOT EXISTS pgcrypto
    """,
    """
    CREATE TABLE IF NOT EXISTS companies (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_name TEXT NOT NULL,
        admin_email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        onboarding_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS workers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id TEXT NOT NULL,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        department_name TEXT NOT NULL,
        job_title TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'worker',
        status TEXT NOT NULL DEFAULT 'active',
        availability_status TEXT NOT NULL DEFAULT 'available',
        leave_until DATE,
        leave_reason TEXT,
        request_count INTEGER NOT NULL DEFAULT 0,
        last_request_at TIMESTAMPTZ,
        custom_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (company_id, email)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS external_users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'external',
        status TEXT NOT NULL DEFAULT 'active',
        custom_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS auth_sessions (
        id BIGSERIAL PRIMARY KEY,
        access_token TEXT NOT NULL UNIQUE,
        actor_type TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        company_id TEXT,
        email TEXT NOT NULL,
        user_role TEXT NOT NULL,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS employees (
        id BIGSERIAL PRIMARY KEY,
        company_id TEXT NOT NULL,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL,
        department_name TEXT NOT NULL,
        job_title TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        custom_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (company_id, email)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS customers (
        id BIGSERIAL PRIMARY KEY,
        company_id TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        contact_email TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        custom_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (company_id, customer_name)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS department_budgets (
        id BIGSERIAL PRIMARY KEY,
        company_id TEXT NOT NULL,
        department_name TEXT NOT NULL,
        allocated_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
        spent_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'USD',
        notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (company_id, department_name)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS company_inventory (
        id BIGSERIAL PRIMARY KEY,
        company_id TEXT NOT NULL,
        item_name TEXT NOT NULL,
        stock_count INTEGER NOT NULL DEFAULT 0,
        custom_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (company_id, item_name)
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS policy_documents (
        id BIGSERIAL PRIMARY KEY,
        company_id TEXT NOT NULL,
        department TEXT NOT NULL,
        source_name TEXT NOT NULL,
        filename TEXT NOT NULL,
        chunk_count INTEGER NOT NULL DEFAULT 0,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS policy_chunks (
        id BIGSERIAL PRIMARY KEY,
        company_id TEXT NOT NULL,
        department TEXT NOT NULL,
        source_name TEXT NOT NULL,
        filename TEXT NOT NULL,
        page_number INTEGER,
        chunk_index INTEGER NOT NULL,
        chunk_text TEXT NOT NULL,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGSERIAL PRIMARY KEY,
        company_id TEXT NOT NULL,
        request_id TEXT NOT NULL,
        actor_type TEXT,
        actor_id TEXT,
        actor_name TEXT,
        actor_email TEXT,
        user_role TEXT NOT NULL,
        department TEXT NOT NULL,
        query TEXT NOT NULL,
        status TEXT NOT NULL,
        state_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
        proposal_snapshot JSONB,
        auditor_snapshot JSONB,
        execution_snapshot JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS items (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS tickets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id TEXT,
        external_user_id TEXT,
        subject TEXT NOT NULL,
        description TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'pending',
        department TEXT,
        assigned_to TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_employees_company_department ON employees (company_id, department_name)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_customers_company_status ON customers (company_id, status)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_inventory_company_item ON company_inventory (company_id, item_name)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_budgets_company_department ON department_budgets (company_id, department_name)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_audit_logs_company_request ON audit_logs (company_id, request_id)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_workers_company_department ON workers (company_id, department_name)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_token ON auth_sessions (access_token)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_company_actor ON auth_sessions (company_id, actor_type)
    """,
    """
    ALTER TABLE workers ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'available'
    """,
    """
    ALTER TABLE workers ADD COLUMN IF NOT EXISTS leave_until DATE
    """,
    """
    ALTER TABLE workers ADD COLUMN IF NOT EXISTS leave_reason TEXT
    """,
    """
    ALTER TABLE workers ADD COLUMN IF NOT EXISTS request_count INTEGER NOT NULL DEFAULT 0
    """,
    """
    ALTER TABLE workers ADD COLUMN IF NOT EXISTS last_request_at TIMESTAMPTZ
    """,
    """
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_type TEXT
    """,
    """
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_id TEXT
    """,
    """
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_name TEXT
    """,
    """
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_email TEXT
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_workers_company_availability ON workers (company_id, availability_status)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_tickets_company_user ON tickets (company_id, external_user_id)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets (status)
    """,
)


def init_db() -> None:
    if not get_settings().database_url:
        return
    with enterprise_connection() as conn:
        with conn.cursor() as cursor:
            for statement in DDL_STATEMENTS:
                cursor.execute(statement)
