from __future__ import annotations

import asyncio
import uuid

import json

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from app.agents.graph import get_workflow_graph, initial_workflow_state
from app.api.deps import get_auth_session, require_company_admin
from app.core.config import get_settings
from app.db.repositories import (
    count_actor_requests,
    create_ticket,
    fetch_audit_logs,
    fetch_auth_session,
    fetch_ticket_by_id,
    fetch_tickets_by_company,
    fetch_tickets_by_user,
    fetch_worker_by_id,
    list_companies,
    touch_worker_request,
)
from app.schemas.api import (
    ApiMessage,
    DashboardStatusResponse,
    PolicyIngestionResponse,
    TicketCreateRequest,
    TicketCreateResponse,
    WorkflowRequest,
    WorkflowResponse,
)
from app.tools.policy_rag import ingest_policy_pdf


router = APIRouter(tags=["enterprise"])


async def _resolve_actor_context(request: WorkflowRequest) -> tuple[str, str, dict[str, object]]:
    actor_context: dict[str, object] = {
        "access_token": request.access_token or "",
        "actor_type": "unknown",
        "actor_id": "",
        "actor_name": "Unknown",
        "actor_email": "",
        "request_count": 0,
        "is_on_leave": False,
        "leave_until": "",
        "leave_reason": "",
    }
    company_id = request.company_id
    user_role = request.user_role

    if request.access_token:
        session = await asyncio.to_thread(fetch_auth_session, request.access_token)
        if session is None:
            raise HTTPException(status_code=401, detail="Invalid or expired access token.")

        company_id = str(session.get("company_id") or company_id)
        user_role = str(session.get("user_role") or user_role)
        actor_context["access_token"] = request.access_token
        actor_context["actor_type"] = str(session.get("actor_type", "unknown"))
        actor_context["actor_id"] = str(session.get("actor_id", ""))
        actor_context["actor_email"] = str(session.get("email", ""))
        actor_context["actor_name"] = str(session.get("metadata", {}).get("full_name") or session.get("metadata", {}).get("company_name") or session.get("email", "Unknown"))

        if actor_context["actor_type"] == "worker" and actor_context["actor_id"]:
            worker = await asyncio.to_thread(fetch_worker_by_id, actor_context["actor_id"])
            if worker:
                actor_context["actor_name"] = str(worker.get("full_name", actor_context["actor_name"]))
                actor_context["actor_email"] = str(worker.get("email", actor_context["actor_email"]))
                actor_context["request_count"] = int(worker.get("request_count", 0)) + 1
                actor_context["is_on_leave"] = str(worker.get("availability_status", "available")).lower() in {"on_leave", "vacation", "leave"}
                actor_context["leave_until"] = str(worker.get("leave_until") or "")
                actor_context["leave_reason"] = str(worker.get("leave_reason") or "")
                await asyncio.to_thread(touch_worker_request, actor_context["actor_id"])
                actor_context["request_count"] = await asyncio.to_thread(count_actor_requests, company_id, actor_context["actor_id"], actor_context["actor_email"])
    else:
        actor_context["actor_type"] = "anonymous"
        actor_context["actor_name"] = "Anonymous requester"
        actor_context["request_count"] = await asyncio.to_thread(count_actor_requests, company_id, None, None)

    return company_id, user_role, actor_context


@router.get("/health")
async def health() -> dict[str, str]:
    settings = get_settings()
    return {
        "status": "ok",
        "app_name": settings.app_name,
        "api_version": settings.api_version,
    }


@router.get("/admin/companies")
async def browse_companies(limit: int = 50) -> list[dict[str, object]]:
    return await asyncio.to_thread(list_companies, limit)


