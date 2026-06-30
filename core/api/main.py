from __future__ import annotations
import os
from pathlib import Path

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import router
from storage.database import Database
from tools.registry import ToolRegistry
from tools.builtin import register_builtin_tools
from agents.architect import ArchitectAgent
from agents.executor import ExecutorAgent

load_dotenv()

app = FastAPI(title="AWF - Agentic Workflow Framework", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

db = Database()
tool_registry = ToolRegistry()
register_builtin_tools(tool_registry)
architect = ArchitectAgent(tool_registry)
executor = ExecutorAgent(tool_registry, db)

app.state.db = db
app.state.tool_registry = tool_registry
app.state.architect = architect
app.state.executor = executor

app.include_router(router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok", "version": "0.1.0"}
