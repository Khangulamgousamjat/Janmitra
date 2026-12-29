"""Extension 06 (HackFusion 4.0): Recurring Hotspots & Possible Root Causes Engine.

Separates:
- SINGLE_INCIDENT_BURST: multiple citizen reports of ONE incident within a short burst window
  with NO intervening completed repair -> NOT a recurring problem (link as one incident).
- RECURRING_HOTSPOT: 2+ separate episodes over time (separated by weeks/months OR occurring
  after an earlier resolved/closed repair) in the same locality -> possible underlying root cause.

Safety & Honesty Invariants:
- Root-cause statements are ALWAYS framed as hypotheses with explicit uncertainty notes.
- Cited case evidence contains zero citizen PII (only case ID, dates, category, broad location).
- Preventive inspections are PROPOSED for human officer review — never auto-dispatched.
"""

from __future__ import annotations

import re
import uuid
from collections import defaultdict
from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import ActorType, RoleCode
from app.models.governance import AuditEvent
from app.models.grievance import Grievance, GrievanceLocation
from app.models.hotspots import HotspotAnalysis
from app.models.identity import Jurisdiction, User
from app.models.reference import Category, DemoHistoricalGrievance

DEFAULT_BURST_WINDOW_DAYS = 7
DEFAULT_RECURRENCE_GAP_DAYS = 14

_RESOLVED_STATUSES = frozenset({"resolved", "closed"})


def _norm_key(value: str | None) -> str:
    return re.sub(r"\s+", " ", (value or "").strip().lower())


def _infer_root_cause_and_inspection(
    *,
    taluka: str,
    locality: str,
    category_names: list[str],
    episodes: int,
    prior_repairs: int,
    span_days: int,
    is_recurring: bool,
) -> tuple[str, str, str, dict[str, Any]]:
    cats_low = " ".join(c.lower() for c in category_names)
    has_water = any(k in cats_low for k in ("water", "pipeline", "leak"))
    has_road = any(k in cats_low for k in ("road", "pothole", "footpath"))
    has_drain = any(k in cats_low for k in ("drain", "flood", "sewer"))
    has_elec = any(k in cats_low for k in ("electric", "light", "wire"))

    if not is_recurring:
        return (
            "Multiple reports likely describe a single active incident rather than a recurring structural failure.",
            "Low recurrence evidence: all reports arrived within a short burst window with no prior completed repair between them. Link them under one IncidentGroup so all citizens receive updates.",
            "LOW",
            {
                "proposed_action": "LINK_AS_SINGLE_INCIDENT",
                "target_departments": ["Assigned Primary Department"],
                "priority": "MEDIUM",
                "scope": f"Verify single active incident at {locality}, {taluka}.",
                "checklist": ["Confirm whether reports share the same site", "Link under one root incident while keeping all Case IDs"],
                "requires_officer_approval": True,
            },
        )

    if has_water and has_road:
        hyp = (
            f"Repeated water leaks and road surface damage in {locality}, {taluka} across "
            f"{episodes} separate episodes ({span_days} days, {prior_repairs} prior repair(s)) "
            "may indicate a damaged or leaking underground water main weakening the road sub-base."
        )
        depts = ["D002 Water Supply Department", "D021 Road Inspection Cell", "D001 Public Works Department"]
        checklist = [
            "Pressure-test the underground water main along this stretch",
            "Inspect pipe joints before resurfacing the road",
            "Review prior patch/repair work logs for recurring failure points",
        ]
    elif has_drain and has_road:
        hyp = (
            f"Recurring drainage/flooding and road damage in {locality}, {taluka} across "
            f"{episodes} separate episodes ({span_days} days) may point to blocked or undersized "
            "stormwater drainage eroding the roadbed."
        )
        depts = ["D023 Sewer Maintenance Cell", "D001 Public Works Department"]
        checklist = [
            "Inspect culvert/drain flow capacity and silt buildup",
            "Clear underground blockage before road resurfacing",
        ]
    elif has_water:
        hyp = (
            f"Repeated water supply/leakage incidents in {locality}, {taluka} across "
            f"{episodes} separate episodes ({span_days} days, {prior_repairs} prior repair(s)) "
            "may indicate aging pipeline sections or recurring pressure surges."
        )
        depts = ["D022 Water Operations Cell", "D002 Water Supply Department"]
        checklist = [
            "Check valve pressure logs for the feeder line",
            "Inspect pipe corrosion/joints for full-section replacement vs spot patch",
        ]
    elif has_elec:
        hyp = (
            f"Recurring lighting/electrical complaints in {locality}, {taluka} across "
            f"{episodes} separate episodes ({span_days} days) may point to an unstable feeder, "
            "faulty timer box, or exposed pole wiring."
        )
        depts = ["D005 Electricity Distribution Department"]
        checklist = ["Test feeder voltage stability", "Inspect pole earthing and junction boxes"]
    else:
        hyp = (
            f"Repeated civic complaints ({', '.join(category_names[:3])}) returned in {locality}, "
            f"{taluka} across {episodes} separate episodes ({span_days} days, {prior_repairs} prior repair(s)), "
            "suggesting spot fixes may not be addressing the underlying cause."
        )
        depts = ["D020 District Grievance Coordination Cell"]
        checklist = ["Review previous repair quality and materials", "Schedule a joint site inspection"]

    confidence = "HIGH" if (episodes >= 3 and prior_repairs >= 2) else ("MEDIUM" if episodes >= 2 else "LOW")
    uncertainty = (
        "Uncertainty note: temporal and locality correlation suggests a possible root cause, "
        "but does NOT prove it. Field inspection and past work-order verification by an officer "
        "are required before authorizing preventive capital work."
    )
    inspection = {
        "proposed_action": "PREVENTIVE_JOINT_INSPECTION",
        "target_departments": depts,
        "priority": "HIGH" if confidence == "HIGH" else "MEDIUM",
        "scope": f"Conduct preventive root-cause inspection in {locality}, {taluka}.",
        "checklist": checklist,
        "requires_officer_approval": True,
    }
    return hyp, uncertainty, confidence, inspection