@router.post("/workflow/execute", response_model=WorkflowResponse)
async def execute_workflow(request: WorkflowRequest) -> WorkflowResponse:
    request_id = str(uuid.uuid4())
    graph = get_workflow_graph()
    company_id, user_role, actor_context = await _resolve_actor_context(request)
    initial_state = initial_workflow_state(request.query, user_role, company_id)
    initial_state.update(actor_context)
    initial_state["logs"] = [
        f"Workflow started for company_id={company_id}, user_role={user_role}, actor_name={actor_context['actor_name']}, request_count={actor_context['request_count']}."
    ]

    try:
        result = await asyncio.to_thread(
            graph.invoke,
            initial_state,
            {
                "configurable": {
                    "company_id": company_id,
                    "user_role": user_role,
                    "request_id": request_id,
                    **actor_context,
                }
            },
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Workflow execution failed: {exc}") from exc

    logs = list(result.get("logs", []))
    final_status = str(result.get("final_status", "Pending"))
    database_updates = list(result.get("database_updates", []))

    return WorkflowResponse(
        trace_id=request_id,
        status=final_status,
        final_decision=final_status,
        department_routed=str(result.get("department_routed", "")),
        revision_count=int(result.get("revision_count", 0)),
        is_approved=bool(result.get("is_approved", False)),
        expert_proposal=result.get("expert_proposal"),
        auditor_feedback=result.get("auditor_feedback"),
        auditor_status=result.get("auditor_status"),
        auditor_risk_level=result.get("auditor_risk_level"),
        database_updates=database_updates,
        request_count=int(result.get("request_count", actor_context["request_count"]) or 0),
        actor_name=str(result.get("actor_name", actor_context["actor_name"])),
        actor_email=str(result.get("actor_email", actor_context["actor_email"])),
        actor_type=str(result.get("actor_type", actor_context["actor_type"])),
        actor_id=str(result.get("actor_id", actor_context["actor_id"])),
        is_on_leave=bool(result.get("is_on_leave", actor_context["is_on_leave"])),
        leave_until=str(result.get("leave_until", actor_context["leave_until"])) or None,
        leave_reason=str(result.get("leave_reason", actor_context["leave_reason"])) or None,
        logs=logs,
    )


@router.post("/workflow/stream")
async def stream_workflow(request: WorkflowRequest) -> StreamingResponse:
    request_id = str(uuid.uuid4())
    graph = get_workflow_graph()
    company_id, user_role, actor_context = await _resolve_actor_context(request)
    initial_state = initial_workflow_state(request.query, user_role, company_id)
    initial_state.update(actor_context)
    initial_state["logs"] = [
        f"Workflow started for company_id={company_id}, user_role={user_role}, actor_name={actor_context['actor_name']}, request_count={actor_context['request_count']}."
    ]

    async def event_stream():
        try:
            async for update in graph.astream(
                initial_state,
                {
                    "configurable": {
                        "company_id": company_id,
                        "user_role": user_role,
                        "request_id": request_id,
                        **actor_context,
                    }
                },
            ):
                yield f"event: update\ndata: {json.dumps(update, default=str)}\n\n"
            yield f"event: done\ndata: {json.dumps({'trace_id': request_id}, default=str)}\n\n"
        except Exception as exc:
            yield f"event: error\ndata: {json.dumps({'trace_id': request_id, 'error': str(exc)}, default=str)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.post("/admin/policies/ingest", response_model=PolicyIngestionResponse)
async def ingest_policy_endpoint(
    company_id: str = Form(...),
    department: str = Form(...),
    source_name: str = Form(...),
    file: UploadFile = File(...),
    authorization: str | None = Header(default=None),
) -> PolicyIngestionResponse:
    session = await get_auth_session(authorization)
    if str(session.get("company_id") or "") != str(company_id):
        raise HTTPException(status_code=403, detail="Access token is not valid for this company.")
    if str(session.get("actor_type") or "") != "company_admin" and str(session.get("user_role") or "") not in {"admin", "company_admin"}:
        raise HTTPException(status_code=403, detail="Company admin access is required.")

    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    pdf_bytes = await file.read()
    try:
        result = await asyncio.to_thread(
            ingest_policy_pdf,
            pdf_bytes=pdf_bytes,
            filename=file.filename,
            company_id=company_id,
            department=department,
            source_name=source_name,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Policy ingestion failed: {exc}") from exc

    return PolicyIngestionResponse(
        company_id=company_id,
        department=department,
        filename=file.filename,
        chunks_upserted=int(result["chunks_upserted"]),
        status="Ingested",
        namespace=str(result["namespace"]),
    )


@router.get(
    "/admin/dashboard/status/{company_id}",
    response_model=DashboardStatusResponse,
    dependencies=[Depends(require_company_admin)],
)
async def dashboard_status(company_id: str) -> DashboardStatusResponse:
    logs = await asyncio.to_thread(fetch_audit_logs, company_id)
    latest = logs[0] if logs else {}
    return DashboardStatusResponse(
        company_id=company_id,
        latest_status=str(latest.get("status", "Unknown")),
        latest_request_id=latest.get("request_id"),
        latest_department=latest.get("department"),
        recent_audit_logs=logs,
    )


@router.post("/tickets/create", response_model=TicketCreateResponse)
async def create_ticket_endpoint(request: TicketCreateRequest) -> TicketCreateResponse:
    # Validate access token if provided
    session = None
    if request.access_token:
        session = await asyncio.to_thread(fetch_auth_session, request.access_token)
        if session is None:
            raise HTTPException(status_code=401, detail="Invalid or expired access token.")
        if str(session.get("actor_type") or "") == "external_user":
            request.external_user_id = str(session.get("actor_id") or "") or None
    
    # Create ticket in database
    external_user_id = request.external_user_id
    if session is not None and str(session.get("actor_type") or "") != "external_user":
        external_user_id = external_user_id or str(session.get("actor_id") or "") or None

    ticket = await asyncio.to_thread(
        create_ticket,
        company_id=request.company_id,
        external_user_id=external_user_id,
        subject=request.subject,
        description=request.description,
        priority=request.priority,
        department=request.department,
    )
    
    return TicketCreateResponse(
        ticket_id=ticket["id"],
        company_id=ticket["company_id"],
        subject=ticket["subject"],
        status=ticket["status"],
        priority=ticket["priority"],
        created_at=ticket["created_at"],
    )


@router.get("/tickets/user/{external_user_id}")
async def get_user_tickets(external_user_id: str, limit: int = 50, authorization: str | None = Header(default=None)):
    session = await get_auth_session(authorization)
    actor_type = str(session.get("actor_type") or "")
    actor_id = str(session.get("actor_id") or "")
    if actor_type != "external_user" or actor_id != str(external_user_id):
        raise HTTPException(status_code=403, detail="Access token is not valid for this user.")
    tickets = await asyncio.to_thread(fetch_tickets_by_user, external_user_id, limit)
    return {"tickets": tickets}


@router.get("/tickets/company/{company_id}", dependencies=[Depends(require_company_admin)])
async def get_company_tickets(company_id: str, limit: int = 50):
    tickets = await asyncio.to_thread(fetch_tickets_by_company, company_id, limit)
    return {"tickets": tickets}


@router.get("/tickets/{ticket_id}")
async def get_ticket(ticket_id: str):
    ticket = await asyncio.to_thread(fetch_ticket_by_id, ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ticket
