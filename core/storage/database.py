from __future__ import annotations
import json
import sqlite3
import threading
from datetime import datetime
from pathlib import Path
from typing import Optional

from models.workflow import Workflow, WorkflowStep, WorkflowStatus, StepStatus

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "awf.db"


class Database:
    _local = threading.local()

    def __init__(self, db_path: str | Path = DB_PATH):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @property
    def conn(self) -> sqlite3.Connection:
        if not hasattr(self._local, "conn") or self._local.conn is None:
            self._local.conn = sqlite3.connect(str(self.db_path))
            self._local.conn.row_factory = sqlite3.Row
            self._local.conn.execute("PRAGMA journal_mode=WAL")
            self._local.conn.execute("PRAGMA foreign_keys=ON")
        return self._local.conn

    def _init_schema(self):
        self.conn.executescript("""
            CREATE TABLE IF NOT EXISTS workflows (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT DEFAULT '',
                prompt TEXT DEFAULT '',
                status TEXT DEFAULT 'draft',
                workflow_data TEXT NOT NULL,
                created_at TEXT DEFAULT (datetime('now')),
                updated_at TEXT DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS execution_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                workflow_id TEXT NOT NULL,
                step_id TEXT DEFAULT '',
                level TEXT DEFAULT 'info',
                message TEXT NOT NULL,
                data TEXT DEFAULT '{}',
                created_at TEXT DEFAULT (datetime('now')),
                FOREIGN KEY (workflow_id) REFERENCES workflows(id)
            );
        """)
        self.conn.commit()

    def save_workflow(self, workflow: Workflow):
        data = workflow.model_dump_json()
        self.conn.execute(
            """INSERT OR REPLACE INTO workflows (id, name, description, prompt, status, workflow_data, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, datetime('now'))""",
            (workflow.id, workflow.name, workflow.description, workflow.prompt, workflow.status.value, data),
        )
        self.conn.commit()

    def get_workflow(self, workflow_id: str) -> Optional[Workflow]:
        row = self.conn.execute("SELECT workflow_data FROM workflows WHERE id = ?", (workflow_id,)).fetchone()
        if row is None:
            return None
        return Workflow.model_validate_json(row["workflow_data"])

    def list_workflows(self) -> list[Workflow]:
        rows = self.conn.execute("SELECT workflow_data FROM workflows ORDER BY created_at DESC").fetchall()
        return [Workflow.model_validate_json(r["workflow_data"]) for r in rows]

    def update_workflow_status(self, workflow_id: str, status: WorkflowStatus):
        self.conn.execute(
            "UPDATE workflows SET status = ?, updated_at = datetime('now') WHERE id = ?",
            (status.value, workflow_id),
        )
        self.conn.commit()

    def log(self, workflow_id: str, message: str, step_id: str = "", level: str = "info", data: dict = None):
        self.conn.execute(
            "INSERT INTO execution_logs (workflow_id, step_id, level, message, data) VALUES (?, ?, ?, ?, ?)",
            (workflow_id, step_id, level, message, json.dumps(data or {})),
        )
        self.conn.commit()

    def get_logs(self, workflow_id: str) -> list[dict]:
        rows = self.conn.execute(
            "SELECT * FROM execution_logs WHERE workflow_id = ? ORDER BY created_at ASC", (workflow_id,)
        ).fetchall()
        return [dict(r) for r in rows]
