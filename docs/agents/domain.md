# Domain Docs

How engineering skills and AI agents should consume Mireva's domain documentation before exploring or editing code.

## Before exploring, read these

- **`docs/PLAN.md`** and the relevant volume in **`docs/plan/01..07`** — approved end-to-end roadmap, locked Decision Gates (DG-01..DG-18), and acceptance criteria.
- **`docs/STATUS.md`** — current handoff state (what is done, open, decided, and next), and **`docs/product/`** — problem statement, journeys, success criteria, gaps, research plan, and the December 2026 review.
- **`docs/DECISIONS.md`** — canonical Architecture Decision Records (`D-001`..`D-035+`). Read all ADRs touching the area you are working on.
- **`docs/SPEC.md`** and **`docs/BRIEF.md`** — product requirements, data model contracts, and Indonesian wedding domain semantics.
- **`GLOSSARY.md`** (at repo root) and **`docs/adr/`** — if created later by `/domain-modeling`, read them alongside `docs/DECISIONS.md`. If they do not exist yet, proceed silently without flagging their absence.

## File structure

Single-context repo:

```text
/
├── AGENTS.md
├── docs/
│   ├── BRIEF.md
│   ├── SPEC.md
│   ├── STATUS.md         ← handoff state
│   ├── product/          ← discovery docs
│   ├── DECISIONS.md      ← canonical ADR ledger (D-001..D-035+)
│   ├── PLAN.md           ← master roadmap index & Decision Gates
│   ├── plan/             ← 01..07 detailed engineering volumes
│   └── agents/           ← tracker, triage labels, domain & workflow rules
└── src/
```

## Non-negotiable domain invariants

1. **Brand single source of truth (`D-001`):** Only `src/config/brand.ts` holds `"Mireva"`. UI copy lives in `messages/id.json` with `{brand}`.
2. **Rupiah as integer (`D-010`, `D-030`):** Never use floats for money; enforce DB and `src/lib/limits.ts` upper bounds.
3. **Strict RLS & zero `anon` grants (`D-005`, `D-026`):** Every new migration revokes all from `public, anon, authenticated` and grants minimally to `authenticated`; service RPCs use thin `public` wrappers granted only to `service_role`; every new table ships with a pgTAP role-matrix test.
4. **Public repository hygiene:** Never commit secrets, server IPs, private hostnames, or real PII.
5. **Next.js 16.4.6 (`AGENTS.md`):** Always check `node_modules/next/dist/docs/` before writing Next.js code (`cacheComponents: true`, async `params`/`cookies`/`headers`, `src/proxy.ts`).

## Flag ADR conflicts

If your output contradicts an existing ADR in `docs/DECISIONS.md`, surface it explicitly rather than silently overriding:

> _Contradicts D-032 (OCI self-hosting), but worth reopening because…_
