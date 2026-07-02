from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from models.workflow import Workflow, WorkflowStatus, DesignRequest, DesignAndExecuteRequest, ApproveRequest

router = APIRouter()


def _get_deps(request: Request):
    return request.app.state.db, request.app.state.architect, request.app.state.executor, request.app.state.tool_registry


@router.post("/workflows/design")
def design_workflow(body: DesignRequest, request: Request):
    db, architect, executor, tools = _get_deps(request)
    workflow = architect.design(body.prompt, context=body.context)
    db.save_workflow(workflow)
    return {"workflow": workflow.model_dump(mode="json")}


@router.post("/workflows/{workflow_id}/execute")
def execute_workflow(workflow_id: str, request: Request):
    db, architect, executor, tools = _get_deps(request)
    workflow = db.get_workflow(workflow_id)
    if workflow is None:
        raise HTTPException(404, "Workflow not found")

    workflow = executor.execute(workflow)
    return {"workflow": workflow.model_dump(mode="json")}


@router.post("/workflows/design-and-execute")
def design_and_execute(body: DesignAndExecuteRequest, request: Request):
    db, architect, executor, tools = _get_deps(request)
    workflow = architect.design(body.prompt, context=body.context)
    db.save_workflow(workflow)
    workflow = executor.execute(workflow)
    return {"workflow": workflow.model_dump(mode="json")}


@router.get("/workflows")
def list_workflows(request: Request):
    db, *_ = _get_deps(request)
    workflows = db.list_workflows()
    return {"workflows": [w.model_dump(mode="json") for w in workflows]}


@router.get("/workflows/{workflow_id}")
def get_workflow(workflow_id: str, request: Request):
    db, *_ = _get_deps(request)
    workflow = db.get_workflow(workflow_id)
    if workflow is None:
        raise HTTPException(404, "Workflow not found")
    return {"workflow": workflow.model_dump(mode="json")}


@router.get("/workflows/{workflow_id}/logs")
def get_logs(workflow_id: str, request: Request):
    db, *_ = _get_deps(request)
    logs = db.get_logs(workflow_id)
    return {"logs": logs}


@router.post("/workflows/{workflow_id}/approve")
def approve_step(workflow_id: str, body: ApproveRequest, request: Request):
    db, _, executor, _ = _get_deps(request)
    workflow = executor.approve_step(workflow_id, body.step_id, body.approved, body.comment)
    if workflow is None:
        raise HTTPException(404, "Workflow or step not found")

    if body.approved:
        workflow = executor.execute(workflow)

    return {"workflow": workflow.model_dump(mode="json")}


@router.get("/tools")
def list_tools(request: Request):
    _, _, _, tools = _get_deps(request)
    return {"tools": tools.list_tools()}
