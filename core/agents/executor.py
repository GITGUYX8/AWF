from __future__ import annotations
import json
import time
import traceback
from datetime import datetime, timezone
from typing import Any, Callable

from models.workflow import (
    Workflow,
    WorkflowStep,
    WorkflowStatus,
    StepStatus,
    StepType,
)
from tools.registry import ToolRegistry
from storage.database import Database
from events.bus import EventBus, make_event_callback


class ExecutorAgent:
    def __init__(self, tool_registry: ToolRegistry, db: Database, event_bus: EventBus | None = None, default_max_retries: int = 2, retry_delay: float = 1.0):
        self.tool_registry = tool_registry
        self.db = db
        self.default_max_retries = default_max_retries
        self.retry_delay = retry_delay
        self._event_callback = make_event_callback(event_bus) if event_bus else None
        self._step_handlers: dict[StepType, Callable] = {
            StepType.tool_call: self._execute_tool_call,
            StepType.approval: self._execute_approval,
            StepType.condition: self._execute_condition,
        }

    def _emit(self, workflow_id: str, event_type: str, data: dict):
        if self._event_callback:
            self._event_callback(workflow_id, event_type, data)

    def execute(self, workflow: Workflow) -> Workflow:
        workflow.status = WorkflowStatus.running
        self.db.save_workflow(workflow)
        self.db.log(workflow.id, f"Started executing workflow: {workflow.name}")
        self._emit(workflow.id, "workflow_started", {"name": workflow.name})

        step_map = {s.id: s for s in workflow.steps}

        while True:
            ready = self._ready_steps(workflow)
            if not ready:
                break

            for step in ready:
                step.status = StepStatus.running
                self.db.log(workflow.id, f"Running step: {step.name}", step.id)
                self.db.save_workflow(workflow)
                self._emit(workflow.id, "step_start", {"step_id": step.id, "name": step.name, "type": step.type.value})

                handler = self._step_handlers.get(step.type)
                if handler is None:
                    step.status = StepStatus.failed
                    step.error = f"No handler for step type: {step.type}"
                    self.db.log(workflow.id, f"Step failed: {step.error}", step.id, "error")
                    self._emit(workflow.id, "step_failed", {"step_id": step.id, "error": step.error})
                    workflow.status = WorkflowStatus.failed
                    self.db.save_workflow(workflow)
                    self._emit(workflow.id, "workflow_done", {"status": workflow.status.value})
                    return workflow

                success = self._execute_with_retry(workflow, step, step_map, handler)
                if step.status == StepStatus.waiting_approval:
                    self._emit(workflow.id, "waiting_approval", {"step_id": step.id, "name": step.name})
                elif step.status == StepStatus.completed:
                    self._emit(workflow.id, "step_complete", {"step_id": step.id, "result": step.result})
                elif step.status == StepStatus.failed:
                    self._emit(workflow.id, "step_failed", {"step_id": step.id, "error": step.error})

                if not success:
                    workflow.status = WorkflowStatus.failed
                    self.db.save_workflow(workflow)
                    self._emit(workflow.id, "workflow_done", {"status": workflow.status.value})
                    return workflow

        any_waiting = any(s.status == StepStatus.waiting_approval for s in workflow.steps)
        if any_waiting:
            workflow.status = WorkflowStatus.paused
        else:
            all_done = all(s.status == StepStatus.completed or s.status == StepStatus.skipped for s in workflow.steps)
            workflow.status = WorkflowStatus.completed if all_done else WorkflowStatus.failed

        self.db.log(workflow.id, f"Workflow completed with status: {workflow.status.value}")
        workflow.updated_at = datetime.now(timezone.utc)
        self.db.save_workflow(workflow)
        self._emit(workflow.id, "workflow_done", {"status": workflow.status.value})
        return workflow

    def _execute_with_retry(self, workflow: Workflow, step: WorkflowStep, step_map: dict[str, WorkflowStep], handler: Callable) -> bool:
        max_retries = step.max_retries if step.max_retries > 0 else self.default_max_retries

        for attempt in range(max_retries + 1):
            try:
                if attempt > 0:
                    step.retry_count = attempt
                    delay = self.retry_delay * (2 ** (attempt - 1))
                    self.db.log(workflow.id, f"Retry {attempt}/{max_retries} for step '{step.name}' (waiting {delay:.1f}s)", step.id, "warning")
                    self._emit(workflow.id, "step_retry", {"step_id": step.id, "attempt": attempt, "max_retries": max_retries, "delay": delay})
                    time.sleep(delay)
                    step.status = StepStatus.running
                    step.error = None
                    self.db.save_workflow(workflow)

                handler(workflow, step, step_map)
                return True

            except Exception as e:
                step.retry_count = attempt
                step.error = f"{type(e).__name__}: {e}"
                step.status = StepStatus.failed

                if attempt < max_retries:
                    self.db.log(workflow.id, f"Attempt {attempt + 1} failed for '{step.name}': {step.error}", step.id, "warning")
                else:
                    self.db.log(workflow.id, f"Step '{step.name}' failed after {max_retries + 1} attempts: {step.error}", step.id, "error",
                                {"traceback": traceback.format_exc()})
                    return False

        return False

    def _ready_steps(self, workflow: Workflow) -> list[WorkflowStep]:
        step_map = {s.id: s for s in workflow.steps}
        ready = []
        for step in workflow.steps:
            if step.status != StepStatus.pending:
                continue
            if step.type == StepType.approval:
                ready.append(step)
                continue
            deps_met = True
            for dep_id in step.depends_on:
                dep = step_map.get(dep_id)
                if dep and dep.status != StepStatus.completed:
                    deps_met = False
                    break
            if deps_met:
                ready.append(step)
        return ready

    def approve_step(self, workflow_id: str, step_id: str, approved: bool, comment: str = "") -> Workflow | None:
        workflow = self.db.get_workflow(workflow_id)
        if workflow is None:
            return None

        step = workflow.step_map().get(step_id)
        if step is None or step.type != StepType.approval:
            return None

        step.approval_status = "approved" if approved else "rejected"
        step.status = StepStatus.completed if approved else StepStatus.failed
        self.db.log(workflow.id, f"Approval step '{step.name}': {'APPROVED' if approved else 'REJECTED'}", step.id, "approval")

        if not approved:
            workflow.status = WorkflowStatus.paused
            self.db.log(workflow.id, "Workflow paused due to rejection", workflow.id, "warning")

        workflow.updated_at = datetime.now(timezone.utc)
        self.db.save_workflow(workflow)
        return workflow

    def _execute_tool_call(self, workflow: Workflow, step: WorkflowStep, step_map: dict[str, WorkflowStep]):
        resolved_input = self._resolve_refs(step.tool_input, step_map)
        result = self.tool_registry.call(step.tool, **resolved_input)

        step.result = result
        step.status = StepStatus.completed
        self.db.log(workflow.id, f"Step '{step.name}' completed. Result: {str(result)[:200]}", step.id)

    def _execute_approval(self, workflow: Workflow, step: WorkflowStep, step_map: dict[str, WorkflowStep]):
        step.status = StepStatus.waiting_approval
        workflow.status = WorkflowStatus.paused
        self.db.log(workflow.id, f"Step '{step.name}' waiting for approval", step.id, "approval")
        self.db.save_workflow(workflow)

    def _execute_condition(self, workflow: Workflow, step: WorkflowStep, step_map: dict[str, WorkflowStep]):
        condition = step.tool_input.get("condition", "")
        resolved = self._resolve_refs(step.tool_input, step_map)
        result = resolved.get("result", False)

        step.result = {"condition": condition, "result": result}
        step.status = StepStatus.completed
        self.db.log(workflow.id, f"Condition '{step.name}': {result}", step.id)

    def _resolve_refs(self, data: Any, step_map: dict[str, WorkflowStep]) -> Any:
        if isinstance(data, dict):
            return {k: self._resolve_refs(v, step_map) for k, v in data.items()}
        elif isinstance(data, list):
            return [self._resolve_refs(v, step_map) for v in data]
        elif isinstance(data, str):
            ref = self._extract_ref(data)
            if ref is not None:
                if "." in ref:
                    step_id, field = ref.split(".", 1)
                    step = step_map.get(step_id)
                    if step and step.result:
                        if isinstance(step.result, dict):
                            return step.result.get(field, data)
                        return str(step.result)
                step = step_map.get(ref)
                if step:
                    return step.result or ""
            return data
        return data

    def _extract_ref(self, value: str) -> str | None:
        if value.startswith("$") and not value.startswith("${"):
            return value[1:]
        if value.startswith("${") and value.endswith("}"):
            inner = value[2:-1]
            idx = inner.find(".")
            if idx >= 0:
                return inner[:idx] + "." + inner[idx+1:]
            return inner
        if value.startswith("{{") and value.endswith("}}"):
            inner = value[2:-2]
            idx = inner.find(".")
            if idx >= 0:
                return inner[:idx] + "." + inner[idx+1:]
            return inner
        return None
