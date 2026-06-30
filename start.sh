#!/usr/bin/env bash
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="/tmp/awf-server.pid"

usage() {
    echo "Usage: $0 {start|stop|restart|status}"
    echo ""
    echo "  start    Start backend + frontend (default)"
    echo "  stop     Stop all services"
    echo "  restart  Restart all services"
    echo "  status   Show running status"
    exit 0
}

stop_services() {
    if [ -f "$PID_FILE" ]; then
        read -r BACKEND_PID FRONTEND_PID < "$PID_FILE"
        kill "$BACKEND_PID" 2>/dev/null || true
        kill "$FRONTEND_PID" 2>/dev/null || true
        rm -f "$PID_FILE"
        echo "Services stopped."
    else
        # Cleanup any lingering processes
        pkill -f "uvicorn.*api.main" 2>/dev/null || true
        pkill -f "next.*dev" 2>/dev/null || true
        echo "No PID file found, cleaned up lingering processes."
    fi
}

status_services() {
    local BACKEND_RUNNING=false
    local FRONTEND_RUNNING=false

    if curl -s http://localhost:8000/health > /dev/null 2>&1; then
        BACKEND_RUNNING=true
    fi
    if curl -s http://localhost:3000 > /dev/null 2>&1; then
        FRONTEND_RUNNING=true
    fi

    echo "Backend  (:8000): $($BACKEND_RUNNING && echo 'RUNNING' || echo 'STOPPED')"
    echo "Frontend (:3000): $($FRONTEND_RUNNING && echo 'RUNNING' || echo 'STOPPED')"
}

start_services() {
    if curl -s http://localhost:8000/health > /dev/null 2>&1; then
        echo "Backend already running on :8000"
    else
        echo "[1/2] Starting Python backend (port 8000)..."
        if [ ! -d "$ROOT/core/.venv" ]; then
            echo "Creating virtual environment..."
            python3 -m venv "$ROOT/core/.venv"
            source "$ROOT/core/.venv/bin/activate"
            pip install -q -r "$ROOT/core/requirements.txt"
        fi
        source "$ROOT/core/.venv/bin/activate"
        nohup python "$ROOT/core/run.py" > /tmp/awf-server.log 2>&1 &
        BACKEND_PID=$!
        echo "  PID: $BACKEND_PID"

        # Wait for backend to be ready (up to 15s)
        for i in $(seq 1 15); do
            if curl -s http://localhost:8000/health > /dev/null 2>&1; then
                echo "  Backend ready after ${i}s"
                break
            fi
            if [ "$i" = 15 ]; then
                echo "  ERROR: Backend failed to start (check /tmp/awf-server.log)"
                kill "$BACKEND_PID" 2>/dev/null || true
                exit 1
            fi
            sleep 1
        done
    fi

    if curl -s http://localhost:3000 > /dev/null 2>&1; then
        echo "Frontend already running on :3000"
    else
        echo "[2/2] Starting Next.js frontend (port 3000)..."
        if [ ! -d "$ROOT/frontend/node_modules" ]; then
            echo "  Installing npm dependencies..."
            cd "$ROOT/frontend" && npm install --silent
        fi
        cd "$ROOT/frontend"
        nohup npm run dev > /tmp/awf-frontend.log 2>&1 &
        FRONTEND_PID=$!
        echo "  PID: $FRONTEND_PID"

        # Wait for frontend to be ready (up to 30s)
        for i in $(seq 1 30); do
            if curl -s http://localhost:3000 > /dev/null 2>&1; then
                echo "  Frontend ready after ${i}s"
                break
            fi
            if [ "$i" = 30 ]; then
                echo "  WARNING: Frontend may still be starting (check /tmp/awf-frontend.log)"
            fi
            sleep 1
        done
    fi

    # Save PIDs
    echo "$BACKEND_PID $FRONTEND_PID" > "$PID_FILE"

    echo ""
    echo "=== AWF is running ==="
    echo "  Backend:  http://localhost:8000  (health: http://localhost:8000/health)"
    echo "  Frontend: http://localhost:3000"
    echo "  Logs:     /tmp/awf-server.log, /tmp/awf-frontend.log"
    echo ""
    echo "Stop with: $0 stop"
}

case "${1:-start}" in
    start)   start_services ;;
    stop)    stop_services ;;
    restart) stop_services; sleep 1; start_services ;;
    status)  status_services ;;
    *)       usage ;;
esac
