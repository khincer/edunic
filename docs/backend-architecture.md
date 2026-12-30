# Backend map | main 7a116a2

## Request and access flow

The Next.js client calls Fastify over HTTP. apps/edunic-api/src/main.ts starts the server. [Route registration](../apps/edunic-api/src/routes/index.ts) supplies the prefixes. Routes validate inputs, call domain services and use repositories for Drizzle access to PostgreSQL. Inspect module schemas alongside handlers. Verify generated OpenAPI against handlers before relying on examples.

POST /auth/login checks email and password with scrypt. The JWT identifies the user by sub. The [authentication plugin](../apps/edunic-api/src/plugins/auth.plugin.ts) resolves current local access. [Administrative roles](../libs/domain/src/authorization/roles.ts) map to the admin audience. [AccessService](../libs/domain/src/authorization/application/access.service.ts) checks teacher and family links. Verify each caller, especially enrollment writes and message recipient selection. A hidden button never authorizes an action.

| Area | Registered API | Scope |
|---|---|---|
| School settings | GET and PATCH /school-profile | Administrative group. Single profile, no list or delete. |
| Flags | GET /feature-flags and PATCH /feature-flags/:featureKey | Authenticated read, administrative write |
| Extensions | GET and POST /extensions, PATCH /extensions/:extensionKey, PUT and DELETE /extensions/:extensionKey/config | Local administrative settings |
| Oversight | GET /audit-logs and /classrooms/activity | Administrative group |
| Reporting | GET /reports/history, /reports/export.csv and /reports/students/:studentId/academic-summary with optional /pdf suffix | History for staff. Check student scope on exports. |
| Tuition | GET and POST /payments, GET /payments/balances, GET and PATCH /payments/:paymentId, GET /payments/:paymentId/receipt | Administrative writes and balances. Parent reads require linked records. |

## Persistence and local operations

The institutions configuration row retains name, sender identity and reply-to. The repository selects the oldest row. Database conversion history and its irreversible steps are in the [runbook](migrations-runbook.md). Preserve enrollment, subject, guardian and classroom keys. Use bounded pagination and validate filter/sort fields per route. API idempotency currently depends on Redis and cannot replace durable financial uniqueness.

## Events and recovery

The API outbox publisher uses a process timer. The worker in [bootstrap.ts](../apps/edunic-worker/src/bootstrap.ts) consumes Redis Streams and creates BullMQ email work. Local notification processing and provider delivery are separate concerns. Preserve delivery claims and deduplication through retry. The [background proposal](deployment/background-processing.md) defines handover and recovery tests. The [Worker experiment](deployment/cloudflare-api.md) is pending.

The [prior architecture](history/backend-before-single-school.md) preserves historical plugin, event and delivery design notes. For current requirements use the [V1 specification](single-school-v1.md).
