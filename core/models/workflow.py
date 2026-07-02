from __future__ import annotations
import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field


class StepType(str, Enum):
    tool_call = "tool_call"
    approval = "approval"
    condition = "condition"
    parallel = "parallel"
    sub_workflow = "sub_workflow"


class StepStatus(str, Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"
    waiting_approval = "waiting_approval"
    skipped = "skipped"


class WorkflowStatus(str, Enum):
    draft = "draft"
    running = "running"
    completed = "completed"
    failed = "failed"
    paused = "paused"
    cancelled = "cancelled"


class ToolCallInput(BaseModel):
    tool: str
    params: dict[str, Any] = {}


class ApprovalConfig(BaseModel):
    assigned_to: list[str] = []
    message: str = ""
    timeout_hours: Optional[float] = None


class WorkflowStep(BaseModel):
    id: str = Field(default_factory=lambda: f"step_{uuid.uuid4().hex[:8]}")
    name: str
    description: str = ""
    type: StepType = StepType.tool_call
    tool: str = ""
    tool_input: dict[str, Any] = {}
    depends_on: list[str] = []
    status: StepStatus = StepStatus.pending
    result: Optional[Any] = None
    error: Optional[str] = None
    max_retries: int = 0  # how many retries allowed (0 = use executor default)
    retry_count: int = 0    # tracks how many times already retried
    approval_config: Optional[ApprovalConfig] = None
    approval_status: Optional[str] = None
    metadata: dict[str, Any] = {}

    def to_llm_context(self) -> str:
        deps = f" (depends on: {', '.join(self.depends_on)})" if self.depends_on else ""
        return f"  - {self.id}: [{self.type.value}] {self.name}{deps}"


class Workflow(BaseModel):
    id: str = Field(default_factory=lambda: f"wf_{uuid.uuid4().hex[:12]}")
    name: str
    description: str = ""
    prompt: str = ""
    steps: list[WorkflowStep] = []
    status: WorkflowStatus = WorkflowStatus.draft
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    execution_log: list[dict[str, Any]] = []
    metadata: dict[str, Any] = {}

    def step_map(self) -> dict[str, WorkflowStep]:
        return {s.id: s for s in self.steps}

    def next_steps(self) -> list[WorkflowStep]:
        step_map = self.step_map()
        ready = []
        for step in self.steps:
            if step.status != StepStatus.pending:
                continue
            if all(step_map[d].status == StepStatus.completed for d in step.depends_on if d in step_map):
                ready.append(step)
        return ready


class WorkflowState(BaseModel):
    workflow_id: str
    step_id: str
    status: StepStatus
    data: dict[str, Any] = {}
    error: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


# ─── LLM Structured Output Schemas ───────────────────

class StepDesign(BaseModel):
    id: str = ""
    name: str
    description: str = ""
    type: str = "tool_call"
    tool: str | None = ""
    tool_input: dict[str, Any] | None = {}
    depends_on: list[str] = []


class WorkflowDesign(BaseModel):
    name: str = ""
    description: str = ""
    steps: list[StepDesign] = []


# ─── API Request Schemas ─────────────────────────────

class DesignRequest(BaseModel):
    prompt: str
    context: dict[str, Any] = {}


class DesignAndExecuteRequest(BaseModel):
    prompt: str
    context: dict[str, Any] = {}


class ApproveRequest(BaseModel):
    step_id: str
    approved: bool = True
    comment: str = ""

