from __future__ import annotations

import asyncio
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.core.security import hash_password, verify_password
from app.db.repositories import (
    create_auth_session,
    create_company,
    create_external_user,
    fetch_company_by_admin_email,
    fetch_external_user_for_login,
    fetch_worker_for_login,
    update_company_onboarding_metadata,
)
from app.schemas.api import (
    AuthResponse,
    CompanyOnboardingResponse,
    ExternalUserSignupRequest,
    LoginRequest,
    WorkerLoginRequest,
)
from app.services.onboarding import import_company_data_csv, import_workers_csv
from app.tools.policy_rag import ingest_policy_pdf


router = APIRouter(tags=["auth"])


def _auth_response(
    *,
    session: dict[str, Any],
    user: dict[str, Any],
    company_id: str | None,
) -> AuthResponse:
    return AuthResponse(
        access_token=str(session["access_token"]),
        token_type="bearer",
        actor_type=str(session["actor_type"]),
        user_role=str(session["user_role"]),
        company_id=company_id,
        user=user,
    )


async def _read_upload_bytes(file: UploadFile) -> bytes:
    return await file.read()


@router.post("/auth/company/register", response_model=CompanyOnboardingResponse)
async def register_company(
    company_name: str = Form(...),
    admin_email: str = Form(...),
    password: str = Form(...),
    workers_file: UploadFile = File(...),
    company_data_file: UploadFile | None = File(default=None),
    policy_files: list[UploadFile] | None = File(default=None),
    policy_department: str = Form(default="General"),
    policy_source_name: str = Form(default="company-policy"),
) -> CompanyOnboardingResponse:
    if not workers_file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="workers_file must be a CSV file.")
    if company_data_file is not None and not company_data_file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="company_data_file must be a CSV file.")

    policy_files = policy_files or []
    if any(not policy_file.filename.lower().endswith(".pdf") for policy_file in policy_files):
        raise HTTPException(status_code=400, detail="policy_files must contain PDF files only.")

    try:
        company = await asyncio.to_thread(
            create_company,
            company_name=company_name,
            admin_email=admin_email,
            password_hash=hash_password(password),
            onboarding_metadata={
                "onboarding_flow": "company_register",
                "policy_department": policy_department,
                "policy_source_name": policy_source_name,
            },
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    import_errors: list[str] = []
    workers_imported = 0
    imported_records: dict[str, int] = {}
    ingested_policy_files = 0

    workers_bytes = await _read_upload_bytes(workers_file)
    try:
        workers = await asyncio.to_thread(import_workers_csv, company["id"], workers_bytes)
        workers_imported = len(workers)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Workers import failed: {exc}") from exc

    if company_data_file is not None:
        company_data_bytes = await _read_upload_bytes(company_data_file)
        try:
            imported_records = await asyncio.to_thread(import_company_data_csv, company["id"], company_data_bytes)
        except Exception as exc:
            import_errors.append(f"{company_data_file.filename}: {exc}")

    for policy_file in policy_files:
        try:
            pdf_bytes = await _read_upload_bytes(policy_file)
            await asyncio.to_thread(
                ingest_policy_pdf,
                pdf_bytes=pdf_bytes,
                filename=policy_file.filename,
                company_id=company["id"],
                department=policy_department,
                source_name=policy_source_name,
            )
            ingested_policy_files += 1
        except Exception as exc:
            import_errors.append(f"{policy_file.filename}: {exc}")

    session = await asyncio.to_thread(
        create_auth_session,
        actor_type="company_admin",
        actor_id=company["id"],
        email=admin_email,
        user_role="admin",
        company_id=company["id"],
        metadata={
            "company_name": company_name,
            "imported_workers": workers_imported,
            "imported_records": imported_records,
            "ingested_policy_files": ingested_policy_files,
            "policy_department": policy_department,
        },
    )

    await asyncio.to_thread(
        update_company_onboarding_metadata,
        company["id"],
        {
            "onboarding_status": "completed" if not import_errors else "completed_with_warnings",
            "imported_workers": workers_imported,
            "imported_records": imported_records,
            "ingested_policy_files": ingested_policy_files,
            "import_errors": import_errors,
        },
    )

    next_steps = [
        f"Use company_id={company['id']} for admin routes.",
        "Add budgets, inventory, and customers manually via /api/v1/admin/companies/{company_id} routes.",
        "Workers should log in with their company_id, email, and CSV-provided password.",
    ]

    return CompanyOnboardingResponse(
        company_id=str(company["id"]),
        company_name=str(company["company_name"]),
        admin_email=str(company["admin_email"]),
        imported_workers=workers_imported,
        imported_records=imported_records,
        ingested_policy_files=ingested_policy_files,
        next_steps=next_steps,
        access_token=str(session["access_token"]),
        import_errors=import_errors,
    )


@router.post("/auth/company/login", response_model=AuthResponse)
async def company_login(request: LoginRequest) -> AuthResponse:
    company = await asyncio.to_thread(fetch_company_by_admin_email, request.email)
    if company is None or not verify_password(request.password, str(company["password_hash"])):
        raise HTTPException(status_code=401, detail="Invalid company credentials.")

    session = await asyncio.to_thread(
        create_auth_session,
        actor_type="company_admin",
        actor_id=str(company["id"]),
        email=str(company["admin_email"]),
        user_role="admin",
        company_id=str(company["id"]),
        metadata={"company_name": company["company_name"]},
    )
    user = {
        "id": str(company["id"]),
        "company_name": company["company_name"],
        "admin_email": company["admin_email"],
        "status": company["status"],
        "onboarding_metadata": company.get("onboarding_metadata", {}),
    }
    return _auth_response(session=session, user=user, company_id=str(company["id"]))


@router.post("/auth/worker/login", response_model=AuthResponse)
async def worker_login(request: WorkerLoginRequest) -> AuthResponse:
    worker = await asyncio.to_thread(fetch_worker_for_login, request.company_id, request.email)
    if worker is None or not verify_password(request.password, str(worker["password_hash"])):
        raise HTTPException(status_code=401, detail="Invalid worker credentials.")

    session = await asyncio.to_thread(
        create_auth_session,
        actor_type="worker",
        actor_id=str(worker["id"]),
        email=str(worker["email"]),
        user_role=str(worker["role"]),
        company_id=str(worker["company_id"]),
        metadata={
            "full_name": worker["full_name"],
            "department_name": worker["department_name"],
            "job_title": worker["job_title"],
            "availability_status": worker.get("availability_status", "available"),
            "leave_until": str(worker["leave_until"]) if worker.get("leave_until") else "",
            "leave_reason": worker.get("leave_reason") or "",
            "request_count": int(worker.get("request_count", 0)),
        },
    )
    user = {
        "id": str(worker["id"]),
        "company_id": str(worker["company_id"]),
        "full_name": worker["full_name"],
        "email": worker["email"],
        "department_name": worker["department_name"],
        "job_title": worker["job_title"],
        "role": worker["role"],
        "status": worker["status"],
        "availability_status": worker.get("availability_status", "available"),
        "leave_until": str(worker["leave_until"]) if worker.get("leave_until") else None,
        "leave_reason": worker.get("leave_reason"),
        "request_count": int(worker.get("request_count", 0)),
        "custom_attributes": worker.get("custom_attributes", {}),
    }
    return _auth_response(session=session, user=user, company_id=str(worker["company_id"]))


@router.post("/auth/external/signup", response_model=AuthResponse)
async def external_signup(request: ExternalUserSignupRequest) -> AuthResponse:
    try:
        user = await asyncio.to_thread(
            create_external_user,
            full_name=request.full_name,
            email=request.email,
            password_hash=hash_password(request.password),
            custom_attributes=request.custom_attributes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    session = await asyncio.to_thread(
        create_auth_session,
        actor_type="external_user",
        actor_id=str(user["id"]),
        email=str(user["email"]),
        user_role=str(user["role"]),
        company_id=None,
        metadata={"full_name": user["full_name"]},
    )
    return _auth_response(
        session=session,
        user={
            "id": str(user["id"]),
            "full_name": user["full_name"],
            "email": user["email"],
            "role": user["role"],
            "status": user["status"],
            "custom_attributes": user.get("custom_attributes", {}),
        },
        company_id=None,
    )


@router.post("/auth/external/login", response_model=AuthResponse)
async def external_login(request: LoginRequest) -> AuthResponse:
    user = await asyncio.to_thread(fetch_external_user_for_login, request.email)
    if user is None or not verify_password(request.password, str(user["password_hash"])):
        raise HTTPException(status_code=401, detail="Invalid external user credentials.")

    session = await asyncio.to_thread(
        create_auth_session,
        actor_type="external_user",
        actor_id=str(user["id"]),
        email=str(user["email"]),
        user_role=str(user["role"]),
        company_id=None,
        metadata={"full_name": user["full_name"], "user_id": str(user["id"])},
    )
    return _auth_response(
        session=session,
        user={
            "id": str(user["id"]),
            "full_name": user["full_name"],
            "email": user["email"],
            "role": user["role"],
            "status": user["status"],
            "custom_attributes": user.get("custom_attributes", {}),
        },
        company_id=None,
    )