def classify_temporal_episodes(
    *,
    taluka: str,
    locality: str,
    cases: list[dict[str, Any]],
    burst_window_days: int = DEFAULT_BURST_WINDOW_DAYS,
    recurrence_gap_days: int = DEFAULT_RECURRENCE_GAP_DAYS,
) -> dict[str, Any]:
    """Classify a locality's cases into distinct incident episodes vs single-incident bursts."""
    if not cases:
        return {
            "taluka": taluka,
            "locality": locality,
            "pattern_type": "INSUFFICIENT_DATA",
            "is_recurring": False,
            "report_count": 0,
            "distinct_episode_count": 0,
            "prior_repairs_between_count": 0,
            "span_days": 0,
            "episodes": [],
            "cited_cases": [],
            "categories": [],
            "root_cause_hypothesis": "Not enough reports to evaluate a pattern.",
            "uncertainty_note": "More field data is required.",
            "confidence_level": "LOW",
            "preventive_inspection": {"requires_officer_approval": True},
        }

    def _to_date(val: Any) -> date:
        if isinstance(val, date) and not isinstance(val, datetime):
            return val
        if isinstance(val, datetime):
            return val.date()
        return date.fromisoformat(str(val)[:10])

    ordered = sorted(cases, key=lambda c: _to_date(c["submitted_on"]))
    episodes: list[list[dict[str, Any]]] = []
    prior_repairs_between = 0

    for item in ordered:
        sub_d = _to_date(item["submitted_on"])
        if not episodes:
            episodes.append([item])
            continue

        last_ep = episodes[-1]
        last_sub = _to_date(last_ep[-1]["submitted_on"])
        gap_days = (sub_d - last_sub).days

        # Was ANY case in the previous episode resolved/closed BEFORE this new report?
        resolved_before = any(
            (
                str(prev.get("status", "")).lower() in _RESOLVED_STATUSES
                and (
                    prev.get("resolved_on") is None
                    or _to_date(prev["resolved_on"]) <= sub_d
                )
            )
            for prev in last_ep
        )

        if resolved_before and gap_days >= 1:
            prior_repairs_between += 1
            episodes.append([item])
        elif gap_days >= recurrence_gap_days:
            episodes.append([item])
        elif gap_days <= burst_window_days:
            last_ep.append(item)
        else:
            # Middle gap without confirmed repair: treat as separate only if distinct category wave
            prev_cats = {p.get("category_name") for p in last_ep}
            if item.get("category_name") not in prev_cats:
                last_ep.append(item)
            else:
                episodes.append([item])

    first_d = _to_date(ordered[0]["submitted_on"])
    last_d = _to_date(ordered[-1]["submitted_on"])
    span_days = max(0, (last_d - first_d).days)
    distinct_ep = len(episodes)
    report_count = len(ordered)
    cats = sorted({str(c.get("category_name") or "Civic Issue") for c in ordered})

    if distinct_ep >= 2:
        pattern_type = "RECURRING_HOTSPOT"
        is_recurring = True
    elif report_count >= 2:
        pattern_type = "SINGLE_INCIDENT_BURST"
        is_recurring = False
    else:
        pattern_type = "INSUFFICIENT_DATA"
        is_recurring = False

    hyp, uncertainty, confidence, inspection = _infer_root_cause_and_inspection(
        taluka=taluka,
        locality=locality,
        category_names=cats,
        episodes=distinct_ep,
        prior_repairs=prior_repairs_between,
        span_days=span_days,
        is_recurring=is_recurring,
    )

    cited = [
        {
            "case_id": c["case_id"],
            "source": c.get("source", "LIVE"),
            "category_name": c.get("category_name"),
            "submitted_on": _to_date(c["submitted_on"]).isoformat(),
            "resolved_on": _to_date(c["resolved_on"]).isoformat() if c.get("resolved_on") else None,
            "status": c.get("status"),
            "location": f"{locality}, {taluka}",
        }
        for c in ordered
    ]

    ep_summaries = [
        {
            "episode_no": idx + 1,
            "start_date": _to_date(ep[0]["submitted_on"]).isoformat(),
            "end_date": _to_date(ep[-1]["submitted_on"]).isoformat(),
            "report_count": len(ep),
            "case_ids": [c["case_id"] for c in ep],
            "had_repair": any(str(c.get("status", "")).lower() in _RESOLVED_STATUSES for c in ep),
        }
        for idx, ep in enumerate(episodes)
    ]

    return {
        "hotspot_key": f"{_norm_key(taluka)}::{_norm_key(locality)}",
        "taluka": taluka,
        "locality": locality,
        "pattern_type": pattern_type,
        "is_recurring": is_recurring,
        "report_count": report_count,
        "distinct_episode_count": distinct_ep,
        "prior_repairs_between_count": prior_repairs_between,
        "span_days": span_days,
        "categories": cats,
        "episodes": ep_summaries,
        "cited_cases": cited,
        "root_cause_hypothesis": hyp,
        "uncertainty_note": uncertainty,
        "confidence_level": confidence,
        "preventive_inspection": inspection,
    }


