"""Extension 01 (HackFusion 4.0): Live Policy & Schema Versioning Engine.

Handles:
1. Loading & SHA-256 checksumming of versioned CSV packs (V2, V3, V4, invalid_V3, or uploads)
2. Fail-closed validation BEFORE any live mutation (catches duplicates, unknown depts,
   unknown fields, unsafe closure on sensitive categories, non-downgrade, invalid constraints,
   and invalid evidence_mode / escalation_hours)
3. Ordered atomic live activation (V1 -> V2 -> V3 -> V4) without server restart or code change
4. Idempotent re-apply: applying the same update twice returns ALREADY_APPLIED_NO_OP and NEVER
   creates a second WorkOrder
5. Live open-case re-evaluation preserving public_reference & full history, recalculating SLA
   deadline from ORIGINAL submitted_at, and asking ONLY for missing/newly-invalid fields
6. Dynamic field schema resolution & answer validation (text, integer range, boolean, enum)
7. Taluka-level local_rules overrides (department_id, sla_days, require_review)
8. Read-only batch verification of all 8,000 policy_cases.csv rows per version
"""

from __future__ import annotations

import base64
import csv
import hashlib
import io
import json
import re
import uuid
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import (
    ActorType,
    GrievanceStatus,
    NotificationChannel,
    PriorityLevel,
    SlaState,
)
from app.db.seed.csv_loader import parse_bool, parse_priority
from app.models.governance import AuditEvent
from app.models.grievance import (
    Grievance,
    GrievanceLocation,
    GrievanceStatusHistory,
    SlaInstance,
)
from app.models.identity import Department, DepartmentChannel, Jurisdiction, User
from app.models.policy_live import (
    GrievanceDynamicAnswer,
    GrievancePolicyMigration,
    PolicyBundle,
    PolicyBundleRejection,
    PolicyCategorySnapshot,
    PolicyFieldDefinition,
    PolicyLocalRule,
)
from app.models.reference import Category, CategoryPolicyVersion, SlaPolicy
from app.models.workflow import WorkOrder

VERSION_ORDER_MAP: dict[str, int] = {"V1": 1, "V2": 2, "V3": 3, "V4": 4}
AVAILABLE_MOCK_VERSIONS: tuple[str, ...] = ("V2", "V3", "V4")
ALLOWED_FIELD_TYPES: frozenset[str] = frozenset({"text", "integer", "boolean", "enum"})
ALLOWED_EVIDENCE_MODES: frozenset[str] = frozenset({"before_after", "officer_note"})
TERMINAL_STATUSES: frozenset[GrievanceStatus] = frozenset(
    {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED, GrievanceStatus.REJECTED}
)

