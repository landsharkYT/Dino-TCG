#!/bin/sh
set -eu
mkdir -p .data/art
# Schema changes and account enrollment run through the reviewed deployment operation.
exec pnpm start
