from __future__ import annotations
import json
import os
from typing import Any

from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

from models.workflow import Workflow, WorkflowStep, StepType, ApprovalConfig
from tools.registry import ToolRegistry

ARCHITECT_SYSTEM_PROMPT = """You are the Architect Agent for AWF (Agentic Workflow Framework).

Your role is to analyze a user's workflow description and design a structured, executable workflow as a sequence of steps.

Each step must be one of these types:
- tool_call: Execute a specific tool with parameters
- approval: Require human approval before proceeding
- condition: Branch based on a condition (if/else)
- parallel: Run multiple child steps in parallel

RULES:
1. Break down the user's request into clear, sequential steps
2. EVERY step MUST have: id, name, type, tool, tool_input, depends_on
3. Use `depends_on` to express dependencies between steps (previous step IDs)
4. Add approval steps whenever human judgment is needed
5. Be specific about tool parameters — use realistic values from the available tools
6. The workflow should be self-contained and executable

AVAILABLE TOOLS:
{tool_descriptions}

Always respond ONLY with a valid JSON object. Use this exact structure:
{{
  "name": "Workflow name",
  "description": "What this workflow does",
  "steps": [
    {{
      "id": "step_1",
      "name": "Human readable step name",
      "description": "What this step does",
      "type": "tool_call",
      "tool": "tool_name",
      "tool_input": {{"param1": "value1"}},
      "depends_on": []
    }}
  ]
}}"""


class ArchitectAgent:
    def __init__(self, tool_registry: ToolRegistry, model: str = "llama-3.3-70b-versatile", api_key: str | None = None):
        self.tool_registry = tool_registry
        self.llm = ChatGroq(
            model=model,
            api_key=api_key or os.getenv("GROQ_API_KEY"),
            temperature=0.2,
        )

    def design(self, prompt: str, context: dict[str, Any] | None = None) -> Workflow:
        tool_descriptions = self._format_tools()
        system_msg = SystemMessage(content=ARCHITECT_SYSTEM_PROMPT.format(tool_descriptions=tool_descriptions))

        user_msg = HumanMessage(content=f"Design a workflow for the following request:\n\n{prompt}")

        response = self.llm.invoke([system_msg, user_msg])
        content = response.content.strip()
        if content.startswith("```"):
            content = content.split("\n", 1)[1]
            content = content.rsplit("```", 1)[0]

        workflow_data = self._parse_response(content)
        workflow_data["prompt"] = prompt
        if context:
            workflow_data["metadata"] = context

        return Workflow(**workflow_data)

    def _parse_response(self, content: str) -> dict:
        try:
            data = json.loads(content)
        except json.JSONDecodeError:
            start = content.find("{")
            end = content.rfind("}")
            if start >= 0 and end > start:
                data = json.loads(content[start : end + 1])
            else:
                data = {"name": "Workflow", "description": content[:200], "steps": []}

        if "name" not in data:
            data["name"] = "Automated Workflow"
        if "description" not in data:
            data["description"] = data.get("prompt", "")

        if "steps" not in data or not isinstance(data["steps"], list):
            data["steps"] = []

        import uuid
        for i, step_data in enumerate(data["steps"]):
            if "id" not in step_data:
                step_data["id"] = f"step_{uuid.uuid4().hex[:8]}"
            if "name" not in step_data:
                step_data["name"] = step_data.get("description", f"Step {i+1}")
            if "type" not in step_data:
                step_data["type"] = "tool_call"
            if "tool" not in step_data:
                step_data["tool"] = "echo"
            if "tool_input" not in step_data:
                step_data["tool_input"] = {}
            if "depends_on" not in step_data:
                step_data["depends_on"] = []
            if step_data.get("type") == "approval" and "approval_config" not in step_data:
                step_data["approval_config"] = {"assigned_to": ["approver@example.com"], "message": step_data.get("name", "Please approve")}

        return data

    def _format_tools(self) -> str:
        tools = self.tool_registry.list_tools()
        lines = []
        for t in tools:
            params = t.get("parameters", {}).get("properties", {})
            param_str = ", ".join(f"{k}: {v.get('type', 'any')}" for k, v in params.items())
            lines.append(f"- {t['name']}({param_str}): {t['description']}")
        return "\n".join(lines)
