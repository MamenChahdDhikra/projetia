from __future__ import annotations

import csv
import io
from typing import Any

from app.core.security import hash_password
from app.db.repositories import (
    update_inventory_item,
    upsert_customer,
    upsert_department_budget,
    upsert_worker,
)


WORKER_REQUIRED_COLUMNS = {"full_name", "email", "password", "department_name", "job_title"}
WORKER_OPTIONAL_COLUMNS = {"role", "status", "availability_status", "leave_until", "leave_reason"}


def _read_csv_rows(csv_bytes: bytes) -> list[dict[str, str]]:
    text = csv_bytes.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise ValueError("CSV file is empty or missing a header row.")
    return [{key.strip(): (value or "").strip() for key, value in row.items() if key} for row in reader]


def import_workers_csv(company_id: str, csv_bytes: bytes) -> list[dict[str, Any]]:
    rows = _read_csv_rows(csv_bytes)
    if not rows:
        return []
    missing = WORKER_REQUIRED_COLUMNS - set(rows[0])
    if missing:
        raise ValueError(f"Workers CSV is missing required columns: {', '.join(sorted(missing))}")

    imported: list[dict[str, Any]] = []
    for row in rows:
        custom_attributes = {
            key: value
            for key, value in row.items()
            if key not in WORKER_REQUIRED_COLUMNS | {"role", "status"} and value
        }
        imported.append(
            upsert_worker(
                company_id=company_id,
                full_name=row["full_name"],
                email=row["email"],
                password_hash=hash_password(row["password"]),
                department_name=row["department_name"],
                job_title=row["job_title"],
                role=row.get("role") or "worker",
                status=row.get("status") or "active",
                availability_status=row.get("availability_status") or "available",
                leave_until=row.get("leave_until") or None,
                leave_reason=row.get("leave_reason") or None,
                custom_attributes=custom_attributes,
            )
        )
    return imported


def import_company_data_csv(company_id: str, csv_bytes: bytes) -> dict[str, int]:
    rows = _read_csv_rows(csv_bytes)
    counts = {"inventory": 0, "budgets": 0, "customers": 0, "skipped": 0}

    for row in rows:
        record_type = (row.get("record_type") or row.get("type") or "").lower()
        try:
            if record_type == "inventory":
                update_inventory_item(
                    company_id=company_id,
                    item_name=row["item_name"],
                    stock_count=int(row.get("stock_count") or 0),
                    custom_attributes={
                        key: value
                        for key, value in row.items()
                        if key not in {"record_type", "type", "item_name", "stock_count"} and value
                    },
                )
                counts["inventory"] += 1
            elif record_type == "budget":
                upsert_department_budget(
                    company_id=company_id,
                    department_name=row["department_name"],
                    allocated_amount=float(row.get("allocated_amount") or 0),
                    spent_amount=float(row.get("spent_amount") or 0),
                    currency=(row.get("currency") or "USD").upper(),
                    notes=row.get("notes") or None,
                )
                counts["budgets"] += 1
            elif record_type == "customer":
                upsert_customer(
                    company_id=company_id,
                    customer_name=row["customer_name"],
                    contact_email=row.get("contact_email") or None,
                    status=row.get("status") or "active",
                    custom_attributes={
                        key: value
                        for key, value in row.items()
                        if key not in {"record_type", "type", "customer_name", "contact_email", "status"} and value
                    },
                )
                counts["customers"] += 1
            else:
                counts["skipped"] += 1
        except (KeyError, ValueError):
            counts["skipped"] += 1

    return counts
