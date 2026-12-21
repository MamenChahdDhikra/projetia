from __future__ import annotations

import asyncio
from typing import Any

from fastapi import Header, HTTPException

from app.db.repositories import fetch_auth_session


ADMIN_ACTOR_TYPES = {"company_admin"}
ADMIN_USER_ROLES = {"admin", "company_admin"}


def extract_bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header.")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Invalid Authorization header.")
    return token.strip()


async def get_auth_session(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    token = extract_bearer_token(authorization)
    session = await asyncio.to_thread(fetch_auth_session, token)
    if session is None:
        raise HTTPException(status_code=401, detail="Invalid or expired access token.")
    return session


async def require_company_admin(
    company_id: str,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    session = await get_auth_session(authorization)
    session_company_id = str(session.get("company_id") or "")
    if session_company_id != str(company_id):
        raise HTTPException(status_code=403, detail="Access token is not valid for this company.")

    actor_type = str(session.get("actor_type") or "")
    user_role = str(session.get("user_role") or "")
    if actor_type not in ADMIN_ACTOR_TYPES and user_role not in ADMIN_USER_ROLES:
        raise HTTPException(status_code=403, detail="Company admin access is required.")
    return session
