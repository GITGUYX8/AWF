from __future__ import annotations
import json
import os
from datetime import datetime
from typing import Any

from tools.registry import ToolRegistry


def _echo(**kwargs) -> str:
    return json.dumps(kwargs, indent=2)


def _web_search(query: str) -> str:
    try:
        from urllib.parse import quote
        import urllib.request
        url = f"https://api.duckduckgo.com/?q={quote(query)}&format=json"
        with urllib.request.urlopen(url, timeout=10) as resp:
            data = json.loads(resp.read())
            results = []
            if "AbstractText" in data and data["AbstractText"]:
                results.append(data["AbstractText"])
            if "RelatedTopics" in data:
                for topic in data["RelatedTopics"][:3]:
                    if isinstance(topic, dict) and "Text" in topic:
                        results.append(topic["Text"])
            return "\n".join(results) if results else f"No results found for '{query}'"
    except Exception as e:
        return f"Search failed: {e}"


def _generate_document(template: str = "report", title: str = "Untitled", content: str = "", format: str = "markdown") -> str:
    doc = f"# {title}\n\n{content}\n\n---\nGenerated: {datetime.now().isoformat()}"
    return doc


def _send_email(to: list[str], subject: str, body: str) -> str:
    api_key = os.getenv("RESEND_API_KEY")
    recipients = ", ".join(to)
    if not api_key:
        return f"[MOCK] Email sent to {recipients}\nSubject: {subject}\nBody: {body[:100]}..."
    import resend
    resend.api_key = api_key
    r = resend.Emails.send({
        "from": "AWF <onboarding@resend.dev>",
        "to": to,
        "subject": subject,
        "text": body,
    })
    return f"Email sent to {recipients} (Resend ID: {r.get('id', 'unknown')})"


def _send_slack(channel: str, message: str) -> str:
    webhook_url = os.getenv("SLACK_WEBHOOK_URL")
    if not webhook_url:
        return f"[MOCK] Slack message posted to #{channel}\n{message}"
    import json as _json
    import urllib.request as _request
    payload = _json.dumps({"channel": f"#{channel}", "text": message}).encode()
    req = _request.Request(
        webhook_url, data=payload,
        headers={"Content-Type": "application/json"},
    )
    with _request.urlopen(req, timeout=10) as resp:
        return f"Slack message posted to #{channel} (status: {resp.status})"


def _read_file(path: str) -> str:
    try:
        with open(path) as f:
            return f.read()
    except Exception as e:
        return f"Error reading file: {e}"


def _write_file(path: str, content: str) -> str:
    try:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        with open(path, "w") as f:
            f.write(content)
        return f"Written to {path} ({len(content)} bytes)"
    except Exception as e:
        return f"Error writing file: {e}"


def _transform_data(operation: str, data: list | str | dict = "", field: str = "") -> str:
    if isinstance(data, str):
        if operation == "summarize":
            return data[:500]
        return data
    if isinstance(data, dict):
        data = [data]
    if not isinstance(data, list):
        data = [data]
    if operation == "count":
        return str(len(data))
    elif operation == "extract":
        return json.dumps([d.get(field) for d in data if isinstance(d, dict) and field in d])
    elif operation == "summarize":
        return f"Dataset with {len(data)} records, fields: {list(data[0].keys()) if data else 'empty'}"
    return json.dumps(data)


def register_builtin_tools(registry: ToolRegistry):
    registry.register("echo", _echo, "Echo back the input parameters (for testing)")
    registry.register("web_search", _web_search, "Search the web for current information",
                      parameters={
                          "type": "object",
                          "properties": {
                              "query": {"type": "string", "description": "Search query"}
                          },
                          "required": ["query"],
                      })
    registry.register("generate_document", _generate_document, "Generate a document with given content",
                      parameters={
                          "type": "object",
                          "properties": {
                              "template": {"type": "string", "description": "Document template name"},
                              "title": {"type": "string", "description": "Document title"},
                              "content": {"type": "string", "description": "Document content in markdown"},
                              "format": {"type": "string", "description": "Output format: markdown, html, pptx"},
                          },
                      })
    registry.register("send_email", _send_email, "Send an email to one or more recipients",
                      parameters={
                          "type": "object",
                          "properties": {
                              "to": {"type": "array", "items": {"type": "string"}, "description": "Email recipients"},
                              "subject": {"type": "string", "description": "Email subject"},
                              "body": {"type": "string", "description": "Email body text"},
                          },
                          "required": ["to", "subject", "body"],
                      })
    registry.register("send_slack", _send_slack, "Post a message to a Slack channel",
                      parameters={
                          "type": "object",
                          "properties": {
                              "channel": {"type": "string", "description": "Slack channel name"},
                              "message": {"type": "string", "description": "Message content"},
                          },
                          "required": ["channel", "message"],
                      })
    registry.register("read_file", _read_file, "Read contents of a file",
                      parameters={
                          "type": "object",
                          "properties": {
                              "path": {"type": "string", "description": "File path"},
                          },
                          "required": ["path"],
                      })
    registry.register("write_file", _write_file, "Write content to a file",
                      parameters={
                          "type": "object",
                          "properties": {
                              "path": {"type": "string", "description": "File path"},
                              "content": {"type": "string", "description": "Content to write"},
                          },
                          "required": ["path", "content"],
                      })
    registry.register("transform_data", _transform_data, "Transform or analyze structured data",
                      parameters={
                          "type": "object",
                          "properties": {
                              "operation": {"type": "string", "description": "Operation: count, extract, summarize, filter"},
                              "data": {"type": "array", "items": {"type": "object"}, "description": "Array of data records"},
                              "field": {"type": "string", "description": "Field name for extraction"},
                          },
                          "required": ["operation", "data"],
                      })
