#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env"

if [[ -f "${ENV_FILE}" ]]; then
  echo ".env already exists at ${ENV_FILE}"
  exit 0
fi

gen_secret() {
  openssl rand -hex 24
}

cat > "${ENV_FILE}" <<EOF
SPRING_PROFILES_ACTIVE=local
POSTGRES_PASSWORD=$(gen_secret)
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_DB=citypulse
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_USE_SSL=false
JWT_SECRET=$(gen_secret)
AI_SERVICE_URL=http://localhost:8000
PUBLIC_UPLOAD_URL=/uploads
VITE_API_BASE_URL=
VITE_GOOGLE_MAPS_API_KEY=
YOLO_MODEL_PATH=
GNEWS_API_KEY=
EOF

echo "Generated ${ENV_FILE} with random JWT_SECRET and POSTGRES_PASSWORD."
