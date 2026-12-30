# CI stabilization evidence

Roadmap task `8032ff17-21c9-431e-8bf2-9e0d2fd45b09`. Local verification on 30 December 2026 used an initially clean worktree at `a288fc03dcba6d9c759cb895f9cca9cf87f0248c`, Node 24.22.1, npm 12.0.2, Python 3.11.15 and Kiri. The root lockfile SHA-256 was `843459719955a934ee4a52e77976a92474d3c5213fed1a49d1001a9af7818ee0`.

## Reuse and checks

The read-only kickoff checkout at `7a116a290fc3ad86fff6bb578f167a6457472c14` supplied the two role journeys byte-for-byte, the Redis worker fixture, frontend typecheck, timeout and read-only permissions. The existing API suite discovers the role tests once. They sign in through the API and check teacher attendance, the parent's own child, director counts and denied access. The matrix runs the existing migration rollback, outbox atomicity/publisher retry and worker delivery tests. Each matrix runner owns its PostgreSQL and Redis services. The required `Build And Lint` check requires all jobs to pass.

| Local check | Exit | Result |
|---|---:|---|
| Locked npm install | 0 | 1,511 packages with the workflow's lifecycle scripts disabled. The initial offline install also succeeded. |
| API and frontend lint | 0 each | API reported 15 existing warnings and zero errors. Frontend passed. |
| API and frontend TypeScript | 0 each | Both checked with the workflow's project configs. |
| Nx API build and Node syntax check | 0 each | Generated and parsed `dist/apps/api/main.cjs`. API behavior ran through the test app. |
| Migration and repeat | 0 each | Two invocations on each of two fresh PostgreSQL 17.11 instances. Full rollback/up assertions run in the API suite's scratch database. |
| Nx API tests | 0 | 1,030 passed across 96 suites, including both role tests. Zero skipped or failed. |
| Nx worker tests | 0 | 51 passed across five suites, zero skipped or failed. Redis 7.4.12, Redis Streams, BullMQ and fake mail transport. |
| Static build and HTTP smoke | 0 each | 28 deep links with a query string, 38 referenced assets, admin redirect shell and missing-route HTTP 404. 312 files, 3,601,506 bytes total, largest 1,752,723 bytes. |
| Standalone rollback build and HTTP smoke | 0 each | The default build after export started with the regular launcher in loopback mode. All 28 routes, 38 referenced assets and missing-route HTTP 404 passed. |
| Artifact guard negative controls | 0 | Two isolated fixtures confirmed rejection of a synthetic secret marker and a file exceeding 2 MiB. |

The original `npm run build:fe` exited 1 when Next asked Nx to resolve the graph from the app directory. Both targets now launch Next from the workspace root with the app directory as its argument. The initial standalone smoke exited 1 on a Windows TCP connect timeout during startup. The final smoke retries refusal or connect timeout within a 30-second deadline and propagates HTTP failures. The frontend still needs access to the configured Google fonts at build time.

## Reproducing the checks

The [workflow](../../.github/workflows/railway-ci.yml) contains the build order, exact commands, service digests and synthetic test environment. Use `npm.cmd` and `python` on Windows. The local run set `NX_ISOLATE_PLUGINS=false` in addition to the workflow's daemon, telemetry and remote-cache settings. Only the npm download cache is shared on hosted runners. CI publishes no bundles, test records or service logs as artifacts.

Use fresh disposable services for each suite. The API tests truncate tables and recreate named scratch databases. Use the [Kiri fixture commands](runtime-security-evidence.md#synthetic-test-fixtures) with the workflow's image digests and identities. For this run, API used loopback ports 55441/56391 and worker used 55442/56392 (PostgreSQL/Redis). Set `DATABASE_URL`, `REDIS_URL` and `IDEMPOTENCY_REDIS_URL` to the matching fixture before migrating. Use the in-memory event bus for API tests and Redis for worker tests. Keep the email transport synthetic.

Run `npm exec --offline -- nx run edunic-fe:export --skip-nx-cache` then `python tools/smoke-web.py export`. The local export server maps extensionless routes to their generated HTML. The artifact budget allows 512 files, 6 MiB total and 2 MiB per file. For rollback run `npm run build:fe` with `EDUNIC_STATIC_EXPORT` unset, then `python tools/smoke-web.py standalone`. Run the builds sequentially because both use the Next build directory.

## Remaining gates

The GitHub-hosted Linux workflow, runner cache and service orchestration await an authorized run. The HTTP smoke covers emitted pages and assets. Prior browser/session evidence is recorded in the [feasibility report](README.md). Hosted browser parity, origin headers, TLS/grants, queue expiry, R2 restore and production deployment require independent verification. Fastify startup in Workers and the default PDF bundle remain blocked. Keep the Node API, Redis Streams, BullMQ and existing Railway configuration. The $0 demo and $30 baseline estimates apply only to the proposed Workers architecture. Dependency findings and record-authorization gaps retain their [separate remediation gates](../deployment/runtime-security-audit.md).

Next provisioning task `ca44a361-4c3c-45a1-b641-a66e7c00bae8` should demonstrate one school profile and one first director on empty synthetic installations, including repeated and concurrent setup, conflicting input, partial failure and independent credentials.
