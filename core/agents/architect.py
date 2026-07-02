from __future__ import annotations
import json
import os
from typing import Any

from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

from models.workflow import Workflow, WorkflowStep, StepType, ApprovalConfig, WorkflowDesign, StepDesign
from tools.registry import ToolRegistry

ARCHITECT_SYSTEM_PROMPT = """You are the Architect Agent for AWF (Agentic Workflow Framework).

Your role is to analyze a user's workflow description and design a structured, executable workflow as a sequence of steps.

Each step must be one of these types:
- tool_call: Execute a specific tool with parameters
- approval: Require human approval before proceeding
- condition: Branch based on a condition (if/else)

RULES:
1. Break down the user's request into clear, sequential steps
2. EVERY step MUST have: name, type, tool, tool_input, depends_on
3. Use `depends_on` to list step IDs that must complete first (previous step IDs)
4. Add approval steps whenever human judgment is needed
5. For approval steps, set type to "approval" and provide a clear name and description
6. Be specific about tool parameters — use realistic values based on the available tools
7. The workflow should be self-contained and executable
8. Use step IDs like "step_1", "step_2", "step_3" and reference them in depends_on"""


class ArchitectAgent:
    def __init__(self, tool_registry: ToolRegistry, model: str = "llama-3.3-70b-versatile", api_key: str | None = None):
        self.tool_registry = tool_registry
        self.llm = ChatGroq(
            model=model,
            api_key=api_key or os.getenv("GROQ_API_KEY"),
            temperature=0.2,
        )
        self._structured_llm = None

    @property
    def structured_llm(self):
        if self._structured_llm is None:
            self._structured_llm = self.llm.with_structured_output(
                WorkflowDesign,
                method="json_mode",
            )
        return self._structured_llm

    def design(self, prompt: str, context: dict[str, Any] | None = None) -> Workflow:
        tool_descriptions = self._format_tools()
        system_msg = SystemMessage(content=ARCHITECT_SYSTEM_PROMPT.format(tool_descriptions=tool_descriptions))

        llm_tools = self.tool_registry.to_llm_tools()
        tools_hint = json.dumps(llm_tools, indent=2)
        user_msg = HumanMessage(
            content=f"Design a workflow for the following request:\n\n{prompt}\n\n"
                    f"The available tools (with their JSON schemas) are:\n{tools_hint}"
        )

        design: WorkflowDesign = self.structured_llm.invoke([system_msg, user_msg])

        return self._to_workflow(design, prompt, context)

    def _to_workflow(self, design: WorkflowDesign, prompt: str, context: dict[str, Any] | None = None) -> Workflow:
        steps = []
        for i, sd in enumerate(design.steps):
            step_id = sd.id or f"step_{i + 1}"
            step_type = sd.type if sd.type in ("tool_call", "approval", "condition") else "tool_call"

            approval_config = None
            if step_type == "approval":
                approval_config = ApprovalConfig(
                    assigned_to=["approver@example.com"],
                    message=sd.description or sd.name,
                )

            steps.append(WorkflowStep(
                id=step_id,
                name=sd.name,
                description=sd.description,
                type=step_type,
                tool=(sd.tool or "") if step_type == "tool_call" else "",
                tool_input=(sd.tool_input or {}) if step_type != "approval" else {},
                depends_on=[d for d in sd.depends_on if d],
            ))

        return Workflow(
            name=design.name or "Automated Workflow",
            description=design.description or prompt[:200],
            prompt=prompt,
            steps=steps,
            metadata=context or {},
        )

    def _format_tools(self) -> str:
        tools = self.tool_registry.list_tools()
        lines = []
        for t in tools:
            params = t.get("parameters", {}).get("properties", {})
            param_str = ", ".join(f"{k}: {v.get('type', 'any')}" for k, v in params.items())
            lines.append(f"- {t['name']}({param_str}): {t['description']}")
        return "\n".join(lines)
