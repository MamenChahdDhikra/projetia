from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class WorkflowRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str = Field(min_length=1)
    user_role: str = Field(default="internal", min_length=1)
    company_id: str = Field(min_length=1)
    access_token: str | None = None


class WorkflowResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trace_id: str
    status: str
    final_decision: str
    department_routed: str
    revision_count: int
    is_approved: bool
    expert_proposal: dict[str, Any] | None = None
    auditor_feedback: str | None = None
    auditor_status: str | None = None
    auditor_risk_level: str | None = None
    database_updates: list[str] = Field(default_factory=list)
    request_count: int | None = None
    actor_name: str | None = None
    actor_email: str | None = None
    actor_type: str | None = None
    actor_id: str | None = None
    is_on_leave: bool | None = None
    leave_until: str | None = None
    leave_reason: str | None = None
    logs: list[str] = Field(default_factory=list)


class PolicyIngestionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company_id: str
    department: str
    filename: str
    chunks_upserted: int
    status: str
    namespace: str


class DashboardStatusResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company_id: str
    latest_status: str
    latest_request_id: str | None = None
    latest_department: str | None = None
    recent_audit_logs: list[dict[str, Any]] = Field(default_factory=list)


class InventoryUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_name: str = Field(min_length=1)
    stock_count: int = Field(ge=0)
    custom_attributes: dict[str, Any] = Field(default_factory=dict)


class EmployeeUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1)
    email: str = Field(min_length=3)
    department_name: str = Field(min_length=1)
    job_title: str = Field(min_length=1)
    status: str = "active"
    custom_attributes: dict[str, Any] = Field(default_factory=dict)


class CustomerUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer_name: str = Field(min_length=1)
    contact_email: str | None = None
    status: str = "active"
    custom_attributes: dict[str, Any] = Field(default_factory=dict)


class DepartmentBudgetUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    department_name: str = Field(min_length=1)
    allocated_amount: float = Field(default=0, ge=0)
    spent_amount: float = Field(default=0, ge=0)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    notes: str | None = None


class PolicySearchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company_id: str = Field(min_length=1)
    department: str = Field(min_length=1)
    query: str = Field(min_length=1)
    top_k: int = Field(default=5, ge=1, le=20)


class ApiMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: str
    message: str


class CompanyRegisterResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company_id: str
    company_name: str
    admin_email: str
    imported_workers: int = 0
    imported_records: dict[str, int] = Field(default_factory=dict)
    ingested_policy_files: int = 0
    next_steps: list[str] = Field(default_factory=list)


class CompanyOnboardingResponse(CompanyRegisterResponse):
    model_config = ConfigDict(extra="forbid")

    access_token: str
    token_type: str = "bearer"
    actor_type: str = "company_admin"
    user_role: str = "admin"
    import_errors: list[str] = Field(default_factory=list)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=3)
    password: str = Field(min_length=6)


class WorkerLoginRequest(LoginRequest):
    company_id: str = Field(min_length=1)


class ExternalUserSignupRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1)
    email: str = Field(min_length=3)
    password: str = Field(min_length=6)
    custom_attributes: dict[str, Any] = Field(default_factory=dict)


class AuthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    access_token: str
    token_type: str = "bearer"
    actor_type: str
    user_role: str
    company_id: str | None = None
    user: dict[str, Any]


class TicketCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company_id: str = Field(min_length=1)
    external_user_id: str | None = None
    subject: str = Field(min_length=1)
    description: str = Field(min_length=1)
    priority: str = Field(default="medium")
    department: str | None = None
    access_token: str | None = None


class TicketCreateResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ticket_id: str
    company_id: str
    subject: str
    status: str
    priority: str
    created_at: str
