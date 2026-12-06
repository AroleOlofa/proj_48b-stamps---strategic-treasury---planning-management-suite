# STAMPS — Strategic Treasury & Planning Management Suite

## Overview

STAMPS is a planning and treasury tool that gives finance teams a single place to track cash and bank accounts, plan budgets and forecasts, and monitor financial performance against plan. It combines day-to-day treasury visibility (balances, transactions, cash flow) with forward-looking planning (budgets, scenarios, variance analysis).

## Architecture

Stack decisions (ADR):

| Concern | Decision |
| --- | --- |
| Web | React + Vite, styled with Tailwind CSS |
| API | Express (Node.js, TypeScript) |
| Database | PostgreSQL with Prisma |
| Unit/integration tests | Vitest |
| End-to-end tests | Playwright |
| Tooling | npm workspaces, ESLint (flat config), Prettier, shared `tsconfig.base.json` |

## Layout

```
apps/web         React + Vite frontend
apps/api         Express API
packages/shared  Shared types and utilities
```

## Getting started

Prerequisites: Node.js >= 20.11, npm, Docker.

```
cp .env.example .env
npm install
docker compose up   # placeholder: compose file to be added
```

## Scripts

| Script | Description |
| --- | --- |
| `npm run lint` | Lint the repo with ESLint (zero warnings allowed) |
| `npm run lint:fix` | Lint and auto-fix |
| `npm run format` | Format with Prettier |
| `npm run typecheck` | Type-check all workspaces |
| `npm test` | Run tests in all workspaces |
| `npm run build` | Build all workspaces |

## Environments

Configuration is provided via environment variables; see `.env.example` for the documented template. Never commit real secrets.

## Compliance constraints

- SOC 2 readiness: access control, change management and logging practices are designed with SOC 2 in mind.
- Data residency: data storage and processing must respect configured regional requirements.
- Audit logging: security-relevant and financial changes are recorded in an audit log.
- Exact-decimal money: monetary values use exact decimal types, never binary floating point.

## Contributing

- Use Conventional Commits (e.g. `feat: add cash position view`).
- Work on feature branches and open pull requests against `main`.
