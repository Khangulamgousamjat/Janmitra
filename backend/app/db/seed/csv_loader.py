import csv
import hashlib
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any

from app.db.enums import PriorityLevel

REQUIRED_DEPT_COLUMNS = {
    "department_id",
    "department_name",
    "service_scope",
    "jurisdiction_type",
    "jurisdiction_mapping",
    "contact_email_demo",
    "contact_channel",
    "mock_webhook_id",
    "is_real_contact",
    "notes",
}

REQUIRED_CATEGORY_COLUMNS = {
    "category_id",
    "category",
    "subcategory",
    "responsible_department_id",
    "default_assignee",
    "sla_days",
    "sensitive",
    "identity_hiding",
    "default_priority",
    "auto_resolution_allowed",
    "policy_note",
}

REQUIRED_HISTORY_COLUMNS = {
    "grievance_id",
    "complaint_text",
    "category_id",
    "category",
    "subcategory",
    "department_id",
    "broad_location_taluka",
    "broad_location_locality",
    "submission_date",
    "resolution_date",
    "status",
    "resolution_text",
    "citizen_feedback",
    "priority",
    "sla_days",
    "sensitive",
    "identity_hiding",
    "resolution_actor",
    "ai_auto_closed",
    "data_origin",
}

NANDED_TALUKAS: tuple[str, ...] = (
    "Nanded",
    "Ardhapur",
    "Mudkhed",
    "Bhokar",
    "Biloli",
    "Degloor",
    "Kandhar",
    "Loha",
    "Naigaon",
    "Hadgaon",
    "Kinwat",
    "Mahur",
    "Dharmabad",
    "Umri",
    "Himayatnagar",
    "Mukhed",
)


def parse_bool(value: str) -> bool:
    normalized = value.strip().lower()
    if normalized in {"true", "1", "yes"}:
        return True
    if normalized in {"false", "0", "no"}:
        return False
    raise ValueError(f"Invalid boolean value: {value!r}")


def parse_priority(value: str) -> PriorityLevel:
    return PriorityLevel(value.strip().upper())


def parse_optional_date(value: str) -> date | None:
    cleaned = value.strip()
    return date.fromisoformat(cleaned) if cleaned else None


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


@dataclass
class ValidatedCsvResult:
    source_filename: str
    sha256_checksum: str
    rows_total: int = 0
    valid_rows: list[dict[str, Any]] = field(default_factory=list)
    quarantined_rows: list[dict[str, Any]] = field(default_factory=list)


def _read_and_validate_headers(
    path: Path, required_columns: set[str]
) -> tuple[str, list[dict[str, str]]]:
    checksum = file_sha256(path)
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames:
            raise ValueError(f"CSV file {path.name} has no header row.")
        missing = required_columns - set(reader.fieldnames)
        if missing:
            raise ValueError(f"CSV {path.name} missing required columns: {sorted(missing)}")
        rows = list(reader)
    return checksum, rows


def load_departments_csv(path: Path) -> ValidatedCsvResult:
    checksum, raw_rows = _read_and_validate_headers(path, REQUIRED_DEPT_COLUMNS)
    result = ValidatedCsvResult(
        source_filename=path.name,
        sha256_checksum=checksum,
        rows_total=len(raw_rows),
    )
    seen_ids: set[str] = set()
    for idx, row in enumerate(raw_rows, start=2):
        try:
            dept_id = row["department_id"].strip()
            if not dept_id or dept_id in seen_ids:
                raise ValueError(f"Missing or duplicate department_id: {dept_id!r}")
            is_real = parse_bool(row["is_real_contact"])
            email = row["contact_email_demo"].strip()
            # Safety invariant: synthetic .invalid demo contacts must NEVER be treated as real!
            if email.endswith(".invalid") and is_real:
                raise ValueError("Synthetic .invalid email cannot have is_real_contact=True")
            seen_ids.add(dept_id)
            result.valid_rows.append(
                {
                    "source_department_id": dept_id,
                    "name": row["department_name"].strip(),
                    "service_scope": row["service_scope"].strip(),
                    "jurisdiction_type": row["jurisdiction_type"].strip(),
                    "jurisdiction_mapping": row["jurisdiction_mapping"].strip(),
                    "contact_email_demo": email,
                    "contact_channel": row["contact_channel"].strip(),
                    "mock_webhook_id": row["mock_webhook_id"].strip(),
                    "is_real_contact": is_real,
                    "notes": row["notes"].strip(),
                }
            )
        except Exception as exc:
            result.quarantined_rows.append(
                {"line": idx, "reason": str(exc), "raw_id": row.get("department_id")}
            )
    return result