def analyze_hotspots_from_db(
    db: Session,
    *,
    taluka_filter: str | None = None,
    include_historical: bool = True,
    persist_proposals: bool = True,
) -> dict[str, Any]:
    """Scan live grievances + optional 800-row historical memory, separating bursts vs true recurrence."""
    grouped: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    taluka_needle = _norm_key(taluka_filter)

    # 1. Live grievances (zero PII — only case ID, dates, category, broad taluka/locality)
    live_rows = db.scalars(select(Grievance)).all()
    cat_map = {c.id: c.category_name for c in db.scalars(select(Category)).all()}
    jur_map = {j.id: j.name for j in db.scalars(select(Jurisdiction)).all()}
    loc_map = {l.grievance_id: l for l in db.scalars(select(GrievanceLocation)).all()}

    for g in live_rows:
        loc = loc_map.get(g.id)
        taluka = (jur_map.get(loc.taluka_id) if (loc and loc.taluka_id) else None) or "Nanded"
        locality = (jur_map.get(loc.locality_id) if (loc and loc.locality_id) else None) or taluka
        if taluka_needle and _norm_key(taluka) != taluka_needle:
            continue
        grouped[(taluka, locality)].append(
            {
                "case_id": g.public_reference,
                "source": "LIVE",
                "category_name": cat_map.get(g.category_id, "Civic Issue") if g.category_id else "Civic Issue",
                "submitted_on": (g.submitted_at or g.created_at).date().isoformat(),
                "resolved_on": None,
                "status": g.status.value,
            }
        )

    # 2. Historical 800-row dataset (supporting pattern evidence)
    if include_historical:
        hist_rows = db.scalars(select(DemoHistoricalGrievance)).all()
        for h in hist_rows:
            if taluka_needle and _norm_key(h.broad_location_taluka) != taluka_needle:
                continue
            grouped[(h.broad_location_taluka, h.broad_location_locality)].append(
                {
                    "case_id": h.source_grievance_id,
                    "source": "HISTORICAL",
                    "category_name": cat_map.get(h.category_id, "Civic Issue"),
                    "submitted_on": h.submission_date.isoformat(),
                    "resolved_on": h.resolution_date.isoformat() if h.resolution_date else None,
                    "status": h.status,
                }
            )

    recurring: list[dict[str, Any]] = []
    bursts: list[dict[str, Any]] = []
    now = datetime.now(UTC)

    for (taluka, locality), items in grouped.items():
        if len(items) < 2:
            continue
        res = classify_temporal_episodes(taluka=taluka, locality=locality, cases=items)
        if persist_proposals and res["pattern_type"] in {"RECURRING_HOTSPOT", "SINGLE_INCIDENT_BURST"}:
            existing = db.scalar(
                select(HotspotAnalysis).where(HotspotAnalysis.hotspot_key == res["hotspot_key"])
            )
            if existing is None:
                existing = HotspotAnalysis(
                    hotspot_key=res["hotspot_key"],
                    taluka=taluka,
                    locality=locality,
                    pattern_type=res["pattern_type"],
                    is_recurring=res["is_recurring"],
                    report_count=res["report_count"],
                    distinct_episode_count=res["distinct_episode_count"],
                    prior_repairs_between_count=res["prior_repairs_between_count"],
                    span_days=res["span_days"],
                    categories_json=res["categories"],
                    cited_cases_json=res["cited_cases"][:25],
                    root_cause_hypothesis=res["root_cause_hypothesis"],
                    uncertainty_note=res["uncertainty_note"],
                    confidence_level=res["confidence_level"],
                    preventive_inspection_json=res["preventive_inspection"],
                    review_status="PENDING_REVIEW",
                    analyzed_at=now,
                )
                db.add(existing)
                db.flush()
            else:
                existing.pattern_type = res["pattern_type"]
                existing.is_recurring = res["is_recurring"]
                existing.report_count = res["report_count"]
                existing.distinct_episode_count = res["distinct_episode_count"]
                existing.prior_repairs_between_count = res["prior_repairs_between_count"]
                existing.span_days = res["span_days"]
                existing.categories_json = res["categories"]
                existing.cited_cases_json = res["cited_cases"][:25]
                existing.root_cause_hypothesis = res["root_cause_hypothesis"]
                existing.uncertainty_note = res["uncertainty_note"]
                existing.confidence_level = res["confidence_level"]
                existing.preventive_inspection_json = res["preventive_inspection"]
                existing.analyzed_at = now
            res["id"] = str(existing.id)
            res["review_status"] = existing.review_status
        if res["is_recurring"]:
            recurring.append(res)
        elif res["pattern_type"] == "SINGLE_INCIDENT_BURST":
            bursts.append(res)

    if persist_proposals:
        db.commit()

    recurring.sort(key=lambda r: (r["distinct_episode_count"], r["prior_repairs_between_count"], r["report_count"]), reverse=True)
    bursts.sort(key=lambda b: b["report_count"], reverse=True)

    return {
        "summary": {
            "localities_analyzed": len(grouped),
            "recurring_hotspots_count": len(recurring),
            "single_incident_bursts_count": len(bursts),
            "include_historical": include_historical,
        },
        "recurring_hotspots": recurring[:25],
        "single_incident_bursts": bursts[:15],
    }


