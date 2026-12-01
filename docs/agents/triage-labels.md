# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in `novandafadly/mireva`.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human action or verification    |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

## Phase & Area Labels

Additional labels used to filter Mireva roadmap tickets:

| Label           | Meaning                                                   |
| --------------- | --------------------------------------------------------- |
| `phase:g0`      | Gate G0: Foundation Lock (audit, hardening, CI, staging)  |
| `phase:1`       | Phase 1: MVP Completion (Stabilisasi & Modul 1.5–1.9)     |
| `area:infra`    | Infrastructure, Docker, Nginx, CI/CD, backup              |
| `area:security` | Security, RLS, rate limit, UU PDP                         |
| `area:db`       | Database migrations, SQL, pgTAP                           |
| `area:app`      | Next.js app, features, UI, unit/E2E tests                 |
