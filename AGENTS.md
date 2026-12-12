<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Agent skills

### Issue tracker

Issues and roadmap tickets are tracked in GitHub Issues on `novandafadly/mireva` via `gh` CLI (with native blocking dependencies). See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) plus Mireva phase/area labels (`phase:g0`, `phase:1`, `area:*`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repo with `docs/STATUS.md` (current handoff state), `docs/PLAN.md`, `docs/plan/01..07`, `docs/DECISIONS.md` (ADRs `D-001`..`D-035+`), `docs/SPEC.md`, `docs/BRIEF.md`, and product discovery docs under `docs/product/` (`problem.md`, `journeys.md`, `success-criteria.md`, `gaps.md`, `research-plan.md`). See `docs/agents/domain.md`.

## Cross-platform AI workflow

Any AI platform (Antigravity, Claude Code, Codex, Cursor, etc.) resuming work on Mireva MUST follow `docs/agents/workflow.md`:

1. Read `docs/STATUS.md`, `docs/PLAN.md`, `docs/DECISIONS.md`, and relevant `docs/product/` docs, check `git log -n 10 --oneline`, and query unblocked `ready-for-agent` GitHub Issues.
2. Execute one ticket at a time using strict TDD (`red -> green -> refactor`), pgTAP for every new table/RLS change, and fresh verification (`pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`).
3. Make small, frequent commits referencing the GitHub issue (`#N`), push cleanly, and log verification evidence on the issue before closing it.
4. Never run `pnpm test:db` against production, never commit secrets/IPs/hostnames, and do not advance to the next phase without user gate approval.

