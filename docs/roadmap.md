# Edunic | V1 roadmap

DevPulse snapshot on 30 December 2026. Project 9e73f241-e960-472c-8fff-34fc56ce206d has five milestones and 24 tasks. Two are done, two in progress and twenty to do. IDs and statuses reflect the source at review. The acceptance column describes required evidence or follow-up. This replaces the April four-phase schedule and its rollout targets.

**Dependency order.** Approve the [specification](single-school-v1.md) first. Bring CI and runtime feasibility forward from 05 to inform 01. Provision safely before access tests. Complete security before realistic workflow trials. Prove durable processing before communication and financial recovery tests. Close 05 only after the full pilot and rollback rehearsal. Keep the dashboard and CI worktrees independent.

## 01 · Single-school architecture and provisioning

| DevPulse ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| 42bcea25-f768-4d73-8241-eb524edc3cf3 | Single-school conversion implemented in main | done | Preserve 0009–0015 as evidence of conversion. Provisioning remains separate. |
| 9a614aa7-9f7a-4f1b-93ec-a09a81fa5408 | P0 — Replace outdated SaaS specification and roadmap | in_progress | Reconcile both Word editions, ADRs, role guides and task IDs against main. |
| ca44a361-4c3c-45a1-b641-a66e7c00bae8 | P0 — Deterministic school and first-director provisioning | todo | Verify one school and first director across retries, concurrency and partial failure. |
| 787cff1e-4154-472c-b2af-e9fe6d83caa5 | P0 — Guard destructive demo and administrative bootstrap | todo | Block demo seeding and command execution in operational installations. |
| bcd783e0-6b8e-4450-9718-a3c388dc3bc9 | P0 — Plan Cloudflare + Supabase per-school deployment and Railway retirement | todo | [Local feasibility and provider inventory](deployment/cloudflare-supabase-feasibility.md). Fastify compatibility, hosted budgets, recovery and Railway ownership remain release gates. |

## 02 · Security, access and child-data protection

| DevPulse ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| c0f27a71-e865-4e59-938c-14acf1c6967c | P0 — Account lifecycle and session hardening | todo | Verify recovery, revocation, expiry and rate controls with unchanged scrypt strength. |
| 4ee0670e-763c-4f62-a97d-0a376661146b | P0 — Close recipient authorization in messaging | todo | Reject unrelated recipients and forged participant IDs on reads and sends. |
| c9ca4a34-10b8-446c-b124-ece96b555d04 | P0 — Finalize role capability matrix and access regression | todo | Exercise all five roles against protected pages, API actions and exports. |
| e605d6b0-de1b-4d07-98ee-aee256b3f5d4 | P0 — Minimize and protect audit trail and sensitive logs | todo | Redact secrets and child data in logs, queues, audits and CI output. |
| 5658fb37-f89c-48da-ae2d-af3a4453bdf3 | P0 — Repair enrollment authorization and historical data integrity | todo | Test list and record ownership, transfers and preservation of historical grades. |

## 03 · Academic operations and reporting

| DevPulse ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| 1c66abdc-cda8-4ae4-b88d-6576acc7f451 | Core academic and payment/reporting routes exist | done | Retain implementation evidence. Workflow acceptance remains open. |
| 9c7312c8-1ae0-4838-9e0e-6aeae54a82d9 | P0 — Confirm academic-cycle rules and safe promotion | todo | Approve calendar and grade rules. Repeat promotion without corrupting prior years. |
| e3e6549b-c1b0-478f-90c7-105b46a877fc | P0 — School-approved grade reports, promotion and official exports | todo | Compare PDFs, CSV and MINED outputs with approved examples and resource limits. |
| 75bd20ff-9c31-411f-a596-5195027bb3aa | P1 — Reconcile director dashboard and grades UI work | todo | Review the separate feature branch and protect uncommitted work before integration. |
| 8be085d6-34d4-4cfd-900a-daddbd74880c | P1 — Validate vital academic journeys across complete school year | todo | Rehearse enrollment, correction, transfer, repeat year and year close. |

## 04 · Communications, school billing and usability

| DevPulse ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| b972ec93-2fc6-4f35-8228-5afa67102341 | P0 — Durable outbox claims, delivery and recovery | todo | Prove atomic claims, fencing, replay and recovery after queue expiry before Redis exit. |
| e9276233-cff3-4a5f-8829-444c299d22a8 | P1 — Improve practical staff and family UX | todo | Exercise mobile, keyboard, low-bandwidth, refresh and error recovery paths. |
| e25c6c95-4e61-4d84-9d02-0b736889839a | P1 — School tuition/payment workflow acceptance | todo | Reconcile balances, concurrent receipts and reversals after recovery. |
| aedd64d2-7da8-492d-b885-76c86fdcdf25 | P1 — Verify notifications across real deployment topology | todo | Simulate quota limits and delivery failures. Keep in-app updates independent. |

## 05 · CI, deployment and pilot release gate

| DevPulse ID | Task | Status | Acceptance evidence |
|---|---|---|---|
| 8032ff17-21c9-431e-8bf2-9e0d2fd45b09 | P0 — Finish existing CI stabilization without duplicating work | in_progress | Review existing CI work first. Use the [runtime audit checks](feasibility/runtime-security-evidence.md) for clean install, role, transport, artifact and migration checks. |
| 7eb057d5-b92e-4d70-9e61-3a58772a716c | P0 — End-to-end pilot acceptance and release sign-off | todo | Require school sign-off, provider inventory and safe rollback before retirement. |
| 9f07ba84-eecd-4cff-8342-dca9e3611bbd | P0 — Runtime dependency/security validation | todo | [Local audit and deployment gates](deployment/runtime-security-audit.md). Prioritize dependency upgrades, enrollment writes, recipient authorization, idempotency and data protection. Hosted startup, CPU, memory, TLS and isolation still need evidence. |
| 03559077-92fa-4291-b69f-0ad3d0bfe387 | P0 — Verify restore, observability and safe upgrade | todo | Restore encrypted backups within agreed limits and rehearse independent upgrades. |
| aebea5cd-1cc6-4af0-b1ea-b1899a3f655a | P2 — Document deferred product features | todo | Record offline attendance, student access and integrations separately from exclusions. |
