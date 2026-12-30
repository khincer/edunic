# Runtime dependency and security evidence

30 December 2026 · Baseline `75c471d57f6ec336de865e662820348521a3bb8e`

[Audit and release decisions](../deployment/runtime-security-audit.md) · [Previous Cloudflare feasibility checks](README.md)

## Dependency checks

Run the root npm commands in the isolated audit worktree. The workstation was Windows with Node 24.22.1 and npm 12.0.2. The lockfile SHA-256 was `843459719955a934ee4a52e77976a92474d3c5213fed1a49d1001a9af7818ee0`.

```powershell
npm.cmd ci --offline --no-audit --no-fund
npm.cmd ls --omit=dev --all
npm.cmd ls --omit=dev find-my-way fast-uri ajv immutable nanoid source-map-js baseline-browser-mapping semver sharp
npm.cmd explain ws
npm.cmd explain pg-connection-string
npm.cmd audit --offline --omit=dev --json
npm.cmd audit --omit=dev --json --registry=https://registry.npmjs.org --fetch-retries=0 --fetch-timeout=18000
npm.cmd audit --json --registry=https://registry.npmjs.org --fetch-retries=0 --fetch-timeout=18000
Get-FileHash -Algorithm SHA256 package-lock.json
```

- The offline clean install added **1,511 packages**. npm 12 reported ten blocked lifecycle scripts, including esbuild, Nx and Sharp. The test targets below used the installed cache successfully where recorded. Verify clean Linux binary initialization and an explicit lifecycle-script policy in CI.
- The production npm tree showed all **15 direct dependencies** and zero tree problems. The targeted `npm ls` showed Fastify → Ajv/fast-json-stringify → fast-uri, BullMQ → semver, and Next → Sass/PostCSS/Sharp and their children. `npm explain ws` resolved the observed ws copy through development tooling.
- The production registry scan exited 1 due to findings. It returned **13 affected package entries** (1 critical, 9 high, 3 moderate). The full report had **97** (7 critical, 30 high, 58 moderate, 2 low). Package entries include effects propagated from vulnerable transitives. Official maintainer checks confirmed additional advisory coverage gaps, so neither the dependency tree nor npm finding counts establish runtime exposure. The offline audit's empty result has no advisory value.
- File hygiene was checked by tracked names and ignore rules alone. No tracked `.env*`, `.npmrc`, `.key` or `.pem` names were found in this checkout. The audit inventory covers the pinned lock and public npm metadata. Deployment artifacts and hosted package inventories remain unverified.

Reproduce the lock summary with this Node script from the repository root:

```powershell
@'
const lock = require('./package-lock.json');
const packages = Object.entries(lock.packages).filter(([path]) => path);
const runtime = packages.filter(([, meta]) => !meta.dev);
console.log({
  lockVersion: lock.lockfileVersion,
  packagePaths: packages.length,
  runtimePaths: runtime.length,
  pathsWithIntegrity: packages.filter(([, meta]) => meta.integrity).length,
  runtimePathsWithIntegrity: runtime.filter(([, meta]) => meta.integrity).length,
});
for (const [name, requested] of Object.entries(lock.packages[''].dependencies)) {
  const version = lock.packages['node_modules/' + name]?.version;
  console.log(name, requested, version);
}
'@ | node
```

## Synthetic test fixtures

Run the tests only against fresh disposable PostgreSQL and Redis instances. These commands use cached Kiri images, loopback ports and fixture credentials. The PostgreSQL fixture was 17.11 Alpine, with TLS off and an initialization superuser. Redis was 7.4.12. These tests give application behavior evidence, while production certificate verification and database grants require independent checks. Confirm the container names and ports are free before starting. The committed negative-path fixtures also assume there is no listener on loopback ports 1 and 6399.

