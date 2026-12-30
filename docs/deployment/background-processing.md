# Background processing | Proposed migration

Current Redis Streams, BullMQ, API idempotency, health checks, the outbox timer and email claim sweeper remain active code paths. A successful queue publish alone cannot prove delivery.

## Durable protocol

1. In the business transaction persist the outbox event and required consumer obligations. Use a stable event, consumer and recipient key with a unique constraint. Keep recipient details in protected PostgreSQL. Send only opaque references, version and purpose.
2. A bounded scheduled dispatcher atomically claims due rows with an owner token, fencing generation and expiring lease. Cap batch, elapsed time and database statements. Record publish attempts. Recheck undelivered work even when previously published.
3. The consumer verifies ownership, recipient eligibility and ordering for dependent events. Claim before side effects. Persist success before acknowledging. Duplicate claims read the durable outcome. Reject stale owners. Reuse provider idempotency keys and reconcile uncertain sends before retry.
4. Persist retry count, sanitized reason and due time with capped exponential backoff and jitter. Defer quota failures until budget returns. Separate local notifications from mail. Isolate poison events in durable quarantine and the dead-letter queue. Require audited operator approval and preserve the same key on replay.
5. Cron reclaims expired leases and reconciles missing completions after queue or dead-letter expiry. Alert on oldest pending age, failed claims, backlog and quarantine growth. Never rely on exactly-once execution.

## Handover and rollback

Introduce additive ledger changes separately. Compare shadow results with all side effects disabled. Stop legacy publishing, drain or account for pending stream entries, delayed jobs and in-flight claims. Fence the old generation before switching a single owner per obligation. Roll back by fencing the new owner and reconciling ledger state before legacy resume. Retain Redis until HTTP idempotency and readiness replacements pass too.

Test concurrent consumers, duplicate and reordered messages, fresh consumer groups, crashes before publish and after send, provider timeouts, malformed events, quota exhaustion, lease expiry and outages exceeding 24 hours. Rebuild from the database with both queues empty. Use a fake mail provider. See [limits](quotas-and-costs.md).
