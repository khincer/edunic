# ADR 0003 | Recoverable background work

**Proposed transport change.** Continuous Redis consumers cannot depend on a Worker staying alive. PostgreSQL must retain each recoverable obligation. Queue messages carry references and bounded Cron runs repair gaps. Assume at-least-once delivery and require durable deduplication. Reject a queue-only design because even dead letters expire.

Keep Redis and BullMQ until the [failure and handover tests](../deployment/background-processing.md) pass. Budget for reconciliation, quarantine review and database growth.
