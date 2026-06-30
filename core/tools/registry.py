from __future__ import annotations
from typing import Any, Callable, Coroutine

ToolFunc = Callable[..., Any]

class ToolRegistry:
    def __init__(self):
        self._tools: dict[str, dict] = {}

    def register(self, name: str, func: ToolFunc, description: str = "", parameters: dict = None):
        self._tools[name] = {
            "func": func,
            "description": description,
            "parameters": parameters or {"type": "object", "properties": {}},
        }

    def get(self, name: str) -> dict | None:
        return self._tools.get(name)

    def list_tools(self) -> list[dict]:
        return [
            {"name": k, "description": v["description"], "parameters": v["parameters"]}
            for k, v in self._tools.items()
        ]

    def call(self, name: str, **params) -> Any:
        tool = self.get(name)
        if tool is None:
            raise ValueError(f"Tool '{name}' not found")
        return tool["func"](**params)

    def to_llm_tools(self) -> list[dict]:
        return [
            {
                "type": "function",
                "function": {
                    "name": name,
                    "description": info["description"],
                    "parameters": info["parameters"],
                },
            }
            for name, info in self._tools.items()
        ]
