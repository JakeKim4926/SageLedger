# SageLedger

A dues ledger for small clubs: a Python CLI turns bank exports into a verified ledger, and a password-protected web app on Cloudflare Workers shows it to members.

![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB) ![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6) ![React 19](https://img.shields.io/badge/React-19-61DAFB) ![Hono](https://img.shields.io/badge/Hono-4-E36002) ![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020)

No public demo: the live service is password-protected. Details: [functional spec](docs/spec.md) (Korean).

## Overview

Clubs that collect dues through a shared KakaoBank account kept Excel ledgers by hand: matching deposits to members, splitting multi-month payments, and posting monthly summaries to the group chat. SageLedger automates that loop. It spans a Python ledger engine and CLI, a Hono API on Cloudflare Workers, and a React web app.

## Engineering Highlights

### Idempotent, self-checking ledger updates
Bank exports overlap and dues change over time, so duplicates are detected per deposit, not per cell, and re-imports do not fill a month twice. An update is saved and published only if the ledger balance matches the bank's.
[Code](SageLedger/ledger_compute.py) · [Tests](tests/test_ledger_compute.py) · [Balance-abort test](tests/test_pc_commands.py)

### Account-free access control at the edge
Sessions are signed cookies tied to the group's current password hash, so a password change logs everyone out. A per-IP Durable Object records each attempt before the password is checked, so concurrent guesses cannot exceed the limit.
[Middleware](web/src/server/middleware/index.ts) · [Rate limiter](web/src/durable-objects/LoginGuard.ts) · [Tests (Workers runtime)](web/test/api.test.ts)

### One data contract across Python and TypeScript
A single JSON Schema defines the data that Python writes and the web reads. The same example is validated in pytest and type-checked by `tsc`, and the Worker rejects unknown schema versions.
[Schema](contracts/bundle.schema.json) · [Python test](tests/test_contract.py) · [TS test](web/test/contract.test.ts)

## Architecture

```mermaid
flowchart LR
  Bank[Bank export] --> CLI[Admin CLI · Python]
  CLI <--> Ledger[(Local JSON ledger)]
  CLI -- upload token --> API[Worker API · Hono]
  CLI --> Chat[KakaoTalk desktop]
  API <--> KV[(Cloudflare KV)]
  API --> Guard[Login rate limiter · Durable Object]
  Web[React web app] -- signed cookie --> API
```

- **The PC computes, the web displays.** All ledger rules run on the admin's PC, and the Worker only serves one precomputed bundle per group, so key-value storage is enough.
- **One renderer for site and chat.** The monthly chat image is a headless-browser capture of the site's own React components, uploaded before its data bundle.

## Agentic Development

Built with Claude Code: **spec → design mockup → branch → reviewer subagent → pre-commit gate → `develop` → `main`.**

| Control | Level | Evidence |
|---|---|---|
| Block real member data, secrets and failing tests at commit | Enforced gate (local) | [Hook](.githooks/pre-commit), [privacy scan](scripts/check_private.py) |
| Schema-change procedure with contract tests | Instruction + automated check | [Procedure](.claude/skills/contract-change/SKILL.md) |
| Read-only reviewer with a security and ledger checklist | Instruction | [Reviewer](.claude/agents/reviewer.md) |
| Real-data regression after calculation changes | Manual, local only | [Skill](.claude/skills/ledger-regression/SKILL.md) |

The commit gate is local: the hook is enabled per clone, no CI runs on pull requests, and reviewer and regression runs rely on convention.

## Testing & Verification

- **Ledger rules and CLI failure paths** ([tests/](tests/))
- **API security:** auth, cross-group isolation, rate limiting, share timing ([web/test/](web/test/))
- **Data contract** on both sides
- **UI quality:** overflow, touch targets, accessibility, contrast ([QA script](web/scripts/qa.mjs))

```bash
uv run pytest
cd web
npm run check              # tsc + ESLint + Vitest in the Workers runtime
npm run qa                 # needs the dev server running and Microsoft Edge
```

## Getting Started

Requires Python 3.11 with [uv](https://docs.astral.sh/uv/) and Node.js 24. Tests and the local app use fake data only.

```bash
git config core.hooksPath .githooks
uv sync && uv run pytest

cd web && npm install
npm run dev:secrets        # local dev-only secrets
npm run dev                # http://localhost:5173
npm run dev:seed           # in another terminal: upload fake groups
```

The real monthly run (`sage.py`) also needs Windows, KakaoTalk desktop, Microsoft Edge, a bank export, and a local-only `.env` and `config/groups.yml` ([example](.env.example)).

## Limitations

- **Single writer on Windows:** the source of truth is one admin PC, and chat delivery drives the KakaoTalk window, so delivery is not confirmed.
- **Eventual consistency:** password hashes live in KV, so a password change, including the logout it triggers, can take up to 60 seconds to reach every region.
- **Migration in progress:** the Excel-era scripts (`app.py`, `pipeline.py`) remain and are not linted.

## Documentation & License

[Functional spec](docs/spec.md) · [Design](design/README.md) · [Agent instructions](CLAUDE.md) · [Web conventions](.claude/skills/web-conventions/SKILL.md)

The repository is public, but it has no license file, so no reuse license is granted.
