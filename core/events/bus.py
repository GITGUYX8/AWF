from __future__ import annotations
import json
from threading import Lock
from typing import Any, Callable


class EventBus:
    def __init__(self):
        self._events: dict[str, list[dict]] = {}
        self._lock = Lock()

    def publish(self, workflow_id: str, event_type: str, data: dict):
        with self._lock:
            if workflow_id not in self._events:
                self._events[workflow_id] = []
            self._events[workflow_id].append({
                "type": event_type,
                "data": data,
            })

    def read_new(self, workflow_id: str, last_index: int) -> tuple[list[dict], int]:
        with self._lock:
            events = self._events.get(workflow_id, [])
            return events[last_index:], len(events)

    def cleanup(self, workflow_id: str):
        with self._lock:
            self._events.pop(workflow_id, None)


def make_event_callback(event_bus: EventBus) -> Callable[[str, str, dict], None]:
    def callback(workflow_id: str, event_type: str, data: dict):
        event_bus.publish(workflow_id, event_type, data)
    return callback
