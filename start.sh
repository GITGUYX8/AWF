#!/usr/bin/env bash
set -e

echo "=== Starting AWF - Agentic Workflow Framework ==="

# Start backend
echo "[1/2] Starting Python backend (port 8000)..."
cd "$(dirname "$0")/core"
if [ ! -d .venv ]; then
    python3 -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt
fi
source .venv/bin/activate
python run.py &
BACKEND_PID=$!

# Start frontend
echo "[2/2] Starting Next.js frontend (port 3000)..."
cd "$(dirname "$0")/frontend"
if [ ! -d node_modules ]; then
    npm install
fi
npm run dev &
FRONTEND_PID=$!

echo ""
echo "  Backend:  http://localhost:8000"
echo "  Frontend: http://localhost:3000"
echo "  Health:   http://localhost:8000/health"
echo ""
echo "Press Ctrl+C to stop both services"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
