#!/bin/sh
set -eu

mkdir -p .data/art

pnpm db:push
pnpm db:seed

if [ -n "${DESIGNER_PASSWORD:-}" ]; then
  pnpm db:create-user designer "$DESIGNER_PASSWORD"
fi

exec pnpm start