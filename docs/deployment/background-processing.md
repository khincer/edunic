# Background processing | Proposed migration

Current Redis Streams, BullMQ, API idempotency, health checks, the outbox timer and email claim sweeper remain active code paths. A successful queue publish alone cannot prove delivery.

## Durable protocol

1. In the business transaction persist the outbox event and required consumer obligations. Use a stable event, consumer and recipient key with a unique constraint. Persist events and ledger rows in the same transaction as the domain mutation. Use a durable database time source and pending-state indexes for due work. Keep recipient details in protected PostgreSQL. Send only opaque references, version and purpose.
2. A bounded scheduled dispatcher atomically claims due rows with an owner token, fencing generation and expiring lease. Cap batch, elapsed time and database statements. Record each attempt and the next due time. Store both publish and delivery state. Requeue incomplete due work even if the last publish succeeded or the broker no longer has the message.
3. The consumer verifies ownership, recipient eligibility and ordering for dependent events. Claim before side effects. Persist success before acknowledging. Duplicate claims read the durable outcome. Reject stale owners. Reuse provider idempotency keys and reconcile uncertain sends before retry. Resend retains keys for 24 hours. For an unresolved send beyond that window, quarantine and require audited reconciliation before any replay. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)
4. Persist retry count, sanitized reason and due time with capped exponential backoff and jitter. Defer quota failures until budget returns. Separate local notifications from mail. Isolate poison events in durable quarantine and the dead-letter queue. Require audited operator approval and preserve the same key on replay.
5. Cron reclaims expired leases and reconciles missing completions after queue or dead-letter expiry. Alert on oldest pending age, failed claims, backlog and quarantine growth. Never rely on exactly-once execution. Record schedule timestamps in UTC. Cloudflare Cron changes can take up to 15 minutes to propagate, so the database fence controls ownership during handover. [Cron behavior](https://developers.cloudflare.com/workers/configuration/cron-triggers/)

## Handover and rollback

Introduce additive ledger changes separately. Compare shadow results with all side effects disabled. Stop legacy publishing, drain or account for pending stream entries, delayed jobs and in-flight claims. Fence the old generation before switching a single owner per obligation. Roll back by fencing the new owner and reconciling ledger state before legacy resume. Retain Redis until HTTP idempotency and readiness replacements pass too.

Test concurrent consumers, duplicate and reordered messages, fresh consumer groups, crashes before publish and after send, provider timeouts, malformed events, quota exhaustion, lease expiry and outages exceeding 24 hours. Rebuild from the database with both queues empty. Use a fake mail provider. See [limits](quotas-and-costs.md).