```powershell
kiri engine status
# Start Kiri if required.
kiri engine start
kiri run --pull=never --rm --detach --name edunic-runtime-audit-pg --publish 127.0.0.1:55434:5432 --env POSTGRES_USER=edunic_audit --env POSTGRES_PASSWORD=edunic_audit_local_only --env POSTGRES_DB=edunic_audit 'postgres@sha256:e5d2edd28b1f8d40a0a6c0c9cdc545b19b56a0d5d88f94bc11a97d970d4700d0'
kiri run --pull=never --rm --detach --name edunic-runtime-audit-redis --publish 127.0.0.1:56381:6379 'redis@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe'
kiri exec edunic-runtime-audit-pg pg_isready -U edunic_audit -d edunic_audit
kiri exec edunic-runtime-audit-redis redis-cli ping

$env:DATABASE_URL='postgres://edunic_audit:edunic_audit_local_only@127.0.0.1:55434/edunic_audit'
$env:REDIS_URL='redis://127.0.0.1:56381'
$env:IDEMPOTENCY_REDIS_URL=$env:REDIS_URL
$env:JWT_SECRET='synthetic-audit-test-only'
$env:RESEND_API_KEY='re_synthetic_never_send'
$env:EMAIL_FROM_ADDRESS='no-reply@edunic.test'
$env:EMAIL_REPLY_TO='support@edunic.test'
$env:TZ='UTC'
$env:NODE_ENV='test'
$env:NX_DAEMON='false'
$env:NX_ISOLATE_PLUGINS='false'
$env:NX_NO_CLOUD='true'
$env:NEXT_TELEMETRY_DISABLED='1'

npm.cmd run db:migrate
npm.cmd exec --offline -- nx show projects --json
$env:EVENT_BUS_BACKEND='memory'
node node_modules/nx/bin/nx.js run api:test --skip-nx-cache --runInBand --silent '--testPathPatterns=(auth-flow|auth-rbac|admin-role-group|academic-read-scoping|teacher-scoping|student-read-scoping|enrollments|guardians|workflows-scoping|reports-ownership|reports-export-csv|health|logging|error-handler|idempotency|env|create-db|outbox-atomicity|outbox-publisher|payments|email-transport)'
node node_modules/nx/bin/nx.js run api:test --skip-nx-cache --runInBand --silent '--testPathPatterns=(audit-logs|auth-flow|validation.spec|parent-feed|email-deliveries.repository)'
$env:EVENT_BUS_BACKEND='redis'
node node_modules/nx/bin/nx.js run worker:test --skip-nx-cache --runInBand --silent
# Use the checked-in Jest configuration directly if the Nx worker target fails.
if ($LASTEXITCODE -ne 0) { node node_modules/jest/bin/jest.js --config apps/edunic-worker/jest.config.cjs --runInBand --silent }

kiri stop edunic-runtime-audit-redis edunic-runtime-audit-pg
```

Run the suites sequentially because they share the disposable database and Redis. The API used the in-memory event bus for regular tests and exercised Redis for idempotency/readiness. The worker uses Redis Streams and BullMQ with the existing fake email transport. All application test data was synthetic. The Windows `npm.cmd exec` wrapper split the pipe characters in the Jest filter before Nx started, so the successful API commands invoke the workspace's own Nx entry point through Node.

| Check | Result and meaning |
|---|---|
| Root migrations | Passed on disposable PostgreSQL. This did not exercise production authorization grants or hosted migration parity. |
| Nx project graph | Resolved `worker`, `api`, `edunic-fe`, `edunic-docs` and `db`. |
| Focused API Nx run | **208 tests across 27 suites passed**. Includes authentication/RBAC, academic and report ownership, enrollments and guardians, health, error and logging behavior, concurrent idempotency, payments and outbox. |
| Complementary API Nx run | **18 tests across five suites passed**. Includes auditing, route validation, parent feed and persisted email delivery metadata. The two API selections overlap on `auth-flow`; counts are separate runs. |
| Worker checks | **51 tests across five suites passed** through Nx on rerun, covering Redis Streams, BullMQ, email claims and idempotency, and the fake mail transport. The first filtered invocation exited 1 without retaining the underlying error. The rerun captured the full summary and exited 0. |
| Worker runtime and static frontend | Reused the prior [feasibility evidence](README.md). No repeated Cloudflare probes or hosted checks were needed for this decision. |

These suites characterize the current behavior, including continued mutation during idempotency-store failure and public `/health/db` error reporting. Passing suites do not close the review findings for replay authorization, recipient eligibility, enrollment mutations, data minimization, rate limits behind a proxy, TLS, or cross-school boundaries. The audit did not run vulnerability reproductions or load/abuse probes. The previous full Fastify Worker and default PDF failures are still open. A clean Linux build and artifact-level inventories remain with CI stabilization.
