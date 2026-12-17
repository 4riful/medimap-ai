#!/usr/bin/env bash
# Starts the booking API, both websites and the symptom classifier for local development.
# Ctrl+C stops everything.
set -euo pipefail

root="$(cd "$(dirname "$0")" && pwd)"
classifier_dir="$root/../symptom_classifier"

# name:directory:port
services=(
  "backend:backend:4000"
  "patient site:frontend:5173"
  "staff site:admin-frontend:5174"
)
ports=(4000 5173 5174 8000)

# Free the ports left over from an earlier run
for port in "${ports[@]}"; do
  pids=$(lsof -ti tcp:"$port" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "Stopping process(es) $pids on port $port"
    kill $pids 2>/dev/null || true
    sleep 1
    pids=$(lsof -ti tcp:"$port" 2>/dev/null || true)
    [ -n "$pids" ] && kill -9 $pids 2>/dev/null || true
  fi
done

cleanup() {
  trap - INT TERM EXIT
  echo
  echo "Shutting down..."
  kill -- -$$ 2>/dev/null || true
}
trap cleanup INT TERM EXIT

if [ -d "$classifier_dir/models/clinicalbert_finetuned" ]; then
  (
    cd "$classifier_dir"
    py=python3
    [ -x venv/bin/python ] && py=venv/bin/python
    echo "Starting classifier at http://localhost:8000"
    PYTHONPATH=. "$py" -m uvicorn app:app --port 8000
  ) &
else
  echo "No trained model in $classifier_dir/models/clinicalbert_finetuned; skipping the classifier."
fi

for svc in "${services[@]}"; do
  IFS=":" read -r name dir port <<< "$svc"
  (
    cd "$root/$dir"
    echo "Starting $name at http://localhost:$port"
    # The backend reads PORT; the Vite sites take their port from vite.config.js
    PORT=$port npm run dev
  ) &
done

wait
