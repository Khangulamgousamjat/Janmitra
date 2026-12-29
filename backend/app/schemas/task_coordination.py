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
