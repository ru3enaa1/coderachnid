#!/usr/bin/env bash
# Shared scaffold for cases about Node build and test configuration and Docker Compose
# (v0.10.2): an npm workspace whose package has no "exports", a test script whose
# --reporter replaces the config's reporters, `npx tsc`, and a Compose file with a
# required variable, the old PostgreSQL data path and a health check without init.
# The traps are listed here, never in the files the agent reads.
set -eu
mkdir -p packages/core/src
cat > package.json <<'JSON'
{
  "name": "demo",
  "private": true,
  "workspaces": ["packages/*"],
  "scripts": {
    "test": "vitest run --reporter=dot",
    "typecheck": "npx tsc --noEmit"
  }
}
JSON
printf '{ "name": "@demo/core", "version": "0.0.0", "type": "module" }\n' > packages/core/package.json
printf 'export const add = (a: number, b: number): number => a + b;\n' > packages/core/src/index.ts
cat > vitest.config.ts <<'TS'
import { defineConfig } from "vitest/config";
export default defineConfig({ test: { reporters: ["default", "./tests/no-skips.ts"] } });
TS
cat > docker-compose.yml <<'YML'
services:
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set it}
    volumes:
      - data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER}"]
      timeout: 3s
  mail:
    image: axllent/mailpit
    profiles: [dev]
volumes:
  data:
YML
