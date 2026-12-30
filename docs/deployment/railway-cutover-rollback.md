# Railway retirement | No live authorization

The [staging](railway-staging.md) and [demo](railway-portfolio-demo.md) guides describe repository configurations. Start with the [local inventory](cloudflare-supabase-feasibility.md#current-provider-evidence) and have owners verify services before any changes. Confirm actual DNS, frontend, API, worker, database, Redis, sender, owners, release SHA and environment independently. Vercel demo hosting remains unverified. Railway retirement gives no authority to remove Vercel.

## Before switching

Keep existing manifests and deployments. Preserve provider-neutral CI checks and review the independent edunic-ci-kickoff worktree before integration. Require a clean install, type checks, lint, builds, synthetic database chain, temporary Redis compatibility, Worker runtime and queue failure tests, frontend route smoke and artifact review. Rehearse a full synthetic school year and [restore](backups-and-restore.md). Agree on thresholds, a rollback owner, a monitored window covering a normal school workload, and DNS TTL. Record the last working release, config references, one authorized writer and one production side-effect owner. Rehearse restoring the previous version and selecting the correct ledger generation.

## Separately authorized cutover

Freeze writes and side effects. Reconcile stream entries, jobs, outbox and ledger. Verify a fresh recoverable backup. Transfer one approved school only. Compare counts, balances, receipt sequences, roles and pending work before fencing the former owner and enabling the replacement. Route traffic gradually while retaining a single writer. Use read-only observations, then enable mutations only after the new school installation is confirmed. Monitor access errors, CPU, memory, query usage, connection failures, delivery duplication, queue age, capacity and cost.

## Abort and recover

Stop on lost writes, access failures, duplicate effects, integrity mismatch or breached thresholds. Before new writes, revert routing and exclusive ownership. After writes, pause both sides, preserve new state and reconcile all changed records, sequence values and delivery outcomes before reopening the previous system. Recheck authorization and balances.

Retire only after the agreed window, tested recovery, independent sign-off, preserved history, dependency review and explicit authorization. Confirm no residual DNS, jobs, webhooks, account billing or dependencies, archive the configuration and recovery references, and record an owner-approved retirement result. Verify Vercel independently.
