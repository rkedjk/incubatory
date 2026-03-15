#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="${ROOT_DIR}/.venv"
FRONTEND_DIR="${ROOT_DIR}/frontend"
DATA_DIR="${ROOT_DIR}/data"
RUN_DIR="${ROOT_DIR}/.run"
DB_PATH="${DATA_DIR}/incubatory.sqlite3"

BACKEND_HOST="${BACKEND_HOST:-127.0.0.1}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_HOST="${FRONTEND_HOST:-127.0.0.1}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"

BACKEND_LOG="${RUN_DIR}/backend.log"
FRONTEND_LOG="${RUN_DIR}/frontend.log"

backend_pid=""
frontend_pid=""

require_cmd() {
  local cmd="$1"
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "Ошибка: не найдено обязательное приложение '${cmd}'." >&2
    exit 1
  fi
}

require_free_port() {
  local _host="$1"
  local port="$2"
  local label="$3"

  if lsof -tiTCP:"${port}" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Ошибка: порт ${port} уже занят, не могу запустить ${label}." >&2
    exit 1
  fi
}

cleanup() {
  local exit_code=$?
  if [[ -n "${frontend_pid}" ]] && kill -0 "${frontend_pid}" >/dev/null 2>&1; then
    kill "${frontend_pid}" >/dev/null 2>&1 || true
    wait "${frontend_pid}" 2>/dev/null || true
  fi
  if [[ -n "${backend_pid}" ]] && kill -0 "${backend_pid}" >/dev/null 2>&1; then
    kill "${backend_pid}" >/dev/null 2>&1 || true
    wait "${backend_pid}" 2>/dev/null || true
  fi
  exit "${exit_code}"
}

trap cleanup EXIT INT TERM

wait_for_backend() {
  local attempt=0
  local url="http://${BACKEND_HOST}:${BACKEND_PORT}/health"

  while (( attempt < 60 )); do
    if curl -fsS "${url}" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
    ((attempt+=1))
  done

  echo "Ошибка: backend не поднялся за разумное время. Лог: ${BACKEND_LOG}" >&2
  return 1
}

wait_for_frontend() {
  local attempt=0
  local url="http://${FRONTEND_HOST}:${FRONTEND_PORT}"

  while (( attempt < 60 )); do
    if curl -fsS "${url}" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
    ((attempt+=1))
  done

  echo "Ошибка: frontend не поднялся за разумное время. Лог: ${FRONTEND_LOG}" >&2
  return 1
}

print_banner() {
  cat <<EOF

Локальный контур запущен.
UI:  http://${FRONTEND_HOST}:${FRONTEND_PORT}
API: http://${BACKEND_HOST}:${BACKEND_PORT}
DB:  ${DB_PATH}

Логи:
- ${BACKEND_LOG}
- ${FRONTEND_LOG}

Остановка: Ctrl+C
EOF
}

require_cmd python3
require_cmd npm
require_cmd curl
require_cmd lsof

mkdir -p "${DATA_DIR}" "${RUN_DIR}"
touch "${DB_PATH}"

if [[ ! -x "${VENV_DIR}/bin/python" ]]; then
  echo "Создаю виртуальное окружение..."
  python3 -m venv "${VENV_DIR}"
fi

if [[ ! -x "${VENV_DIR}/bin/uvicorn" ]]; then
  echo "Устанавливаю backend-зависимости..."
  "${VENV_DIR}/bin/pip" install -e "${ROOT_DIR}[dev]"
fi

if [[ ! -x "${FRONTEND_DIR}/node_modules/.bin/vite" ]]; then
  echo "Устанавливаю frontend-зависимости..."
  (cd "${FRONTEND_DIR}" && npm ci)
fi

export INCUBATORY_DB_PATH="${DB_PATH}"
export VITE_BACKEND_ORIGIN="http://${BACKEND_HOST}:${BACKEND_PORT}"

require_free_port "${BACKEND_HOST}" "${BACKEND_PORT}" "backend"
require_free_port "${FRONTEND_HOST}" "${FRONTEND_PORT}" "frontend"

echo "Запускаю backend..."
(
  cd "${ROOT_DIR}"
  exec "${VENV_DIR}/bin/uvicorn" incubatory.main:app \
    --host "${BACKEND_HOST}" \
    --port "${BACKEND_PORT}"
) >"${BACKEND_LOG}" 2>&1 &
backend_pid=$!

wait_for_backend

echo "Запускаю frontend..."
(
  cd "${FRONTEND_DIR}"
  exec npm run dev -- --host "${FRONTEND_HOST}" --port "${FRONTEND_PORT}" --strictPort
) >"${FRONTEND_LOG}" 2>&1 &
frontend_pid=$!

wait_for_frontend

print_banner

wait "${backend_pid}" "${frontend_pid}"