def review_hotspot_inspection(
    db: Session,
    *,
    analysis_id: uuid.UUID,
    decision: str,
    reason: str,
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
) -> dict[str, Any]:
    row = db.get(HotspotAnalysis, analysis_id)
    if row is None:
        raise AppError(
            message="Hotspot analysis not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    row.review_status = decision
    row.reviewed_by = actor_user.id
    row.reviewed_at = datetime.now(UTC)
    row.review_reason = reason.strip()

    db.add(
        AuditEvent(
            actor_type=(
                ActorType.DEVELOPER_MAIN_ADMIN
                if actor_role == RoleCode.DEVELOPER_MAIN_ADMIN
                else (ActorType.STATE_ADMIN if actor_role == RoleCode.STATE_ADMIN else ActorType.DISTRICT_MUNICIPAL_ADMIN)
            ),
            actor_id=actor_user.id,
            action="HOTSPOT_INSPECTION_REVIEWED",
            entity_type="hotspot_analysis",
            entity_id=str(row.id),
            after_json={"hotspot_key": row.hotspot_key, "decision": decision},
            reason=reason.strip(),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return {
        "id": str(row.id),
        "hotspot_key": row.hotspot_key,
        "taluka": row.taluka,
        "locality": row.locality,
        "review_status": row.review_status,
        "review_reason": row.review_reason,
        "reviewed_at": ensure_utc(row.reviewed_at).isoformat() if row.reviewed_at else None,
    }


def run_hotspot_demo_comparison() -> dict[str, Any]:
    """Exact Demo Check: 4 reports of ONE leak in 2 days vs separate leaks + road repair months apart."""
    single_incident_cases = [
        {"case_id": "GRV-DEMO-BURST-1", "source": "DEMO", "category_name": "Water Supply — Pipeline leakage", "submitted_on": "2026-12-20", "resolved_on": None, "status": "IN_PROGRESS"},
        {"case_id": "GRV-DEMO-BURST-2", "source": "DEMO", "category_name": "Water Supply — Pipeline leakage", "submitted_on": "2026-12-20", "resolved_on": None, "status": "ASSIGNED"},
        {"case_id": "GRV-DEMO-BURST-3", "source": "DEMO", "category_name": "Water Supply — Pipeline leakage", "submitted_on": "2026-12-21", "resolved_on": None, "status": "SUBMITTED"},
        {"case_id": "GRV-DEMO-BURST-4", "source": "DEMO", "category_name": "Water Supply — Pipeline leakage", "submitted_on": "2026-12-21", "resolved_on": None, "status": "SUBMITTED"},
    ]
    recurring_cases = [
        {"case_id": "GRV-DEMO-REC-1", "source": "DEMO", "category_name": "Water Supply — Pipeline leakage", "submitted_on": "2026-07-05", "resolved_on": "2026-07-08", "status": "Resolved"},
        {"case_id": "GRV-DEMO-REC-2", "source": "DEMO", "category_name": "Water Supply — Pipeline leakage", "submitted_on": "2026-09-14", "resolved_on": "2026-09-17", "status": "Resolved"},
        {"case_id": "GRV-DEMO-REC-3", "source": "DEMO", "category_name": "Roads and Infrastructure — Potholes / damaged roads", "submitted_on": "2026-11-02", "resolved_on": "2026-11-06", "status": "Resolved"},
        {"case_id": "GRV-DEMO-REC-4", "source": "DEMO", "category_name": "Water Supply — Pipeline leakage", "submitted_on": "2026-12-22", "resolved_on": None, "status": "IN_PROGRESS"},
    ]
    burst_res = classify_temporal_episodes(
        taluka="Nanded", locality="Vazirabad", cases=single_incident_cases
    )
    recurring_res = classify_temporal_episodes(
        taluka="Nanded", locality="Vazirabad", cases=recurring_cases
    )
    return {
        "single_incident_burst": {
            "label": "4 Reports of ONE Leak in 2 Days (No Prior Repair)",
            **burst_res,
        },
        "recurring_hotspot": {
            "label": "Separate Leaks & Road Repair Across 5 Months (With Prior Repairs)",
            **recurring_res,
        },
    }
