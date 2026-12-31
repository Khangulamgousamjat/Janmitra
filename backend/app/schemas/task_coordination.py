"""Pydantic v2 DTOs for Extension 03: Department Dependencies & Hand-Off Loops."""

from pydantic import BaseModel, Field


class TaskInputItem(BaseModel):
    task_code: str = Field(..., min_length=1, max_length=24)
    title: str = Field(..., min_length=3, max_length=240)
    description: str | None = Field(default=None, max_length=2000)
    department_code: str = Field(..., min_length=2, max_length=40)
    sla_days: int = Field(default=3, ge=1, le=90)
    required: bool = Field(default=True)
    depends_on_task_codes: list[str] = Field(default_factory=list)
    # Optional scheduling metadata (defaults keep existing callers 100% compatible)
    estimated_duration_hours: int = Field(default=4, ge=1, le=72)
    buffer_hours: int = Field(default=2, ge=0, le=48)
    work_type: str = Field(
        default="GENERAL",
        pattern="^(GENERAL|UNDERGROUND_UTILITY|WATER_EXCAVATION|LIVE_ELECTRICAL|ROAD_PAVING|SANITATION)$",
    )
    access_mode: str = Field(
        default="SHARED_SITE",
        pattern="^(EXCLUSIVE_DIG|SHARED_SITE|NON_INTRUSIVE)$",
    )
    site_key: str | None = Field(default=None, max_length=120)
    site_lat: float | None = Field(default=None, ge=-90, le=90)
    site_lng: float | None = Field(default=None, ge=-180, le=180)
    resource_tag: str | None = Field(default=None, max_length=48)
    emergency_24x7: bool = Field(default=False)


class CreateTasksRequest(BaseModel):
    tasks: list[TaskInputItem] = Field(..., min_length=1, max_length=30)


class TaskStatusActionRequest(BaseModel):
    action: str = Field(..., pattern="^(START|COMPLETE|RECORD_PROGRESS|CANCEL)$")
    note: str = Field(default="", max_length=2000)


class TaskTransferRequest(BaseModel):
    to_department_code: str = Field(..., min_length=2, max_length=40)
    reason: str = Field(..., min_length=3, max_length=1000)
    progress_note: str | None = Field(default=None, max_length=2000)


class ResolveLoopEscalationRequest(BaseModel):
    final_department_code: str = Field(..., min_length=2, max_length=40)
    reason: str = Field(..., min_length=5, max_length=1000)
    assignee_user_id: str | None = None


class ScheduleTaskRequest(BaseModel):
    scheduled_start_at: str | None = Field(
        default=None, description="ISO-8601 UTC start timestamp"
    )
    estimated_duration_hours: int | None = Field(default=None, ge=1, le=72)
    buffer_hours: int | None = Field(default=None, ge=0, le=48)
    work_type: str | None = Field(
        default=None,
        pattern="^(GENERAL|UNDERGROUND_UTILITY|WATER_EXCAVATION|LIVE_ELECTRICAL|ROAD_PAVING|SANITATION)$",
    )
    access_mode: str | None = Field(
        default=None,
        pattern="^(EXCLUSIVE_DIG|SHARED_SITE|NON_INTRUSIVE)$",
    )
    site_key: str | None = Field(default=None, max_length=120)
    site_lat: float | None = Field(default=None, ge=-90, le=90)
    site_lng: float | None = Field(default=None, ge=-180, le=180)
    resource_tag: str | None = Field(default=None, max_length=48)
    schedule_locked: bool | None = None
    emergency_24x7: bool | None = None
    dry_run: bool = Field(default=False)


class AutoResolveScheduleRequest(BaseModel):
    public_ref: str | None = Field(default=None, max_length=40)
    anchor_start_at: str | None = Field(default=None)
    dry_run: bool = Field(default=False)


class UpsertResourceLimitRequest(BaseModel):
    resource_tag: str = Field(default="CREW", min_length=2, max_length=48)
    max_concurrent: int = Field(..., ge=1, le=20)
    work_start_hour: int = Field(default=8, ge=0, le=23)
    work_end_hour: int = Field(default=20, ge=1, le=24)


class OverrideClashRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=1000)
    lock_both: bool = Field(default=True)
