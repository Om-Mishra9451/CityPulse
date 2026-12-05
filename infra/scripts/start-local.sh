#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

"${ROOT_DIR}/infra/scripts/generate-env.sh" >/dev/null

if [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env"
  set +a
fi

cleanup() {
  echo ""
  echo "Stopping CityPulse services..."
  kill "${AI_PID:-}" "${BE_PID:-}" "${FE_PID:-}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting AI Service on http://localhost:8000 ..."
"${ROOT_DIR}/ai-service/.venv/bin/uvicorn" --app-dir "${ROOT_DIR}/ai-service" main:app --port 8000 &
AI_PID=$!

echo "Starting Spring Boot Backend on http://localhost:8080 ..."
(cd "${ROOT_DIR}/backend" && mvn -q spring-boot:run) &
BE_PID=$!

echo "Starting Frontend on http://localhost:5173 ..."
(cd "${ROOT_DIR}/frontend" && npm run dev) &
FE_PID=$!

wait
