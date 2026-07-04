from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


DepartmentName = Literal[
    "Customer_Support",
    "Finance",
    "HR",
    "Operations",
    "IT",
    "Legal",
    "Sales",
]


class IntentVariables(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entities: dict[str, Any] = Field(default_factory=dict)
    constraints: list[str] = Field(default_factory=list)
    requested_action: str = ""
    priority: str = "normal"


class OrchestratorDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    department_routed: DepartmentName | str
    extracted_intent: IntentVariables
    reasoning: str
    is_external_customer: bool = False


class PolicyCitation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_id: str
    department: str
    page_number: int | None = None
    chunk_index: int
    score: float | None = None
    excerpt: str


class ProposedAction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action_type: Literal[
        "insert_employee",
        "update_employee",
        "update_worker",
        "request_leave",
        "insert_customer",
        "update_customer",
        "insert_department_budget",
        "update_department_budget",
        "insert_inventory",
        "update_inventory",
        "append_audit_note",
    ]
    table: Literal[
        "employees",
        "workers",
        "customers",
        "department_budgets",
        "company_inventory",
        "audit_logs",
    ]
    payload: dict[str, Any] = Field(default_factory=dict)
    where: dict[str, Any] = Field(default_factory=dict)
    rationale: str
    requires_human_approval: bool = False


class ActionProposal(BaseModel):
    model_config = ConfigDict(extra="forbid")

    department: DepartmentName | str
    summary: str
    policy_citations: list[PolicyCitation] = Field(default_factory=list)
    database_facts: list[dict[str, Any]] = Field(default_factory=list)
    actions: list[ProposedAction] = Field(default_factory=list)
    risk_flags: list[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)


class AuditReview(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approved: bool
    feedback: str
    status: Literal["Approved", "Rejected", "Requires Human Intervention"]
    risk_level: Literal["low", "medium", "high"] = "low"
