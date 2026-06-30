# AWF - Agentic Workflow Framework

A production-grade platform that transforms natural language descriptions into executable multi-step workflows using AI agents.

AWF uses an **Architect Agent** (powered by LLM) to design workflows from prompts, and an **Executor Agent** to run them with human-in-the-loop approvals.

## Documentation

- **`AWF-ARCHITECTURE.md`** — Full technical architecture, tech stack, system design (Mermaid diagrams), CEDX Systems comparison, competitive analysis, and suggested improvements.

## Architecture

```
┌──────────────────────────────────────────────────┐
│              Next.js Frontend (Port 3000)         │
│  Prompt Input → Workflow Preview → Execution Log │
└────────────────────────┬─────────────────────────┘
                         │ HTTP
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
4. Review the workflow, then click **Execute**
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
│   │   ├── app/         # Pages & layout
│   │   ├── components/  # React components
│   │   └── lib/         # API client
│   └── package.json
├── start.sh             # Service manager: start/stop/restart/status
├── AWF-ARCHITECTURE.md  # Full technical architecture & roadmap
└── README.md
```

## Roadmap

| Phase | Features |
|-------|----------|
| ✅ Phase 0 | Core engine: Architect Agent, Executor Agent, SQLite, 8 built-in tools, FastAPI, Next.js UI |
| 🔜 Phase 1 | Human-in-the-loop approvals, real-time logs, workflow DAG visualization |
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
