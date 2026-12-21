#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
run() {
  if [ -n "${DATABASE_URL:-}" ]; then
    psql -X -v ON_ERROR_STOP=1 -d "$DATABASE_URL" -f "$1"
  else
    psql -X -v ON_ERROR_STOP=1 -f "$1"
  fi
}
run storage/bootstrap.sql
if [ "${1:-}" = "--test" ]; then
  run storage/test.sql
fi
