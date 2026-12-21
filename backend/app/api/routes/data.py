from __future__ import annotations

import asyncio
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, Query

from app.api.deps import require_company_admin
from app.db.repositories import (
    fetch_audit_logs,
    fetch_company_inventory,
    fetch_company,
    fetch_customer_snapshot,
    fetch_department_budgets,
    fetch_employee_snapshot,
    fetch_policy_documents,
    fetch_worker_availability_summary,
    fetch_workers,
    upsert_customer,
    upsert_department_budget,
    upsert_employee,
    update_inventory_item,
)
from app.schemas.api import (
    ApiMessage,
    CustomerUpsertRequest,
    DepartmentBudgetUpsertRequest,
    EmployeeUpsertRequest,
    InventoryUpsertRequest,
    PolicySearchRequest,
)
from app.services.onboarding import import_company_data_csv, import_workers_csv
from app.tools.policy_rag import search_policy_context


router = APIRouter(
    prefix="/admin/companies/{company_id}",
    tags=["admin-data"],
    dependencies=[Depends(require_company_admin)],
)


@router.get("/details")
async def company_details(company_id: str) -> dict[str, Any]:
    company = await asyncio.to_thread(fetch_company, company_id)
    if company is None:
        raise HTTPException(status_code=404, detail="Company not found")
    return company


@router.get("/workers")
async def list_workers(
    company_id: str,
    limit: int = Query(default=100, ge=1, le=200),
) -> list[dict[str, Any]]:
    return await asyncio.to_thread(fetch_workers, company_id, limit)


@router.get("/workers/summary")
async def workers_summary(company_id: str) -> dict[str, int]:
    return await asyncio.to_thread(fetch_worker_availability_summary, company_id)


@router.get("/inventory")
async def list_inventory(
    company_id: str,
    item_name: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[dict[str, Any]]:
    return await asyncio.to_thread(fetch_company_inventory, company_id, item_name, limit)


@router.post("/inventory")
async def upsert_inventory(company_id: str, request: InventoryUpsertRequest) -> dict[str, Any]:
    return await asyncio.to_thread(
        update_inventory_item,
        company_id=company_id,
        item_name=request.item_name,
        stock_count=request.stock_count,
        custom_attributes=request.custom_attributes,
    )


@router.get("/budgets")
async def list_budgets(company_id: str) -> list[dict[str, Any]]:
    return await asyncio.to_thread(fetch_department_budgets, company_id)


@router.post("/budgets")
async def upsert_budget(company_id: str, request: DepartmentBudgetUpsertRequest) -> dict[str, Any]:
    return await asyncio.to_thread(
        upsert_department_budget,
        company_id=company_id,
        department_name=request.department_name,
        allocated_amount=request.allocated_amount,
        spent_amount=request.spent_amount,
        currency=request.currency.upper(),
        notes=request.notes,
    )


@router.get("/employees")
async def list_employees(
    company_id: str,
    department: str | None = Query(default=None),
    limit: int = Query(default=25, ge=1, le=200),
) -> list[dict[str, Any]]:
    return await asyncio.to_thread(fetch_employee_snapshot, company_id, department, limit)


@router.post("/employees")
async def upsert_employee_endpoint(company_id: str, request: EmployeeUpsertRequest) -> dict[str, Any]:
    return await asyncio.to_thread(
        upsert_employee,
        company_id=company_id,
        full_name=request.full_name,
        email=request.email,
        department_name=request.department_name,
        job_title=request.job_title,
        status=request.status,
        custom_attributes=request.custom_attributes,
    )


@router.get("/customers")
async def list_customers(
    company_id: str,
    limit: int = Query(default=25, ge=1, le=200),
) -> list[dict[str, Any]]:
    return await asyncio.to_thread(fetch_customer_snapshot, company_id, limit)


@router.post("/customers")
async def upsert_customer_endpoint(company_id: str, request: CustomerUpsertRequest) -> dict[str, Any]:
    return await asyncio.to_thread(
        upsert_customer,
        company_id=company_id,
        customer_name=request.customer_name,
        contact_email=request.contact_email,
        status=request.status,
        custom_attributes=request.custom_attributes,
    )


@router.get("/audit-logs")
async def list_audit_logs(
    company_id: str,
    limit: int = Query(default=50, ge=1, le=200),
) -> list[dict[str, Any]]:
    return await asyncio.to_thread(fetch_audit_logs, company_id, limit)


@router.get("/policies")
async def list_policy_documents(
    company_id: str,
    department: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    ) -> list[dict[str, Any]]:
    return await asyncio.to_thread(fetch_policy_documents, company_id, department, limit)


@router.post("/imports/workers")
async def import_workers_endpoint(company_id: str, file: UploadFile = File(...)) -> dict[str, Any]:
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")

    csv_bytes = await file.read()
    try:
        imported = await asyncio.to_thread(import_workers_csv, company_id, csv_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"company_id": company_id, "filename": file.filename, "imported_workers": len(imported)}


@router.post("/imports/company-data")
async def import_company_data_endpoint(company_id: str, file: UploadFile = File(...)) -> dict[str, Any]:
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")

    csv_bytes = await file.read()
    try:
        counts = await asyncio.to_thread(import_company_data_csv, company_id, csv_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"company_id": company_id, "filename": file.filename, "imported_records": counts}


@router.post("/policies/search")
async def search_policies(company_id: str, request: PolicySearchRequest) -> list[dict[str, Any]]:
    if request.company_id != company_id:
        raise HTTPException(status_code=400, detail="Path company_id and request company_id must match.")
    return await asyncio.to_thread(
        search_policy_context,
        company_id=request.company_id,
        department=request.department,
        query=request.query,
        top_k=request.top_k,
    )


@router.get("/ready", response_model=ApiMessage)
async def company_ready(company_id: str) -> ApiMessage:
    return ApiMessage(status="ok", message=f"Admin data routes are ready for company_id={company_id}.")
