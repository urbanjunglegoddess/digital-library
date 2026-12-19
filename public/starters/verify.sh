#!/usr/bin/env bash
# Run from the root of a Node project with a lockfile.
set -euo pipefail
npm ci
npm run typecheck
npm test
npm run build