REQUIRED_DEPT_COLS = {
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
REQUIRED_FIELD_COLS = {"field_id", "prompt", "type", "constraint"}
REQUIRED_CATEGORY_COLS = {
    "category_id",
    "category",
    "subcategory",
    "responsible_department_id",
    "responsible_department",
    "default_assignee",
    "sla_days",
    "sensitive",
    "identity_hiding",
    "default_priority",
    "auto_resolution_allowed",
    "policy_note",
    "required_fields",
}
REQUIRED_LOCAL_RULE_COLS = {
    "category_id",
    "taluka",
    "department_id",
    "sla_days",
    "require_review",
}

_INT_RANGE_RE = re.compile(r"^\s*(-?\d+)\s*\.\.\s*(-?\d+)\s*$")
_ESC_HOURS_RE = re.compile(r"^\s*(\d+)\s*\|\s*(\d+)\s*$")


def mock_data_root() -> Path:
    """Resolve `<repo>/Test Cases/Sample_Test_Data/extention 1 updated files` cleanly."""
    return Path(__file__).resolve().parents[3] / "Test Cases" / "Sample_Test_Data" / "extention 1 updated files"


def _sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _normalize_taluka(name: str | None) -> str:
    if not name:
        return ""
    return re.sub(r"\s+", " ", name.strip().lower())


def _decode_demo_sensitive(encoded: str | None) -> str | None:
    if not encoded:
        return None
    prefix = "demo_b64_v1:"
    if not encoded.startswith(prefix):
        return encoded.strip() or None
    try:
        raw = base64.urlsafe_b64decode(encoded[len(prefix) :].encode("ascii")).decode("utf-8")
        return raw.strip() or None
    except Exception:
        return None


def _parse_version_order(version_tag: str) -> int:
    tag = version_tag.strip().upper()
    if tag in VERSION_ORDER_MAP:
        return VERSION_ORDER_MAP[tag]
    m = re.match(r"^V(\d+)$", tag)
    if m:
        return int(m.group(1))
    return 999


def list_available_mock_packs() -> dict[str, Any]:
    root = mock_data_root()
    versions: list[dict[str, Any]] = []
    for ver in AVAILABLE_MOCK_VERSIONS:
        vp = root / ver
        versions.append(
            {
                "version_tag": ver,
                "exists": vp.is_dir(),
                "has_policy_cases": (vp / "policy_cases.csv").is_file(),
                "files": sorted(f.name for f in vp.iterdir() if f.is_file()) if vp.is_dir() else [],
            }
        )
    invalid_dir = root / "invalid_V3"
    invalid_files: list[str] = []
    if invalid_dir.is_dir():
        invalid_files = sorted(f.name for f in invalid_dir.iterdir() if f.suffix.lower() == ".csv")
    return {"root_exists": root.is_dir(), "versions": versions, "invalid_v3_files": invalid_files}


def _read_csv_string(text: str, filename: str) -> tuple[list[str], list[dict[str, str]]]:
    cleaned = text.lstrip("\ufeff")
    reader = csv.DictReader(io.StringIO(cleaned))
    if not reader.fieldnames:
        raise ValueError(f"{filename} has no header row.")
    fieldnames = [h.strip() for h in reader.fieldnames if h is not None]
    rows: list[dict[str, str]] = []
    for raw in reader:
        rows.append({(k.strip() if k else ""): (v.strip() if isinstance(v, str) else "") for k, v in raw.items()})
    return fieldnames, rows


@dataclass
class BundleSourceData:
    version_tag: str
    version_order: int
    source_kind: str
    source_path: str | None
    dept_csv: str
    fields_csv: str
    categories_csv: str
    local_rules_csv: str
    override_label: str | None = None
    file_checksums: dict[str, str] = field(default_factory=dict)
    bundle_checksum: str = ""


def load_bundle_source(
    *,
    version_tag: str,
    invalid_override_file: str | None = None,
    custom_csvs: dict[str, str | None] | None = None,
) -> BundleSourceData:
    tag = version_tag.strip().upper()
    root = mock_data_root()
    ver_dir = root / tag
    custom = custom_csvs or {}

    def _read_file_or_override(key: str, filename: str, fallback_dir: Path | None) -> str:
        provided = custom.get(key)
        if provided is not None:
            return provided
        if fallback_dir is not None:
            fp = fallback_dir / filename
            if fp.is_file():
                return fp.read_text(encoding="utf-8-sig")
        raise AppError(
            message=f"Missing required CSV file '{filename}' for policy bundle {tag}.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )

    fallback_dir = ver_dir if ver_dir.is_dir() else None
    source_kind = "UPLOAD" if any(v is not None for v in custom.values()) else "MOCK_PACK"
    override_label: str | None = None
    source_path = str(ver_dir) if fallback_dir else None

    if invalid_override_file:
        safe_name = Path(invalid_override_file).name
        if not safe_name.endswith(".csv"):
            raise AppError(
                message="Invalid override filename must be a .csv file.",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        inv_path = root / "invalid_V3" / safe_name
        if not inv_path.is_file():
            raise AppError(
                message=f"Invalid test pack file not found: {safe_name}",
                error_code=ErrorCode.NOT_FOUND,
                status_code=404,
            )
        # Base pack for invalid_V3 files is always V3 (unless custom CSVs passed)
        if fallback_dir is None or tag == "V3":
            fallback_dir = root / "V3"
            tag = "V3"
        dept_csv = _read_file_or_override("department_directory_csv", "department_directory.csv", fallback_dir)
        fields_csv = _read_file_or_override("fields_csv", "fields.csv", fallback_dir)
        local_rules_csv = _read_file_or_override("local_rules_csv", "local_rules.csv", fallback_dir)
        categories_csv = inv_path.read_text(encoding="utf-8-sig")
        override_label = f"invalid_V3/{safe_name}"
        source_kind = "INVALID_TEST_PACK"
        source_path = str(inv_path)
    else:
        dept_csv = _read_file_or_override("department_directory_csv", "department_directory.csv", fallback_dir)
        fields_csv = _read_file_or_override("fields_csv", "fields.csv", fallback_dir)
        categories_csv = _read_file_or_override(
            "grievance_category_master_csv", "grievance_category_master.csv", fallback_dir
        )
        local_rules_csv = _read_file_or_override("local_rules_csv", "local_rules.csv", fallback_dir)

    file_checksums = {
        "department_directory.csv": _sha256_text(dept_csv),
        "fields.csv": _sha256_text(fields_csv),
        "grievance_category_master.csv": _sha256_text(categories_csv),
        "local_rules.csv": _sha256_text(local_rules_csv),
    }
    combined = json.dumps(file_checksums, sort_keys=True)
    return BundleSourceData(
        version_tag=tag,
        version_order=_parse_version_order(tag),
        source_kind=source_kind,
        source_path=source_path,
        dept_csv=dept_csv,
        fields_csv=fields_csv,
        categories_csv=categories_csv,
        local_rules_csv=local_rules_csv,
        override_label=override_label,
        file_checksums=file_checksums,
        bundle_checksum=_sha256_text(combined),
    )


def validate_answer_value(
    field_def: dict[str, Any],
    value: Any,
) -> tuple[bool, str | None]:
    """Validate a single dynamic field answer against its live schema type & constraint."""
    ftype = str(field_def.get("field_type") or field_def.get("type") or "text").strip().lower()
    constraint = str(field_def.get("constraint_raw") or field_def.get("constraint") or "").strip()
    fid = str(field_def.get("field_id") or "field")

    if value is None or (isinstance(value, str) and not value.strip()):
        return False, f"'{fid}' is required."

    if ftype == "text":
        if not isinstance(value, str) or not value.strip():
            return False, f"'{fid}' must be non-empty text."
        return True, None

    if ftype == "boolean":
        if not isinstance(value, bool):
            return False, f"'{fid}' must be true or false (received {value!r})."
        return True, None

    if ftype == "integer":
        if isinstance(value, bool) or not isinstance(value, int):
            return False, f"'{fid}' must be a whole number (received {value!r})."
        if constraint:
            m = _INT_RANGE_RE.match(constraint)
            if m:
                lo, hi = int(m.group(1)), int(m.group(2))
                if not (lo <= value <= hi):
                    return False, f"'{fid}' must be between {lo} and {hi} (received {value})."
        return True, None

    if ftype == "enum":
        allowed = [opt.strip() for opt in constraint.split("|") if opt.strip()]
        if not isinstance(value, str) or value.strip() not in allowed:
            return False, f"'{fid}' must be one of [{', '.join(allowed)}] (received {value!r})."
        return True, None

    return False, f"Unsupported field type '{ftype}' for '{fid}'."


def get_active_bundle(db: Session) -> PolicyBundle | None:
    return db.scalar(
        select(PolicyBundle)
        .where(PolicyBundle.is_active.is_(True))
        .order_by(PolicyBundle.version_order.desc())
        .limit(1)
    )


def _get_current_safety_flags(db: Session) -> dict[str, dict[str, bool]]:
    """Map source_category_id -> currently active {sensitive, identity_hiding}."""
    rows = db.execute(
        select(Category.source_category_id, CategoryPolicyVersion.sensitive, CategoryPolicyVersion.identity_hiding)
        .join(CategoryPolicyVersion, CategoryPolicyVersion.category_id == Category.id)
        .where(CategoryPolicyVersion.effective_to.is_(None))
    ).all()
    return {
        cid: {"sensitive": bool(sens), "identity_hiding": bool(ih)}
        for cid, sens, ih in rows
    }


def _get_current_category_state(db: Session) -> dict[str, dict[str, Any]]:
    rows = db.execute(
        select(
            Category.source_category_id,
            Department.source_department_id,
            CategoryPolicyVersion.sla_days,
            CategoryPolicyVersion.sensitive,
            CategoryPolicyVersion.identity_hiding,
            CategoryPolicyVersion.auto_resolution_allowed,
        )
        .join(Department, Department.id == Category.responsible_department_id)
        .join(CategoryPolicyVersion, CategoryPolicyVersion.category_id == Category.id)
        .where(CategoryPolicyVersion.effective_to.is_(None))
    ).all()
    return {
        cid: {
            "department_id": dept_code,
            "sla_days": int(sla),
            "sensitive": bool(sens),
            "identity_hiding": bool(ih),
            "auto_resolution_allowed": bool(ar),
        }
        for cid, dept_code, sla, sens, ih, ar in rows
    }


@dataclass
class ParsedBundleResult:
    valid: bool
    errors: list[dict[str, Any]] = field(default_factory=list)
    departments: list[dict[str, Any]] = field(default_factory=list)
    fields: list[dict[str, Any]] = field(default_factory=list)
    categories: list[dict[str, Any]] = field(default_factory=list)
    local_rules: list[dict[str, Any]] = field(default_factory=list)
    diff_summary: dict[str, Any] = field(default_factory=dict)


def validate_bundle_source(
    db: Session,
    src: BundleSourceData,
    *,
    allow_out_of_order: bool = False,
) -> ParsedBundleResult:
    """Validate all 4 CSVs strictly before any mutation. Returns full structured report."""
    errors: list[dict[str, Any]] = []

    def _add_err(file: str, code: str, message: str, *, row: int | None = None, record_id: str | None = None, column: str | None = None) -> None:
        errors.append(
            {
                "file": file,
                "row": row,
                "record_id": record_id,
                "column": column,
                "error_code": code,
                "message": message,
            }
        )

    # 1. Check active version ordering (unless re-applying exact same checksum idempotently)
    active_bundle = get_active_bundle(db)
    existing_same_tag = db.scalar(
        select(PolicyBundle).where(PolicyBundle.version_tag == src.version_tag)
    )
    if (
        not src.override_label
        and existing_same_tag is not None
        and existing_same_tag.bundle_checksum == src.bundle_checksum
    ):
        # Idempotent re-apply check is allowed through validation
        pass
    elif not allow_out_of_order and not src.override_label:
        current_order = active_bundle.version_order if active_bundle else 1
        if src.version_order != current_order + 1:
            expected_tag = f"V{current_order + 1}"
            active_label = active_bundle.version_tag if active_bundle else "V1"
            _add_err(
                "bundle",
                "OUT_OF_ORDER_VERSION",
                f"Expected next version {expected_tag} after active {active_label}, "
                f"but received {src.version_tag}. Apply updates in order (V2 -> V3 -> V4).",
                record_id=src.version_tag,
            )

    # 2. Parse CSV headers & rows
    try:
        dept_cols, dept_rows = _read_csv_string(src.dept_csv, "department_directory.csv")
        missing = REQUIRED_DEPT_COLS - set(dept_cols)
        if missing:
            _add_err("department_directory.csv", "MISSING_COLUMNS", f"Missing columns: {sorted(missing)}")
    except Exception as exc:
        _add_err("department_directory.csv", "CSV_PARSE_ERROR", str(exc))
        dept_rows = []

    try:
        field_cols, field_rows = _read_csv_string(src.fields_csv, "fields.csv")
        missing = REQUIRED_FIELD_COLS - set(field_cols)
        if missing:
            _add_err("fields.csv", "MISSING_COLUMNS", f"Missing columns: {sorted(missing)}")
    except Exception as exc:
        _add_err("fields.csv", "CSV_PARSE_ERROR", str(exc))
        field_rows = []

    try:
        cat_cols, cat_rows = _read_csv_string(src.categories_csv, "grievance_category_master.csv")
        missing = REQUIRED_CATEGORY_COLS - set(cat_cols)
        if missing:
            _add_err("grievance_category_master.csv", "MISSING_COLUMNS", f"Missing columns: {sorted(missing)}")
    except Exception as exc:
        _add_err("grievance_category_master.csv", "CSV_PARSE_ERROR", str(exc))
        cat_cols, cat_rows = [], []

    try:
        lr_cols, lr_rows = _read_csv_string(src.local_rules_csv, "local_rules.csv")
        missing = REQUIRED_LOCAL_RULE_COLS - set(lr_cols)
        if missing:
            _add_err("local_rules.csv", "MISSING_COLUMNS", f"Missing columns: {sorted(missing)}")
    except Exception as exc:
        _add_err("local_rules.csv", "CSV_PARSE_ERROR", str(exc))
        lr_rows = []

    has_evidence_col = "evidence_mode" in cat_cols
    has_escalation_col = "escalation_hours" in cat_cols

    # 3. Validate departments
    departments: list[dict[str, Any]] = []
    dept_ids: set[str] = set()
    dept_name_map: dict[str, str] = {}
    for idx, row in enumerate(dept_rows, start=2):
        did = row.get("department_id", "")
        if not did:
            _add_err("department_directory.csv", "MISSING_ID", f"Row {idx} is missing department_id.", row=idx, column="department_id")
            continue
        if did in dept_ids:
            _add_err("department_directory.csv", "DUPLICATE_DEPARTMENT_ID", f"Duplicate department_id '{did}' on row {idx}.", row=idx, record_id=did, column="department_id")
            continue
        try:
            is_real = parse_bool(row.get("is_real_contact", "false"))
        except Exception:
            _add_err("department_directory.csv", "INVALID_BOOLEAN", f"Invalid is_real_contact value on row {idx}.", row=idx, record_id=did, column="is_real_contact")
            continue
        email = row.get("contact_email_demo", "")
        if email.endswith(".invalid") and is_real:
            _add_err("department_directory.csv", "UNSAFE_SYNTHETIC_CONTACT", f"Department {did} has synthetic .invalid email marked is_real_contact=True.", row=idx, record_id=did, column="is_real_contact")
            continue
        dept_ids.add(did)
        dept_name_map[did] = row.get("department_name", did)
        departments.append(
            {
                "department_id": did,
                "department_name": row.get("department_name", ""),
                "service_scope": row.get("service_scope", ""),
                "jurisdiction_type": row.get("jurisdiction_type", "District-wide"),
                "jurisdiction_mapping": row.get("jurisdiction_mapping", ""),
                "contact_email_demo": email,
                "contact_channel": row.get("contact_channel", "EMAIL"),
                "mock_webhook_id": row.get("mock_webhook_id", ""),
                "is_real_contact": is_real,
                "notes": row.get("notes", ""),
            }
        )

    # 4. Validate schema fields (fields.csv)
    fields: list[dict[str, Any]] = []
    field_ids: set[str] = set()
    for order_idx, row in enumerate(field_rows):
        row_num = order_idx + 2
        fid = row.get("field_id", "")
        prompt = row.get("prompt", "")
        ftype = row.get("type", "").lower()
        constraint = row.get("constraint", "")
        if not fid:
            _add_err("fields.csv", "MISSING_ID", f"Row {row_num} is missing field_id.", row=row_num, column="field_id")
            continue
        if fid in field_ids:
            _add_err("fields.csv", "DUPLICATE_FIELD_ID", f"Duplicate field_id '{fid}' on row {row_num}.", row=row_num, record_id=fid, column="field_id")
            continue
        if not prompt:
            _add_err("fields.csv", "MISSING_PROMPT", f"Field '{fid}' on row {row_num} is missing a prompt.", row=row_num, record_id=fid, column="prompt")
        if ftype not in ALLOWED_FIELD_TYPES:
            _add_err("fields.csv", "INVALID_FIELD_TYPE", f"Field '{fid}' has unsupported type '{ftype}'. Allowed: {sorted(ALLOWED_FIELD_TYPES)}.", row=row_num, record_id=fid, column="type")
            continue
        if ftype == "integer" and constraint:
            m = _INT_RANGE_RE.match(constraint)
            if not m or int(m.group(1)) > int(m.group(2)):
                _add_err("fields.csv", "INVALID_CONSTRAINT", f"Integer field '{fid}' has invalid range constraint '{constraint}'. Expected lo..hi.", row=row_num, record_id=fid, column="constraint")
                continue
        if ftype == "enum":
            opts = [o.strip() for o in constraint.split("|") if o.strip()]
            if not opts:
                _add_err("fields.csv", "INVALID_CONSTRAINT", f"Enum field '{fid}' must declare pipe-separated options in constraint.", row=row_num, record_id=fid, column="constraint")
                continue
        field_ids.add(fid)
        fields.append(
            {
                "field_id": fid,
                "prompt": prompt,
                "field_type": ftype,
                "constraint_raw": constraint or None,
                "display_order": order_idx,
            }
        )

    # 5. Validate categories (grievance_category_master.csv)
    current_safety = _get_current_safety_flags(db)
    categories: list[dict[str, Any]] = []
    cat_ids: set[str] = set()
    cat_file_label = src.override_label or "grievance_category_master.csv"

    for idx, row in enumerate(cat_rows, start=2):
        cid = row.get("category_id", "")
        if not cid:
            _add_err(cat_file_label, "MISSING_ID", f"Row {idx} is missing category_id.", row=idx, column="category_id")
            continue
        if cid in cat_ids:
            _add_err(
                cat_file_label,
                "DUPLICATE_CATEGORY_ID",
                f"Duplicate category_id '{cid}' found on row {idx}.",
                row=idx,
                record_id=cid,
                column="category_id",
            )
            continue

        dept_id = row.get("responsible_department_id", "")
        if dept_id not in dept_ids:
            _add_err(
                cat_file_label,
                "UNKNOWN_DEPARTMENT",
                f"Category '{cid}' references unknown department '{dept_id}' (not in department_directory.csv).",
                row=idx,
                record_id=cid,
                column="responsible_department_id",
            )

        try:
            sla_days = int(row.get("sla_days", ""))
            if sla_days < 1:
                raise ValueError("sla_days must be >= 1")
        except Exception:
            _add_err(
                cat_file_label,
                "INVALID_SLA_DAYS",
                f"Category '{cid}' has invalid sla_days '{row.get('sla_days')}'. Must be integer >= 1.",
                row=idx,
                record_id=cid,
                column="sla_days",
            )
            sla_days = 0

        try:
            sensitive = parse_bool(row.get("sensitive", "false"))
            identity_hiding = parse_bool(row.get("identity_hiding", "false"))
            auto_res = parse_bool(row.get("auto_resolution_allowed", "false"))
        except Exception as exc:
            _add_err(cat_file_label, "INVALID_BOOLEAN", f"Category '{cid}' has invalid boolean flag: {exc}", row=idx, record_id=cid)
            sensitive, identity_hiding, auto_res = False, False, False

        try:
            priority = parse_priority(row.get("default_priority", "MEDIUM")).value
        except Exception:
            _add_err(cat_file_label, "INVALID_PRIORITY", f"Category '{cid}' has invalid priority '{row.get('default_priority')}'.", row=idx, record_id=cid, column="default_priority")
            priority = "MEDIUM"

        # Hard safety rule: sensitive category can NEVER allow auto-resolution
        if sensitive and auto_res:
            _add_err(
                cat_file_label,
                "UNSAFE_AUTO_CLOSURE",
                f"Unsafe closure rule: sensitive category '{cid}' cannot set auto_resolution_allowed=True.",
                row=idx,
                record_id=cid,
                column="auto_resolution_allowed",
            )

        # Non-downgrade safeguard against currently active policy
        prev_safety = current_safety.get(cid)
        if prev_safety:
            if prev_safety["sensitive"] and not sensitive:
                _add_err(
                    cat_file_label,
                    "SAFETY_DOWNGRADE_BLOCKED",
                    f"Cannot downgrade sensitive=True to False for category '{cid}'.",
                    row=idx,
                    record_id=cid,
                    column="sensitive",
                )
            if prev_safety["identity_hiding"] and not identity_hiding:
                _add_err(
                    cat_file_label,
                    "SAFETY_DOWNGRADE_BLOCKED",
                    f"Cannot disable identity_hiding for category '{cid}'.",
                    row=idx,
                    record_id=cid,
                    column="identity_hiding",
                )

        # Required dynamic schema fields
        req_raw = row.get("required_fields", "")
        req_fields = [f.strip() for f in req_raw.split("|") if f.strip()]
        for rf in req_fields:
            if rf not in field_ids:
                _add_err(
                    cat_file_label,
                    "UNKNOWN_FIELD",
                    f"Category '{cid}' requires unknown field '{rf}' (not declared in fields.csv).",
                    row=idx,
                    record_id=cid,
                    column="required_fields",
                )

        # Optional V3+ column: evidence_mode
        evidence_mode: str | None = None
        if has_evidence_col:
            ev_raw = row.get("evidence_mode", "").strip().lower()
            if ev_raw not in ALLOWED_EVIDENCE_MODES:
                _add_err(
                    cat_file_label,
                    "INVALID_EVIDENCE_MODE",
                    f"Category '{cid}' has invalid evidence_mode '{ev_raw}'. Allowed: {sorted(ALLOWED_EVIDENCE_MODES)}.",
                    row=idx,
                    record_id=cid,
                    column="evidence_mode",
                )
            else:
                evidence_mode = ev_raw

        # Optional V4+ column: escalation_hours (e.g., 12|6 or 48|24)
        esc_h1: int | None = None
        esc_h2: int | None = None
        if has_escalation_col:
            esc_raw = row.get("escalation_hours", "").strip()
            m = _ESC_HOURS_RE.match(esc_raw)
            if not m:
                _add_err(
                    cat_file_label,
                    "INVALID_ESCALATION_HOURS",
                    f"Category '{cid}' has invalid escalation_hours '{esc_raw}'. Expected H1|H2 integers.",
                    row=idx,
                    record_id=cid,
                    column="escalation_hours",
                )
            else:
                esc_h1, esc_h2 = int(m.group(1)), int(m.group(2))
                if esc_h1 < 1 or esc_h2 < 1 or esc_h1 < esc_h2:
                    _add_err(
                        cat_file_label,
                        "INVALID_ESCALATION_HOURS",
                        f"Category '{cid}' escalation_hours '{esc_raw}' must be positive with first >= second.",
                        row=idx,
                        record_id=cid,
                        column="escalation_hours",
                    )

        cat_ids.add(cid)
        categories.append(
            {
                "source_category_id": cid,
                "category_name": row.get("category", ""),
                "subcategory_name": row.get("subcategory", "") or None,
                "responsible_department_id": dept_id,
                "responsible_department_name": row.get("responsible_department", "") or dept_name_map.get(dept_id, dept_id),
                "default_assignee": row.get("default_assignee", "") or None,
                "sla_days": sla_days,
                "sensitive": sensitive,
                "identity_hiding": identity_hiding,
                "default_priority": priority,
                "auto_resolution_allowed": auto_res,
                "policy_note": row.get("policy_note", "") or None,
                "required_fields": req_fields,
                "evidence_mode": evidence_mode,
                "escalation_first_hours": esc_h1,
                "escalation_second_hours": esc_h2,
            }
        )

    # 6. Validate local_rules.csv
    local_rules: list[dict[str, Any]] = []
    seen_local_keys: set[tuple[str, str]] = set()
    for idx, row in enumerate(lr_rows, start=2):
        cid = row.get("category_id", "")
        taluka = row.get("taluka", "")
        tkey = _normalize_taluka(taluka)
        did = row.get("department_id", "")
        if not cid or not tkey:
            _add_err("local_rules.csv", "MISSING_KEY", f"Row {idx} is missing category_id or taluka.", row=idx)
            continue
        if (cid, tkey) in seen_local_keys:
            _add_err("local_rules.csv", "DUPLICATE_LOCAL_RULE", f"Duplicate local rule ({cid}, {taluka}) on row {idx}.", row=idx, record_id=f"{cid}:{taluka}")
            continue
        if cid not in cat_ids:
            _add_err("local_rules.csv", "UNKNOWN_CATEGORY", f"Local rule on row {idx} references unknown category '{cid}'.", row=idx, record_id=cid, column="category_id")
        if did not in dept_ids:
            _add_err("local_rules.csv", "UNKNOWN_DEPARTMENT", f"Local rule ({cid}, {taluka}) references unknown department '{did}'.", row=idx, record_id=did, column="department_id")
        try:
            lr_sla = int(row.get("sla_days", ""))
            if lr_sla < 1:
                raise ValueError("sla_days must be >= 1")
        except Exception:
            _add_err("local_rules.csv", "INVALID_SLA_DAYS", f"Local rule ({cid}, {taluka}) has invalid sla_days '{row.get('sla_days')}'.", row=idx, column="sla_days")
            lr_sla = 1
        try:
            req_rev = parse_bool(row.get("require_review", "false"))
        except Exception:
            _add_err("local_rules.csv", "INVALID_BOOLEAN", f"Local rule ({cid}, {taluka}) has invalid require_review.", row=idx, column="require_review")
            req_rev = False

        seen_local_keys.add((cid, tkey))
        local_rules.append(
            {
                "source_category_id": cid,
                "taluka": taluka,
                "taluka_key": tkey,
                "department_id": did,
                "sla_days": lr_sla,
                "require_review": req_rev,
            }
        )

    # 7. Build human-readable diff preview against currently active DB state
    current_cats = _get_current_category_state(db)
    dept_changes: list[dict[str, Any]] = []
    sla_changes: list[dict[str, Any]] = []
    newly_sensitive: list[str] = []
    new_categories: list[str] = []

    for c in categories:
        cid = c["source_category_id"]
        prev = current_cats.get(cid)
        if prev is None:
            new_categories.append(cid)
            continue
        if prev["department_id"] != c["responsible_department_id"]:
            dept_changes.append(
                {
                    "category_id": cid,
                    "from_department": prev["department_id"],
                    "to_department": c["responsible_department_id"],
                    "to_department_name": c["responsible_department_name"],
                }
            )
        if prev["sla_days"] != c["sla_days"]:
            sla_changes.append(
                {
                    "category_id": cid,
                    "from_sla_days": prev["sla_days"],
                    "to_sla_days": c["sla_days"],
                }
            )
        if not prev["sensitive"] and c["sensitive"]:
            newly_sensitive.append(cid)

    open_cases_count = int(
        db.scalar(
            select(func.count(Grievance.id)).where(
                Grievance.status.not_in(TERMINAL_STATUSES),
                Grievance.withdrawn_at.is_(None),
            )
        )
        or 0
    )

    diff_summary = {
        "from_version": active_bundle.version_tag if active_bundle else "V1",
        "to_version": src.version_tag,
        "override_label": src.override_label,
        "departments_total": len(departments),
        "categories_total": len(categories),
        "new_categories_count": len(new_categories),
        "new_categories": new_categories,
        "fields_total": len(fields),
        "local_rules_total": len(local_rules),
        "department_changes_count": len(dept_changes),
        "department_changes": dept_changes,
        "sla_changes_count": len(sla_changes),
        "sla_changes": sla_changes[:25],
        "newly_sensitive_categories": newly_sensitive,
        "open_cases_to_reevaluate": open_cases_count,
        "has_evidence_mode": has_evidence_col,
        "has_escalation_hours": has_escalation_col,
    }

    return ParsedBundleResult(
        valid=len(errors) == 0,
        errors=errors,
        departments=departments,
        fields=fields,
        categories=categories,
        local_rules=local_rules,
        diff_summary=diff_summary,
    )


def record_bundle_rejection(
    db: Session,
    *,
    src: BundleSourceData,
    parsed: ParsedBundleResult,
    actor_user_id: uuid.UUID | None,
    correlation_id: str,
) -> PolicyBundleRejection:
    active = get_active_bundle(db)
    kept_ver = active.version_tag if active else "V1"
    rej = PolicyBundleRejection(
        attempt_tag=src.override_label or src.version_tag,
        source_filename=src.override_label or f"{src.version_tag}/bundle",
        file_checksum=src.bundle_checksum,
        kept_active_version=kept_ver,
        error_count=len(parsed.errors),
        errors_json=parsed.errors,
        attempted_by=actor_user_id,
    )
    db.add(rej)
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN if actor_user_id else ActorType.SYSTEM,
            actor_id=actor_user_id,
            action="POLICY_BUNDLE_REJECTED",
            entity_type="policy_bundle",
            entity_id=src.override_label or src.version_tag,
            after_json={
                "kept_active_version": kept_ver,
                "error_count": len(parsed.errors),
                "first_error": parsed.errors[0]["message"] if parsed.errors else None,
            },
            reason=f"Rejected invalid policy pack; kept {kept_ver} active.",
            correlation_id=correlation_id,
            outcome="REJECTED",
        )
    )
    db.commit()
    return rej


def _get_or_extract_existing_answers(
    db: Session,
    grv: Grievance,
) -> dict[str, Any]:
    """Load existing dynamic answers PLUS already-captured location landmark if present."""
    answers: dict[str, Any] = {}
    rows = db.scalars(
        select(GrievanceDynamicAnswer).where(GrievanceDynamicAnswer.grievance_id == grv.id)
    ).all()
    for r in rows:
        answers[r.field_id] = r.value_json

    if "landmark" not in answers or not answers["landmark"]:
        loc = db.scalar(select(GrievanceLocation).where(GrievanceLocation.grievance_id == grv.id))
        if loc and loc.landmark_encrypted:
            decoded = _decode_demo_sensitive(loc.landmark_encrypted)
            if decoded:
                answers["landmark"] = decoded
    return answers


def _get_grievance_taluka_name(db: Session, grv: Grievance) -> str | None:
    loc = db.scalar(select(GrievanceLocation).where(GrievanceLocation.grievance_id == grv.id))
    if loc and loc.taluka_id:
        j = db.get(Jurisdiction, loc.taluka_id)
        if j:
            return j.name
    if grv.jurisdiction_id:
        j = db.get(Jurisdiction, grv.jurisdiction_id)
        if j and j.type.value == "TALUKA":
            return j.name
    return None


def resolve_effective_rule(
    db: Session,
    *,
    bundle: PolicyBundle,
    source_category_id: str,
    taluka_name: str | None = None,
) -> dict[str, Any] | None:
    """Resolve effective department, SLA, review flag, fields, evidence & escalation hours."""
    cat_snap = db.scalar(
        select(PolicyCategorySnapshot).where(
            PolicyCategorySnapshot.bundle_id == bundle.id,
            PolicyCategorySnapshot.source_category_id == source_category_id,
        )
    )
    if cat_snap is None:
        return None

    local_rule: PolicyLocalRule | None = None
    tkey = _normalize_taluka(taluka_name)
    if tkey:
        local_rule = db.scalar(
            select(PolicyLocalRule).where(
                PolicyLocalRule.bundle_id == bundle.id,
                PolicyLocalRule.source_category_id == source_category_id,
                PolicyLocalRule.taluka_key == tkey,
            )
        )

    eff_dept_code = local_rule.department_id if local_rule else cat_snap.responsible_department_id
    eff_sla_days = local_rule.sla_days if local_rule else cat_snap.sla_days
    eff_require_review = bool(
        (local_rule.require_review if local_rule else False)
        or cat_snap.sensitive
        or cat_snap.identity_hiding
        or not cat_snap.auto_resolution_allowed
    )

    dept_obj = db.scalar(
        select(Department).where(Department.source_department_id == eff_dept_code)
    )
    eff_dept_name = dept_obj.name if dept_obj else cat_snap.responsible_department_name

    # Fetch field definitions required for this category
    req_field_ids = list(cat_snap.required_fields_json or [])
    field_defs_all = db.scalars(
        select(PolicyFieldDefinition)
        .where(PolicyFieldDefinition.bundle_id == bundle.id)
        .order_by(PolicyFieldDefinition.display_order.asc())
    ).all()
    field_map = {
        fd.field_id: {
            "field_id": fd.field_id,
            "prompt": fd.prompt,
            "type": fd.field_type,
            "constraint": fd.constraint_raw,
        }
        for fd in field_defs_all
    }
    required_field_specs = [field_map[fid] for fid in req_field_ids if fid in field_map]

    esc_hours = None
    if cat_snap.escalation_first_hours is not None and cat_snap.escalation_second_hours is not None:
        esc_hours = {
            "first_hours": cat_snap.escalation_first_hours,
            "second_hours": cat_snap.escalation_second_hours,
            "raw": f"{cat_snap.escalation_first_hours}|{cat_snap.escalation_second_hours}",
        }

    return {
        "bundle_version": bundle.version_tag,
        "category_id": source_category_id,
        "category_name": cat_snap.category_name,
        "subcategory_name": cat_snap.subcategory_name,
        "taluka": local_rule.taluka if local_rule else taluka_name,
        "rule_source": "LOCAL_RULE" if local_rule else "CATEGORY_DEFAULT",
        "department_id": eff_dept_code,
        "department_name": eff_dept_name,
        "sla_days": eff_sla_days,
        "require_review": eff_require_review,
        "sensitive": cat_snap.sensitive,
        "identity_hiding": cat_snap.identity_hiding,
        "default_priority": cat_snap.default_priority,
        "auto_resolution_allowed": cat_snap.auto_resolution_allowed,
        "required_fields": req_field_ids,
        "required_field_specs": required_field_specs,
        "evidence_mode": cat_snap.evidence_mode,
        "escalation_hours": esc_hours,
    }


def _evaluate_case_answers(
    required_field_specs: list[dict[str, Any]],
    existing_answers: dict[str, Any],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Return (missing_fields, invalid_fields) — ONLY what the citizen needs to supply/fix."""
    missing: list[dict[str, Any]] = []
    invalid: list[dict[str, Any]] = []
    for spec in required_field_specs:
        fid = spec["field_id"]
        if fid not in existing_answers or existing_answers[fid] is None or (
            isinstance(existing_answers[fid], str) and not existing_answers[fid].strip()
        ):
            missing.append(spec)
            continue
        ok, err = validate_answer_value(spec, existing_answers[fid])
        if not ok:
            invalid.append({**spec, "current_value": existing_answers[fid], "error": err})
    return missing, invalid


def _create_idempotent_policy_work_order(
    db: Session,
    *,
    grv: Grievance,
    dept: Department,
    version_tag: str,
    actor_user_id: uuid.UUID | None,
    correlation_id: str,
) -> WorkOrder:
    """Create at most ONE WorkOrder per (grievance, version_tag, department)."""
    det_ref = f"WO-POL-{version_tag}-{dept.source_department_id}-{grv.public_reference}"
    existing = db.scalar(
        select(WorkOrder).where(
            WorkOrder.grievance_id == grv.id,
            WorkOrder.external_reference == det_ref,
        )
    )
    if existing is not None:
        return existing

    now = datetime.now(UTC)
    payload = {
        "event": "janmitra.policy_reroute",
        "version_tag": version_tag,
        "public_reference": grv.public_reference,
        "department_id": dept.source_department_id,
        "department_name": dept.name,
        "status": grv.status.value,
        "sensitive": bool(grv.sensitive),
    }
    payload_hash = hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()
    wo = WorkOrder(
        grievance_id=grv.id,
        department_id=dept.id,
        created_by=actor_user_id,
        external_reference=det_ref,
        mock_mode=True,
        payload_hash=payload_hash,
        status="MOCK_DISPATCHED",
        created_at=now,
    )
    db.add(wo)
    db.flush()
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN if actor_user_id else ActorType.SYSTEM,
            actor_id=actor_user_id,
            action="POLICY_REROUTE_WORK_ORDER_CREATED",
            entity_type="work_order",
            entity_id=str(wo.id),
            after_json={
                "external_reference": det_ref,
                "grievance_ref": grv.public_reference,
                "department_id": dept.source_department_id,
                "version_tag": version_tag,
            },
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    return wo


def apply_policy_bundle_live(
    db: Session,
    *,
    src: BundleSourceData,
    actor_user_id: uuid.UUID | None,
    correlation_id: str,
    notes: str | None = None,
    allow_out_of_order: bool = False,
) -> dict[str, Any]:
    """Validate strictly, apply atomically, migrate open cases idempotently, zero restart."""
    # Idempotency check FIRST: exact same version + checksum already applied => NO-OP
    existing_bundle = db.scalar(
        select(PolicyBundle).where(PolicyBundle.version_tag == src.version_tag)
    )
    if (
        not src.override_label
        and existing_bundle is not None
        and existing_bundle.bundle_checksum == src.bundle_checksum
    ):
        existing_migs = int(
            db.scalar(
                select(func.count(GrievancePolicyMigration.id)).where(
                    GrievancePolicyMigration.bundle_id == existing_bundle.id
                )
            )
            or 0
        )
        return {
            "status": "ALREADY_APPLIED_NO_OP",
            "version_tag": existing_bundle.version_tag,
            "bundle_id": str(existing_bundle.id),
            "bundle_checksum": existing_bundle.bundle_checksum,
            "message": (
                f"Policy bundle {existing_bundle.version_tag} is already applied with matching "
                "checksum. No duplicate work orders or history entries were created."
            ),
            "open_cases_migrated": 0,
            "existing_migrations_count": existing_migs,
            "work_orders_created": 0,
            "department_changes_on_open_cases": 0,
            "cases_needing_follow_up": 0,
        }

    parsed = validate_bundle_source(db, src, allow_out_of_order=allow_out_of_order)
    if not parsed.valid:
        rej = record_bundle_rejection(
            db,
            src=src,
            parsed=parsed,
            actor_user_id=actor_user_id,
            correlation_id=correlation_id,
        )
        raise AppError(
            message=(
                f"Policy update rejected ({len(parsed.errors)} error(s)). "
                f"Previous rules ({rej.kept_active_version}) remain active."
            ),
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
            details={
                "rejection_id": str(rej.id),
                "kept_active_version": rej.kept_active_version,
                "errors": parsed.errors,
            },
        )

    now = datetime.now(UTC)

    # Mark previous active bundle(s) superseded
    prev_active = db.scalars(select(PolicyBundle).where(PolicyBundle.is_active.is_(True))).all()
    prev_version_tag = prev_active[0].version_tag if prev_active else "V1"
    for old_b in prev_active:
        old_b.is_active = False
        old_b.status = "SUPERSEDED"
        old_b.superseded_at = now

    bundle = PolicyBundle(
        version_tag=src.version_tag,
        version_order=src.version_order,
        status="ACTIVE",
        is_active=True,
        source_kind=src.source_kind,
        source_path=src.source_path,
        bundle_checksum=src.bundle_checksum,
        file_checksums_json=src.file_checksums,
        summary_json=parsed.diff_summary,
        validation_report_json={"valid": True, "errors": []},
        notes=notes,
        applied_by=actor_user_id,
        applied_at=now,
    )
    db.add(bundle)
    db.flush()

    # 1. Upsert departments (adds D021-D028 without disturbing existing UUIDs)
    dept_by_code: dict[str, Department] = {
        d.source_department_id: d for d in db.scalars(select(Department)).all()
    }
    for drow in parsed.departments:
        did = drow["department_id"]
        dept = dept_by_code.get(did)
        if dept is None:
            dept = Department(
                source_department_id=did,
                name=drow["department_name"],
                service_scope=drow["service_scope"],
                jurisdiction_type=drow["jurisdiction_type"],
                jurisdiction_mapping=drow["jurisdiction_mapping"],
                notes=drow["notes"] or None,
                active=True,
            )
            db.add(dept)
            db.flush()
            db.add(
                DepartmentChannel(
                    department_id=dept.id,
                    channel_type=NotificationChannel.EMAIL,
                    endpoint_ref=drow["mock_webhook_id"] or drow["contact_email_demo"] or f"MOCK-WEBHOOK-{did}",
                    is_real_contact=bool(drow["is_real_contact"]),
                    active=True,
                )
            )
            dept_by_code[did] = dept

    # 2. Persist dynamic field definitions
    for frow in parsed.fields:
        db.add(
            PolicyFieldDefinition(
                bundle_id=bundle.id,
                field_id=frow["field_id"],
                prompt=frow["prompt"],
                field_type=frow["field_type"],
                constraint_raw=frow["constraint_raw"],
                display_order=frow["display_order"],
            )
        )

    # 3. Persist category snapshots + update live Category / CategoryPolicyVersion / SlaPolicy
    cat_by_code: dict[str, Category] = {
        c.source_category_id: c for c in db.scalars(select(Category)).all()
    }
    active_sla_by_cat_code: dict[str, SlaPolicy] = {}

    for crow in parsed.categories:
        cid = crow["source_category_id"]
        dept = dept_by_code[crow["responsible_department_id"]]

        db.add(
            PolicyCategorySnapshot(
                bundle_id=bundle.id,
                source_category_id=cid,
                category_name=crow["category_name"],
                subcategory_name=crow["subcategory_name"],
                responsible_department_id=crow["responsible_department_id"],
                responsible_department_name=crow["responsible_department_name"],
                default_assignee=crow["default_assignee"],
                sla_days=crow["sla_days"],
                sensitive=crow["sensitive"],
                identity_hiding=crow["identity_hiding"],
                default_priority=crow["default_priority"],
                auto_resolution_allowed=crow["auto_resolution_allowed"],
                policy_note=crow["policy_note"],
                required_fields_json=crow["required_fields"],
                evidence_mode=crow["evidence_mode"],
                escalation_first_hours=crow["escalation_first_hours"],
                escalation_second_hours=crow["escalation_second_hours"],
            )
        )

        cat = cat_by_code.get(cid)
        if cat is None:
            cat = Category(
                source_category_id=cid,
                category_name=crow["category_name"],
                subcategory_name=crow["subcategory_name"],
                responsible_department_id=dept.id,
                default_assignee_source=crow["default_assignee"],
                active=True,
                source_dataset_version=src.version_tag,
            )
            db.add(cat)
            db.flush()
            cat_by_code[cid] = cat
        else:
            cat.category_name = crow["category_name"]
            cat.subcategory_name = crow["subcategory_name"]
            cat.responsible_department_id = dept.id
            cat.default_assignee_source = crow["default_assignee"]
            cat.source_dataset_version = src.version_tag

        # Close previous policy version & SLA policy cleanly (immutable history!)
        prev_pols = db.scalars(
            select(CategoryPolicyVersion).where(
                CategoryPolicyVersion.category_id == cat.id,
                CategoryPolicyVersion.effective_to.is_(None),
            )
        ).all()
        max_ver = max((p.policy_version for p in prev_pols), default=0)
        for p in prev_pols:
            p.effective_to = now
            prev_slas = db.scalars(
                select(SlaPolicy).where(
                    SlaPolicy.category_policy_version_id == p.id,
                    SlaPolicy.effective_to.is_(None),
                )
            ).all()
            for sp in prev_slas:
                sp.effective_to = now

        # Also query max historical version in case older closed rows exist
        db_max_ver = int(
            db.scalar(
                select(func.max(CategoryPolicyVersion.policy_version)).where(
                    CategoryPolicyVersion.category_id == cat.id
                )
            )
            or max_ver
        )

        new_pol = CategoryPolicyVersion(
            category_id=cat.id,
            policy_version=db_max_ver + 1,
            sla_days=crow["sla_days"],
            sensitive=crow["sensitive"],
            identity_hiding=crow["identity_hiding"],
            default_priority=PriorityLevel(crow["default_priority"]),
            auto_resolution_allowed=crow["auto_resolution_allowed"],
            policy_note=crow["policy_note"],
            effective_from=now,
        )
        db.add(new_pol)
        db.flush()

        new_sla_pol = SlaPolicy(
            category_policy_version_id=new_pol.id,
            priority=PriorityLevel(crow["default_priority"]),
            response_days=1,
            resolution_days=crow["sla_days"],
            calendar_type="DEMO_CALENDAR",
            effective_from=now,
        )
        db.add(new_sla_pol)
        db.flush()
        active_sla_by_cat_code[cid] = new_sla_pol

    # 4. Persist local rules
    for lr in parsed.local_rules:
        db.add(
            PolicyLocalRule(
                bundle_id=bundle.id,
                source_category_id=lr["source_category_id"],
                taluka=lr["taluka"],
                taluka_key=lr["taluka_key"],
                department_id=lr["department_id"],
                sla_days=lr["sla_days"],
                require_review=lr["require_review"],
            )
        )
    db.flush()

    # 5. Live non-destructive migration of all OPEN grievances
    open_grievances = db.scalars(
        select(Grievance).where(
            Grievance.status.not_in(TERMINAL_STATUSES),
            Grievance.withdrawn_at.is_(None),
        )
    ).all()

    migrated_count = 0
    dept_changed_count = 0
    work_orders_created = 0
    follow_up_needed_count = 0
    overdue_count = 0
    migration_samples: list[dict[str, Any]] = []

    for grv in open_grievances:
        if grv.category_id is None:
            continue
        cat_obj = db.get(Category, grv.category_id)
        if cat_obj is None:
            continue
        taluka_name = _get_grievance_taluka_name(db, grv)
        eff = resolve_effective_rule(
            db,
            bundle=bundle,
            source_category_id=cat_obj.source_category_id,
            taluka_name=taluka_name,
        )
        if eff is None:
            continue

        new_dept_code = eff["department_id"]
        idem_key = f"{grv.id}:{src.version_tag}:{new_dept_code}"
        already = db.scalar(
            select(GrievancePolicyMigration).where(
                GrievancePolicyMigration.idempotency_key == idem_key
            )
        )
        if already is not None:
            continue

        old_dept = db.get(Department, grv.department_id) if grv.department_id else None
        old_dept_code = old_dept.source_department_id if old_dept else None
        new_dept = dept_by_code.get(new_dept_code)
        dept_changed = bool(old_dept_code != new_dept_code)

        # Update department + active policy pointer + OR-merge safety flags (never downgrade!)
        new_pol_row = db.scalar(
            select(CategoryPolicyVersion).where(
                CategoryPolicyVersion.category_id == cat_obj.id,
                CategoryPolicyVersion.effective_to.is_(None),
            )
        )
        if new_dept is not None:
            grv.department_id = new_dept.id
        if new_pol_row is not None:
            grv.policy_version_id = new_pol_row.id
        grv.sensitive = bool(grv.sensitive or eff["sensitive"])
        grv.identity_hiding = bool(grv.identity_hiding or eff["identity_hiding"])
        grv.version += 1

        # Recalculate deadline strictly from ORIGINAL submitted_at (never reset clock!)
        active_sla = db.scalar(
            select(SlaInstance)
            .where(SlaInstance.grievance_id == grv.id)
            .order_by(SlaInstance.started_at.desc())
            .limit(1)
        )
        old_due_at = ensure_utc(active_sla.resolution_due_at) if active_sla else None
        old_sla_days: int | None = None
        if active_sla and active_sla.started_at and active_sla.resolution_due_at:
            delta_sec = (
                ensure_utc(active_sla.resolution_due_at) - ensure_utc(active_sla.started_at)  # type: ignore[operator]
            ).total_seconds()
            old_sla_days = max(1, round(delta_sec / 86400))

        origin_ts = ensure_utc(grv.submitted_at or grv.created_at or now)
        new_due_at = origin_ts + timedelta(days=int(eff["sla_days"]))  # type: ignore[operator]
        is_overdue = bool(new_due_at < now)
        if active_sla is not None:
            active_sla.resolution_due_at = new_due_at
            active_sla.calculated_at = now
            if cat_obj.source_category_id in active_sla_by_cat_code:
                active_sla.policy_id = active_sla_by_cat_code[cat_obj.source_category_id].id
            if is_overdue and active_sla.state == SlaState.ACTIVE:
                active_sla.state = SlaState.BREACHED
                active_sla.breached_at = active_sla.breached_at or now
            elif not is_overdue and active_sla.state == SlaState.BREACHED:
                active_sla.state = SlaState.ACTIVE
                active_sla.breached_at = None

        # Check existing answers & revalidate against NEW bundle constraints
        existing_answers = _get_or_extract_existing_answers(db, grv)
        missing_specs, invalid_specs = _evaluate_case_answers(
            eff["required_field_specs"], existing_answers
        )
        # Update validation state on any stored GrievanceDynamicAnswer rows
        stored_ans_rows = db.scalars(
            select(GrievanceDynamicAnswer).where(GrievanceDynamicAnswer.grievance_id == grv.id)
        ).all()
        all_field_map = {f["field_id"]: f for f in parsed.fields}
        for ar in stored_ans_rows:
            spec = all_field_map.get(ar.field_id)
            if spec:
                ok, err = validate_answer_value(spec, ar.value_json)
                ar.is_valid = ok
                ar.validation_error = err

        # Create AT MOST ONE WorkOrder if department changed (strictly idempotent)
        wo_id: uuid.UUID | None = None
        if dept_changed and new_dept is not None:
            wo_before = db.scalar(
                select(WorkOrder.id).where(
                    WorkOrder.grievance_id == grv.id,
                    WorkOrder.external_reference == f"WO-POL-{src.version_tag}-{new_dept.source_department_id}-{grv.public_reference}",
                )
            )
            wo = _create_idempotent_policy_work_order(
                db,
                grv=grv,
                dept=new_dept,
                version_tag=src.version_tag,
                actor_user_id=actor_user_id,
                correlation_id=correlation_id,
            )
            wo_id = wo.id
            if wo_before is None:
                work_orders_created += 1
            dept_changed_count += 1

        mig = GrievancePolicyMigration(
            grievance_id=grv.id,
            bundle_id=bundle.id,
            idempotency_key=idem_key,
            old_department_code=old_dept_code,
            new_department_code=new_dept_code,
            department_changed=dept_changed,
            old_sla_days=old_sla_days,
            new_sla_days=int(eff["sla_days"]),
            old_due_at=old_due_at,
            new_due_at=new_due_at,
            overdue_after_recalc=is_overdue,
            rule_source=eff["rule_source"],
            require_review=bool(eff["require_review"]),
            evidence_mode=eff["evidence_mode"],
            escalation_hours_json=eff["escalation_hours"],
            missing_fields_json=[f["field_id"] for f in missing_specs],
            invalid_fields_json=[f["field_id"] for f in invalid_specs],
            work_order_id=wo_id,
            migrated_at=now,
        )
        db.add(mig)

        note_parts = [f"Policy updated live from {prev_version_tag} to {src.version_tag}."]
        if dept_changed:
            note_parts.append(f"Department: {old_dept_code} -> {new_dept_code} ({eff['department_name']}).")
        note_parts.append(
            f"Deadline recalculated from original submission date: {eff['sla_days']} day(s) -> {new_due_at.strftime('%Y-%m-%d')}."
        )
        if missing_specs or invalid_specs:
            needed = [f["field_id"] for f in missing_specs] + [f["field_id"] for f in invalid_specs]
            note_parts.append(f"Additional details requested: {', '.join(needed)}.")
            follow_up_needed_count += 1
        if is_overdue:
            overdue_count += 1

        db.add(
            GrievanceStatusHistory(
                grievance_id=grv.id,
                from_status=grv.status,
                to_status=grv.status,
                actor_type=ActorType.DEVELOPER_MAIN_ADMIN if actor_user_id else ActorType.SYSTEM,
                actor_id=actor_user_id,
                reason_code=f"POLICY_UPDATE_{src.version_tag}",
                reason_text=" ".join(note_parts),
                metadata_json={
                    "policy_bundle_version": src.version_tag,
                    "old_department": old_dept_code,
                    "new_department": new_dept_code,
                    "old_sla_days": old_sla_days,
                    "new_sla_days": int(eff["sla_days"]),
                    "new_due_at": new_due_at.isoformat(),
                    "missing_fields": [f["field_id"] for f in missing_specs],
                    "invalid_fields": [f["field_id"] for f in invalid_specs],
                },
            )
        )
        migrated_count += 1
        if len(migration_samples) < 15:
            migration_samples.append(
                {
                    "public_reference": grv.public_reference,
                    "category_id": cat_obj.source_category_id,
                    "taluka": taluka_name,
                    "rule_source": eff["rule_source"],
                    "old_department": old_dept_code,
                    "new_department": new_dept_code,
                    "department_changed": dept_changed,
                    "old_sla_days": old_sla_days,
                    "new_sla_days": int(eff["sla_days"]),
                    "submitted_at": origin_ts.isoformat() if origin_ts else None,
                    "old_due_at": old_due_at.isoformat() if old_due_at else None,
                    "new_due_at": new_due_at.isoformat(),
                    "overdue_after_recalc": is_overdue,
                    "missing_fields": [f["field_id"] for f in missing_specs],
                    "invalid_fields": [f["field_id"] for f in invalid_specs],
                    "work_order_id": str(wo_id) if wo_id else None,
                }
            )

    summary_with_migration = {
        **parsed.diff_summary,
        "open_cases_migrated": migrated_count,
        "department_changes_on_open_cases": dept_changed_count,
        "work_orders_created": work_orders_created,
        "cases_needing_follow_up": follow_up_needed_count,
        "overdue_after_recalc": overdue_count,
    }
    bundle.summary_json = summary_with_migration

    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN if actor_user_id else ActorType.SYSTEM,
            actor_id=actor_user_id,
            action="POLICY_BUNDLE_APPLIED",
            entity_type="policy_bundle",
            entity_id=src.version_tag,
            before_json={"version_tag": prev_version_tag},
            after_json=summary_with_migration,
            reason=notes or f"Applied live policy bundle {src.version_tag}.",
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()

    return {
        "status": "APPLIED",
        "version_tag": bundle.version_tag,
        "previous_version": prev_version_tag,
        "bundle_id": str(bundle.id),
        "bundle_checksum": bundle.bundle_checksum,
        "message": (
            f"Policy bundle {bundle.version_tag} applied live with zero restart. "
            f"{migrated_count} open case(s) re-evaluated."
        ),
        **summary_with_migration,
        "migration_samples": migration_samples,
    }


def get_active_policy_payload(
    db: Session,
    *,
    category_id: str | None = None,
    taluka: str | None = None,
) -> dict[str, Any]:
    """Public live schema/policy endpoint payload (used by intake wizard without restart)."""
    bundle = get_active_bundle(db)
    if bundle is None:
        return {
            "active_version": "V1",
            "bundle_active": False,
            "fields": [],
            "categories": [],
            "resolved_rule": None,
        }

    fields = db.scalars(
        select(PolicyFieldDefinition)
        .where(PolicyFieldDefinition.bundle_id == bundle.id)
        .order_by(PolicyFieldDefinition.display_order.asc())
    ).all()
    cats = db.scalars(
        select(PolicyCategorySnapshot)
        .where(PolicyCategorySnapshot.bundle_id == bundle.id)
        .order_by(PolicyCategorySnapshot.source_category_id.asc())
    ).all()

    resolved = None
    if category_id:
        resolved = resolve_effective_rule(
            db,
            bundle=bundle,
            source_category_id=category_id.strip().upper(),
            taluka_name=taluka,
        )

    return {
        "active_version": bundle.version_tag,
        "version_order": bundle.version_order,
        "bundle_active": True,
        "bundle_checksum": bundle.bundle_checksum,
        "applied_at": ensure_utc(bundle.applied_at).isoformat() if bundle.applied_at else None,
        "fields": [
            {
                "field_id": f.field_id,
                "prompt": f.prompt,
                "type": f.field_type,
                "constraint": f.constraint_raw,
            }
            for f in fields
        ],
        "categories": [
            {
                "category_id": c.source_category_id,
                "category_name": c.category_name,
                "subcategory_name": c.subcategory_name,
                "department_id": c.responsible_department_id,
                "department_name": c.responsible_department_name,
                "sla_days": c.sla_days,
                "sensitive": c.sensitive,
                "identity_hiding": c.identity_hiding,
                "default_priority": c.default_priority,
                "auto_resolution_allowed": c.auto_resolution_allowed,
                "required_fields": list(c.required_fields_json or []),
                "evidence_mode": c.evidence_mode,
                "escalation_hours": (
                    {
                        "first_hours": c.escalation_first_hours,
                        "second_hours": c.escalation_second_hours,
                        "raw": f"{c.escalation_first_hours}|{c.escalation_second_hours}",
                    }
                    if c.escalation_first_hours is not None and c.escalation_second_hours is not None
                    else None
                ),
            }
            for c in cats
        ],
        "resolved_rule": resolved,
    }


def list_policy_versions_and_rejections(db: Session) -> dict[str, Any]:
    bundles = db.scalars(
        select(PolicyBundle).order_by(PolicyBundle.version_order.asc(), PolicyBundle.applied_at.asc())
    ).all()
    rejections = db.scalars(
        select(PolicyBundleRejection).order_by(PolicyBundleRejection.attempted_at.desc()).limit(25)
    ).all()
    active = next((b for b in bundles if b.is_active), None)
    return {
        "active_version": active.version_tag if active else "V1",
        "mock_packs": list_available_mock_packs(),
        "versions": [
            {
                "id": str(b.id),
                "version_tag": b.version_tag,
                "version_order": b.version_order,
                "status": b.status,
                "is_active": b.is_active,
                "source_kind": b.source_kind,
                "bundle_checksum": b.bundle_checksum,
                "file_checksums": b.file_checksums_json,
                "summary": b.summary_json,
                "notes": b.notes,
                "applied_at": ensure_utc(b.applied_at).isoformat() if b.applied_at else None,
                "superseded_at": ensure_utc(b.superseded_at).isoformat() if b.superseded_at else None,
            }
            for b in bundles
        ],
        "rejections": [
            {
                "id": str(r.id),
                "attempt_tag": r.attempt_tag,
                "source_filename": r.source_filename,
                "kept_active_version": r.kept_active_version,
                "error_count": r.error_count,
                "errors": r.errors_json,
                "attempted_at": ensure_utc(r.attempted_at).isoformat() if r.attempted_at else None,
            }
            for r in rejections
        ],
    }


def get_grievance_policy_requirements(
    db: Session,
    *,
    public_reference: str,
) -> dict[str, Any]:
    """Return live effective department, SLA deadline, missing/invalid fields & migration history."""
    ref = re.sub(r"\s+", "", public_reference).upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )

    dept = db.get(Department, grv.department_id) if grv.department_id else None
    cat = db.get(Category, grv.category_id) if grv.category_id else None
    sla = db.scalar(
        select(SlaInstance)
        .where(SlaInstance.grievance_id == grv.id)
        .order_by(SlaInstance.started_at.desc())
        .limit(1)
    )
    wo_count = int(
        db.scalar(select(func.count(WorkOrder.id)).where(WorkOrder.grievance_id == grv.id)) or 0
    )
    bundle = get_active_bundle(db)
    taluka_name = _get_grievance_taluka_name(db, grv)
    existing_answers = _get_or_extract_existing_answers(db, grv)

    eff = (
        resolve_effective_rule(
            db,
            bundle=bundle,
            source_category_id=cat.source_category_id,
            taluka_name=taluka_name,
        )
        if (bundle is not None and cat is not None)
        else None
    )

    missing_specs: list[dict[str, Any]] = []
    invalid_specs: list[dict[str, Any]] = []
    if eff is not None:
        missing_specs, invalid_specs = _evaluate_case_answers(
            eff["required_field_specs"], existing_answers
        )

    migrations = db.scalars(
        select(GrievancePolicyMigration)
        .where(GrievancePolicyMigration.grievance_id == grv.id)
        .order_by(GrievancePolicyMigration.migrated_at.asc())
    ).all()
    bundle_tag_map = {
        b.id: b.version_tag
        for b in db.scalars(select(PolicyBundle)).all()
    }

    return {
        "grievance_id": str(grv.id),
        "public_reference": grv.public_reference,
        "status": grv.status.value,
        "active_policy_version": bundle.version_tag if bundle else "V1",
        "category_id": cat.source_category_id if cat else None,
        "category_name": cat.category_name if cat else None,
        "taluka": taluka_name,
        "department_id": dept.source_department_id if dept else None,
        "department_name": dept.name if dept else None,
        "sensitive": bool(grv.sensitive),
        "identity_hiding": bool(grv.identity_hiding),
        "submitted_at": ensure_utc(grv.submitted_at).isoformat() if grv.submitted_at else None,
        "resolution_due_at": ensure_utc(sla.resolution_due_at).isoformat() if sla else None,
        "sla_state": sla.state.value if sla else None,
        "sla_days": eff["sla_days"] if eff else None,
        "rule_source": eff["rule_source"] if eff else "BASELINE_V1",
        "require_review": eff["require_review"] if eff else bool(grv.sensitive or grv.identity_hiding),
        "evidence_mode": eff["evidence_mode"] if eff else None,
        "escalation_hours": eff["escalation_hours"] if eff else None,
        "work_order_count": wo_count,
        "existing_answers": existing_answers,
        "missing_fields": missing_specs,
        "invalid_fields": invalid_specs,
        "migrations": [
            {
                "version_tag": bundle_tag_map.get(m.bundle_id, "?"),
                "old_department_code": m.old_department_code,
                "new_department_code": m.new_department_code,
                "department_changed": m.department_changed,
                "old_sla_days": m.old_sla_days,
                "new_sla_days": m.new_sla_days,
                "old_due_at": ensure_utc(m.old_due_at).isoformat() if m.old_due_at else None,
                "new_due_at": ensure_utc(m.new_due_at).isoformat() if m.new_due_at else None,
                "overdue_after_recalc": m.overdue_after_recalc,
                "rule_source": m.rule_source,
                "missing_fields": m.missing_fields_json,
                "invalid_fields": m.invalid_fields_json,
                "work_order_id": str(m.work_order_id) if m.work_order_id else None,
                "migrated_at": ensure_utc(m.migrated_at).isoformat() if m.migrated_at else None,
            }
            for m in migrations
        ],
    }


def submit_grievance_dynamic_answers(
    db: Session,
    *,
    public_reference: str,
    answers: dict[str, Any],
    actor_user_id: uuid.UUID | None,
    actor_type: ActorType,
    correlation_id: str,
) -> dict[str, Any]:
    """Validate and persist ONLY missing/updated dynamic answers without restarting the case."""
    ref = re.sub(r"\s+", "", public_reference).upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    bundle = get_active_bundle(db)
    if bundle is None:
        raise AppError(
            message="No live schema update (V2+) is active yet.",
            error_code=ErrorCode.POLICY_CONFLICT,
            status_code=409,
        )
    if not answers:
        raise AppError(
            message="Provide at least one answer to save.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )

    field_defs = db.scalars(
        select(PolicyFieldDefinition).where(PolicyFieldDefinition.bundle_id == bundle.id)
    ).all()
    field_map = {
        fd.field_id: {
            "field_id": fd.field_id,
            "prompt": fd.prompt,
            "field_type": fd.field_type,
            "constraint_raw": fd.constraint_raw,
        }
        for fd in field_defs
    }

    errors: list[dict[str, str]] = []
    for fid, val in answers.items():
        spec = field_map.get(fid)
        if spec is None:
            errors.append({"field_id": fid, "message": f"Unknown field '{fid}' in active schema {bundle.version_tag}."})
            continue
        ok, err = validate_answer_value(spec, val)
        if not ok:
            errors.append({"field_id": fid, "message": err or f"Invalid value for '{fid}'."})

    if errors:
        raise AppError(
            message="Some submitted details do not match the current schema rules.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
            details={"errors": errors},
        )

    now = datetime.now(UTC)
    saved_fields: list[str] = []
    for fid, val in answers.items():
        clean_val = val.strip() if isinstance(val, str) else val
        row = db.scalar(
            select(GrievanceDynamicAnswer).where(
                GrievanceDynamicAnswer.grievance_id == grv.id,
                GrievanceDynamicAnswer.field_id == fid,
            )
        )
        if row is None:
            row = GrievanceDynamicAnswer(
                grievance_id=grv.id,
                field_id=fid,
                value_json=clean_val,
                schema_bundle_id=bundle.id,
                is_valid=True,
                validation_error=None,
                answered_by=actor_user_id,
                answered_at=now,
            )
            db.add(row)
        else:
            row.value_json = clean_val
            row.schema_bundle_id = bundle.id
            row.is_valid = True
            row.validation_error = None
            row.answered_by = actor_user_id
            row.answered_at = now
        saved_fields.append(fid)

    grv.version += 1
    db.add(
        GrievanceStatusHistory(
            grievance_id=grv.id,
            from_status=grv.status,
            to_status=grv.status,
            actor_type=actor_type,
            actor_id=actor_user_id,
            reason_code="DYNAMIC_FOLLOW_UP_ANSWERED",
            reason_text=f"Additional details submitted for {', '.join(saved_fields)} (case ID and SLA unchanged).",
            metadata_json={"policy_bundle_version": bundle.version_tag, "fields": saved_fields},
        )
    )
    db.add(
        AuditEvent(
            actor_type=actor_type,
            actor_id=actor_user_id,
            action="DYNAMIC_SCHEMA_ANSWERS_SAVED",
            entity_type="grievance",
            entity_id=str(grv.id),
            after_json={"fields": saved_fields, "bundle_version": bundle.version_tag},
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return get_grievance_policy_requirements(db, public_reference=grv.public_reference)


def save_initial_dynamic_answers_for_new_grievance(
    db: Session,
    *,
    grievance: Grievance,
    bundle: PolicyBundle,
    answers: dict[str, Any],
    actor_user_id: uuid.UUID | None,
) -> None:
    """Persist validated initial dynamic answers during atomic grievance submission."""
    now = datetime.now(UTC)
    for fid, val in answers.items():
        clean_val = val.strip() if isinstance(val, str) else val
        row = GrievanceDynamicAnswer(
            grievance_id=grievance.id,
            field_id=fid,
            value_json=clean_val,
            schema_bundle_id=bundle.id,
            is_valid=True,
            validation_error=None,
            answered_by=actor_user_id,
            answered_at=now,
        )
        db.add(row)


def verify_policy_cases_batch(
    *,
    version_tag: str,
    state_filter: str | None = None,
    only_issues: bool = False,
    category_id: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    """Read-only batch verifier across all 8,000 rows of <version>/policy_cases.csv."""
    tag = version_tag.strip().upper()
    ver_dir = mock_data_root() / tag
    cases_path = ver_dir / "policy_cases.csv"
    if not cases_path.is_file():
        raise AppError(
            message=f"policy_cases.csv not found for version {tag}.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )

    _, field_rows = _read_csv_string((ver_dir / "fields.csv").read_text(encoding="utf-8-sig"), "fields.csv")
    _, cat_rows = _read_csv_string(
        (ver_dir / "grievance_category_master.csv").read_text(encoding="utf-8-sig"),
        "grievance_category_master.csv",
    )
    _, lr_rows = _read_csv_string(
        (ver_dir / "local_rules.csv").read_text(encoding="utf-8-sig"), "local_rules.csv"
    )
    _, case_rows = _read_csv_string(cases_path.read_text(encoding="utf-8-sig"), "policy_cases.csv")

    field_map = {
        r["field_id"]: {
            "field_id": r["field_id"],
            "prompt": r["prompt"],
            "field_type": r["type"].lower(),
            "constraint_raw": r["constraint"] or None,
        }
        for r in field_rows
    }
    cat_map = {r["category_id"]: r for r in cat_rows}
    lr_map = {(r["category_id"], _normalize_taluka(r["taluka"])): r for r in lr_rows}

    total_cases = 0
    new_count = 0
    open_count = 0
    ready_count = 0
    missing_req_count = 0
    invalid_ans_count = 0
    local_rule_hits = 0
    require_review_hits = 0
    sensitive_hits = 0

    matched_rows: list[dict[str, Any]] = []
    cat_needle = category_id.strip().upper() if category_id else None

    for row in case_rows:
        total_cases += 1
        state = row.get("state", "NEW").upper()
        cid = row.get("category_id", "")
        taluka = row.get("taluka", "")
        if state == "NEW":
            new_count += 1
        else:
            open_count += 1

        cat = cat_map.get(cid)
        if cat is None:
            continue
        lr = lr_map.get((cid, _normalize_taluka(taluka)))
        if lr:
            local_rule_hits += 1

        eff_dept = lr["department_id"] if lr else cat["responsible_department_id"]
        eff_sla = int(lr["sla_days"] if lr else cat["sla_days"])
        sensitive = parse_bool(cat.get("sensitive", "false"))
        identity_hiding = parse_bool(cat.get("identity_hiding", "false"))
        auto_res = parse_bool(cat.get("auto_resolution_allowed", "false"))
        req_review = bool((parse_bool(lr["require_review"]) if lr else False) or sensitive or identity_hiding or not auto_res)
        if sensitive:
            sensitive_hits += 1
        if req_review:
            require_review_hits += 1

        submitted_str = row.get("submitted_on", "")
        try:
            due_str = (date.fromisoformat(submitted_str) + timedelta(days=eff_sla)).isoformat()
        except Exception:
            due_str = ""

        try:
            ans = json.loads(row["answers_json"]) if row.get("answers_json") else {}
        except Exception:
            ans = {}

        req_fields = [f.strip() for f in cat.get("required_fields", "").split("|") if f.strip()]
        missing: list[str] = []
        invalid: list[dict[str, str]] = []
        for rf in req_fields:
            if rf not in ans or ans[rf] is None or (isinstance(ans[rf], str) and not ans[rf].strip()):
                missing.append(rf)
        for ak, av in ans.items():
            spec = field_map.get(ak)
            if spec:
                ok, err = validate_answer_value(spec, av)
                if not ok:
                    invalid.append({"field_id": ak, "error": err or "invalid"})

        has_issue = bool(missing or invalid)
        if missing:
            missing_req_count += 1
        if invalid:
            invalid_ans_count += 1
        if not has_issue:
            ready_count += 1

        if state_filter and state != state_filter:
            continue
        if cat_needle and cid != cat_needle:
            continue
        if only_issues and not has_issue:
            continue

        matched_rows.append(
            {
                "test_id": row.get("test_id"),
                "state": state,
                "submitted_on": submitted_str,
                "due_on": due_str,
                "category_id": cid,
                "taluka": taluka,
                "rule_source": "LOCAL_RULE" if lr else "CATEGORY_DEFAULT",
                "department_id": eff_dept,
                "sla_days": eff_sla,
                "require_review": req_review,
                "evidence_mode": cat.get("evidence_mode") or None,
                "escalation_hours": cat.get("escalation_hours") or None,
                "missing_fields": missing,
                "invalid_fields": invalid,
                "outcome": "READY" if not has_issue else ("INVALID_ANSWER" if invalid else "NEEDS_FOLLOW_UP"),
            }
        )

    start = (page - 1) * page_size
    return {
        "version_tag": tag,
        "summary": {
            "total_cases": total_cases,
            "new_cases": new_count,
            "open_cases": open_count,
            "ready_cases": ready_count,
            "missing_required_cases": missing_req_count,
            "invalid_answer_cases": invalid_ans_count,
            "local_rule_overrides_applied": local_rule_hits,
            "require_review_cases": require_review_hits,
            "sensitive_cases": sensitive_hits,
        },
        "total_matched": len(matched_rows),
        "page": page,
        "page_size": page_size,
        "items": matched_rows[start : start + page_size],
    }