def load_categories_csv(path: Path, valid_department_ids: set[str]) -> ValidatedCsvResult:
    checksum, raw_rows = _read_and_validate_headers(path, REQUIRED_CATEGORY_COLUMNS)
    result = ValidatedCsvResult(
        source_filename=path.name,
        sha256_checksum=checksum,
        rows_total=len(raw_rows),
    )
    seen_ids: set[str] = set()
    for idx, row in enumerate(raw_rows, start=2):
        try:
            cat_id = row["category_id"].strip()
            dept_id = row["responsible_department_id"].strip()
            if not cat_id or cat_id in seen_ids:
                raise ValueError(f"Missing or duplicate category_id: {cat_id!r}")
            if dept_id not in valid_department_ids:
                raise ValueError(f"Unknown responsible_department_id: {dept_id!r}")
            sensitive = parse_bool(row["sensitive"])
            auto_res = parse_bool(row["auto_resolution_allowed"])
            # Policy invariant from HackFusion guide: sensitive cases NEVER allow auto-resolution!
            if sensitive and auto_res:
                raise ValueError(
                    f"Sensitive category {cat_id} cannot allow auto_resolution_allowed=True"
                )
            seen_ids.add(cat_id)
            result.valid_rows.append(
                {
                    "source_category_id": cat_id,
                    "category_name": row["category"].strip(),
                    "subcategory_name": row["subcategory"].strip() or None,
                    "responsible_source_department_id": dept_id,
                    "default_assignee_source": row["default_assignee"].strip() or None,
                    "sla_days": int(row["sla_days"].strip()),
                    "sensitive": sensitive,
                    "identity_hiding": parse_bool(row["identity_hiding"]),
                    "default_priority": parse_priority(row["default_priority"]),
                    "auto_resolution_allowed": auto_res,
                    "policy_note": row["policy_note"].strip() or None,
                }
            )
        except Exception as exc:
            result.quarantined_rows.append(
                {"line": idx, "reason": str(exc), "raw_id": row.get("category_id")}
            )
    return result


def load_history_csv(
    path: Path,
    valid_category_ids: set[str],
    valid_department_ids: set[str],
) -> ValidatedCsvResult:
    checksum, raw_rows = _read_and_validate_headers(path, REQUIRED_HISTORY_COLUMNS)
    result = ValidatedCsvResult(
        source_filename=path.name,
        sha256_checksum=checksum,
        rows_total=len(raw_rows),
    )
    seen_ids: set[str] = set()
    for idx, row in enumerate(raw_rows, start=2):
        try:
            gid = row["grievance_id"].strip()
            cat_id = row["category_id"].strip()
            dept_id = row["department_id"].strip()
            if not gid or gid in seen_ids:
                raise ValueError(f"Missing or duplicate grievance_id: {gid!r}")
            if cat_id not in valid_category_ids:
                raise ValueError(f"Unknown category_id: {cat_id!r}")
            if dept_id not in valid_department_ids:
                raise ValueError(f"Unknown department_id: {dept_id!r}")
            sensitive = parse_bool(row["sensitive"])
            ai_auto_closed = parse_bool(row["ai_auto_closed"])
            if sensitive and ai_auto_closed:
                raise ValueError(f"Sensitive history row {gid} cannot have ai_auto_closed=True")
            seen_ids.add(gid)
            result.valid_rows.append(
                {
                    "source_grievance_id": gid,
                    "complaint_text": row["complaint_text"].strip(),
                    "source_category_id": cat_id,
                    "source_department_id": dept_id,
                    "broad_location_taluka": row["broad_location_taluka"].strip(),
                    "broad_location_locality": row["broad_location_locality"].strip(),
                    "submission_date": date.fromisoformat(row["submission_date"].strip()),
                    "resolution_date": parse_optional_date(row["resolution_date"]),
                    "status": row["status"].strip(),
                    "resolution_text": row["resolution_text"].strip() or None,
                    "citizen_feedback": row["citizen_feedback"].strip() or None,
                    "priority": parse_priority(row["priority"]),
                    "sla_days": int(row["sla_days"].strip()),
                    "sensitive": sensitive,
                    "identity_hiding": parse_bool(row["identity_hiding"]),
                    "resolution_actor": row["resolution_actor"].strip(),
                    "ai_auto_closed": ai_auto_closed,
                    "data_origin": row["data_origin"].strip() or "SYNTHETIC_DEMO",
                }
            )
        except Exception as exc:
            result.quarantined_rows.append(
                {"line": idx, "reason": str(exc), "raw_id": row.get("grievance_id")}
            )
    return result
