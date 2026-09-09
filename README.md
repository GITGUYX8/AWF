# AWF — Agentic Workflow Framework

Describe a workflow in plain English. AI designs it, you approve it, it runs.

AWF turns natural-language descriptions into executable multi-step workflows. An **Architect Agent** (LLM-powered) drafts the plan — steps, dependencies, tool calls, approval gates — and an **Executor Agent** runs it with **human-in-the-loop approvals** and live progress.

## Screenshots

### 1. Describe your workflow

Type what you want in plain language — triggers, data sources, and approval rules included. One-click example chips, character count, and `Ctrl + Enter` to design.

![AWF Studio prompt composer — natural-language workflow description with example chips](imgs/prompt_div.png)

### 2. Review the plan as a canvas

The Architect renders your workflow as an interactive DAG: tool steps, branches, and approval gates wired with dependencies. Pan/zoom, minimap, horizontal or vertical layout, and a live status legend (pending / running / completed / approval / failed).

![AWF Studio canvas — auto-generated workflow DAG with approval gate](imgs/workflow.png)

### 3. Execute with human-in-the-loop

Run the workflow and watch each step complete in the timeline with expandable results. When the plan hits an approval gate, execution pauses until you **Approve** or **Reject** — then it resumes automatically.

![AWF Studio execution timeline — step results and human approval gate](imgs/approval.png)

## How It Works

1. **Design** — Your prompt goes to the Architect Agent, which returns a DAG of typed steps (`tool_call`, `approval`, `condition`, …) with `depends_on` wiring.
2. **Review** — Inspect the canvas or step list. Click any step to see its tool input, approval config, and result payload in the inspector.
3. **Execute** — Hit **Execute**. Step events stream over SSE: live node status on the canvas, entries in the execution log, and approval prompts that pause the run until you decide.

## Features

- **Natural-language to workflow** — no YAML, no node wiring by hand
- **Interactive canvas** — auto-layout DAG (React Flow + dagre), status rings, per-type icons, minimap
- **Human-in-the-loop approvals** — inline Approve/Reject on canvas and timeline, resumable runs
- **Live execution** — SSE event stream drives node states, progress bar, and filterable log panel
- **Step inspector** — tool inputs, approval messages, and JSON results per step
- **Run history** — reload past workflows with their logs
- **8 built-in tools** — echo, file I/O, HTTP, data transforms, document generation, Slack, email, and more

## Documentation

- **`AWF-ARCHITECTURE.md`** — Full technical architecture, tech stack, system design (Mermaid diagrams), CEDX Systems comparison, competitive analysis, and suggested improvements.

## Architecture

```
┌──────────────────────────────────────────────────┐
│              Next.js Frontend (Port 3000)         │
│  Prompt Composer → Canvas / Step List → Live Log │
└────────────────────────┬─────────────────────────┘
                         │ HTTP + SSE
┌────────────────────────▼─────────────────────────┐
│            Python Backend (Port 8000)              │
│  ┌──────────┐  ┌──────────────┐  ┌────────────┐  │
│  │Architect │  │  Executor    │  │ Tool       │  │
│  │ Agent    │→ │  Agent       │→ │ Registry   │  │
│  │(LLM)     │  │             │  │(Adapters)  │  │
│  └──────────┘  └──────┬───────┘  └────────────┘  │
│                       │                           │
│              ┌────────▼────────┐                  │
│              │  SQLite Storage │                  │
│              └─────────────────┘                  │
└──────────────────────────────────────────────────┘
```

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- Groq API key (free at https://console.groq.com/keys)

### Setup

```bash
# 1. Set your API key
export GROQ_API_KEY=gsk_your_key_here

# 2. Start everything
./start.sh

# 3. Stop everything
./start.sh stop

# 4. Check status
./start.sh status

# 5. Restart
./start.sh restart
```

Or run services separately:

```bash
# Backend (with hot-reload for development)
cd core && source .venv/bin/activate && pip install -r requirements.txt && python run.py --dev

# Backend (production mode)
cd core && source .venv/bin/activate && python run.py

# Frontend (in another terminal)
cd frontend && npm install && npm run dev
```

### Usage

1. Open http://localhost:3000
2. Type a workflow description in natural language
3. The Architect Agent designs a multi-step workflow
4. Review the workflow on the canvas, then click **Execute**
5. Approve/reject steps when human input is needed
6. View execution logs in real-time

## Example Prompts

- *"Send a welcome email to new user john@example.com with subject 'Welcome to our platform'"*
- *"Every Friday at 5pm, pull deal pipeline from CRM, create a PowerPoint summary, email partners for approval, then post to Slack"*
- *"Scrape the latest news about AI, generate a summary report, and email it to the team"*

## Project Structure

```
awf/
├── core/                # Python backend
│   ├── agents/          # Architect & Executor agents
│   ├── api/             # FastAPI routes
│   ├── models/          # Pydantic schemas
│   ├── storage/         # SQLite database layer
│   ├── tools/           # Tool registry & built-ins
│   ├── run.py           # Server entry point
│   └── requirements.txt
├── frontend/            # Next.js app
│   ├── src/
│   │   ├── app/         # Pages, layout & global styles
│   │   ├── components/  # PromptInput, WorkflowPreview, ExecutionLog
│   │   │   ├── canvas/  # WorkflowCanvas + AwfCanvasNode (React Flow)
│   │   │   └── ui/      # StatusPill, EmptyState, Toasts
│   │   └── lib/         # API client, canvas graph builder
│   └── package.json
├── imgs/                # README screenshots
├── start.sh             # Service manager: start/stop/restart/status
├── AWF-ARCHITECTURE.md  # Full technical architecture & roadmap
└── README.md
```

## Roadmap

| Phase | Features |
|-------|----------|
| ✅ Phase 0 | Core engine: Architect Agent, Executor Agent, SQLite, 8 built-in tools, FastAPI, Next.js UI |
| ✅ Phase 1 | Human-in-the-loop approvals, real-time logs, workflow DAG visualization |
| 🔜 Phase 2 | Document generation (PPTX/PDF), email/Slack integrations, file handling |
| 🔜 Phase 3 | Async task queue, error recovery, multi-tenant, template library |

## Cost (MVP)

| Item | Cost |
|------|------|
| Backend hosting | $0 (local or Railway free tier) |
| Frontend hosting | $0 (Vercel free tier) |
| Groq API (Llama 3.1 70B) | $0 (free tier) |
| Database | $0 (SQLite) |
| **Total** | **~$0/month** |
