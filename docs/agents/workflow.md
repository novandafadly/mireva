# Cross-Platform AI Development Workflow

This document ensures **any AI coding platform** (Antigravity, Claude Code, Codex, Cursor, etc.) and human contributor follows the exact same process on `novandafadly/mireva` without losing state between sessions.

## 1. Session Start Checklist (Every Platform)

1. Read `AGENTS.md`, `docs/STATUS.md` (current handoff state), `docs/PLAN.md`, and `docs/DECISIONS.md` (especially recent ADRs), plus the relevant `docs/product/` documents.
2. Run `git status` and `git log -n 10 --oneline` to inspect the latest committed state.
3. Query the active frontier on GitHub Issues (tickets labelled `ready-for-agent` with 0 open blockers):
   ```bash
   gh issue list --state open --label ready-for-agent --json number,title,labels,blockedBy \
     --jq '.[] | select(([.blockedBy.nodes[]? | select(.state == "OPEN")] | length) == 0) | "#\(.number) \(.title)"'
   ```
4. Pick **one** unblocked ticket, read its full body & comments (`gh issue view <n>`), and read the matching volume in `docs/plan/`.

## 2. Ticket Execution Loop (TDD + Verification + Frequent Commits)

1. **Confirm scope & test seams** from the issue acceptance criteria and `docs/plan/`.
2. **Red → Green → Refactor (TDD):**
   - Write the failing test first (Vitest unit/integration and/or pgTAP in `supabase/tests/`).
   - Run the test and confirm it fails for the right reason.
   - Implement the minimal code/migration to make it pass.
   - Refactor cleanly while keeping tests green.
3. **Two-stage review** (via subagent if supported, or self-review checklist):
   - Stage 1: **Spec compliance** against the GitHub issue + `docs/SPEC.md` + `docs/DECISIONS.md`.
   - Stage 2: **Code quality & security** (Next.js 16.4.6 rules in `node_modules/next/dist/docs/`, RLS matrix, no secrets/IPs, `messages/id.json`).
4. **Fresh verification before any completion claim:**
   - Run `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
   - For DB/SQL changes, run `pnpm test:db` against **local/CI Postgres only — NEVER production**.
5. **Small, frequent commits:**
   - Commit each logical slice with a conventional commit message referencing the issue (e.g. `feat(vendors): add vendors migration and pgTAP RLS matrix (#15)`).
   - Push to the working branch (or `main` when working directly on small verified slices) so work is never stranded in a single ephemeral VM/session.
6. **Close & document on GitHub:**
   - Post a concise comment on the GitHub issue listing: commit hashes, verification commands run and their results, and any follow-up notes or ADR updates.
   - Close the issue (`gh issue close <n>`).

## 3. Phase Gate Discipline

- Work **one phase at a time** (Gate G0 → Phase 1 → wait for user Gate G1 review → create Phase 2 tickets → ...).
- Do **not** create tickets for future phases or start the next phase before the user signs off on the current phase gate.
- Never run destructive commands or `pnpm test:db` against production.
- Record any new architectural decision in `docs/DECISIONS.md` (with user approval) and keep `docs/PLAN.md` status up to date.
