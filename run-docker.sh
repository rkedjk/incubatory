#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATA_DIR="${ROOT_DIR}/data"

mkdir -p "${DATA_DIR}"
touch "${DATA_DIR}/incubatory.sqlite3"

cd "${ROOT_DIR}"
docker compose up --build "$@"
