from __future__ import annotations
import asyncio
import json
import threading

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse

from models.workflow import Workflow, WorkflowStatus, DesignRequest, DesignAndExecuteRequest, ApproveRequest
from events.bus import EventBus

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
    thread = threading.Thread(target=executor.execute, args=(workflow,), daemon=True)
    thread.start()
    return {"workflow": workflow.model_dump(mode="json")}


@router.post("/workflows/{workflow_id}/execute-async")
def execute_workflow_async(workflow_id: str, request: Request):
    db, _, executor, _ = _get_deps(request)
    workflow = db.get_workflow(workflow_id)
    if workflow is None:
        raise HTTPException(404, "Workflow not found")
    thread = threading.Thread(target=executor.execute, args=(workflow,), daemon=True)
    thread.start()
    return {"workflow": workflow.model_dump(mode="json")}


@router.get("/workflows/{workflow_id}/stream")
async def stream_workflow(workflow_id: str, request: Request):
    event_bus: EventBus = request.app.state.event_bus
    db = request.app.state.db

    async def event_generator():
        last_index = 0
        done = False
        while not done:
            workflow = db.get_workflow(workflow_id)
            if workflow is None:
                yield f"event: error\ndata: {json.dumps({'message': 'Workflow not found'})}\n\n"
                break

            new_events, last_index = event_bus.read_new(workflow_id, last_index)
            for event in new_events:
                if event['type'] == 'workflow_done':
                    done = True
                yield f"event: {event['type']}\ndata: {json.dumps(event['data'])}\n\n"

            if done:
                break

            if workflow.status == WorkflowStatus.paused:
                await asyncio.sleep(5)
                break

            await asyncio.sleep(0.2)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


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
        thread = threading.Thread(target=executor.execute, args=(workflow,), daemon=True)
        thread.start()

    return {"workflow": workflow.model_dump(mode="json")}


@router.get("/tools")
def list_tools(request: Request):
    _, _, _, tools = _get_deps(request)
    return {"tools": tools.list_tools()}
