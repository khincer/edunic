# Reproduce the deployment feasibility checks

Run from the isolated `docs/cloudflare-supabase-feasibility` worktree. The application source and dependencies come from commit `d3df0ce1a7a572201ea90f114d9f36363a51cae6`. The fixtures use loopback only, disposable data and a fake browser API. The Wrangler configs exist for local emulation. They have no live bindings or route IDs. [Deployment decisions](../deployment/cloudflare-supabase-feasibility.md)

## Toolchain and setup

Measured on Windows with Node 24.22.1, npm 12.0.2, Wrangler 4.177.0, workerd 1.20261217.1, Playwright Core 1.66.1 and installed Chrome 159.0.8154.113. The app lockfile pins Next 16.2.4, Nx 22.6.5, Fastify 5.8.5, find-my-way 9.5.0, Pino 10.3.1, Avvio 9.2.0, pg 8.20.0, Drizzle 0.45.2, PDFKit 0.18.0, BullMQ 6.3.17 and ioredis 6.0.0.

```powershell
npm ci --no-audit --no-fund
npm install --prefix .feasibility-tools --no-audit --no-fund --no-save --package-lock=false wrangler@4.177.0 playwright-core@1.66.1

kiri engine status
# If the existing local engine is stopped
kiri engine start

kiri run --rm --detach --name edunic-feasibility-pg --publish 127.0.0.1:55432:5432 --env POSTGRES_USER=edunic_spike --env POSTGRES_PASSWORD=edunic_spike_local_only --env POSTGRES_DB=edunic_spike 'postgres@sha256:e5d2edd28b1f8d40a0a6c0c9cdc545b19b56a0d5d88f94bc11a97d970d4700d0'
kiri run --rm --detach --name edunic-feasibility-redis --publish 127.0.0.1:56379:6379 'redis@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe'
kiri exec edunic-feasibility-pg pg_isready -U edunic_spike -d edunic_spike

$env:DATABASE_URL='postgres://edunic_spike:edunic_spike_local_only@127.0.0.1:55432/edunic_spike'
$env:REDIS_URL='redis://127.0.0.1:56379'
$env:IDEMPOTENCY_REDIS_URL=$env:REDIS_URL
$env:JWT_SECRET='local-synthetic-only'
$env:RESEND_API_KEY='re_synthetic_never_send'
$env:TZ='UTC'
npm run db:migrate
Get-Content -Raw docs/feasibility/ledger.sql | kiri exec -i edunic-feasibility-pg psql -v ON_ERROR_STOP=1 -U edunic_spike -d edunic_spike
```

The pinned images are PostgreSQL 17.11 Alpine and Redis 7 Alpine. Use the actual destination PostgreSQL major for release migration and restore validation. The committed CI uses PostgreSQL 16.

## Static export and browser checks

```powershell
$env:NX_DAEMON='false'
$env:NX_ISOLATE_PLUGINS='false'
$env:NEXT_PUBLIC_API_URL='http://127.0.0.1:18781'
$env:NEXT_TELEMETRY_DISABLED='1'
npm run build:fe
./docs/feasibility/export.ps1
```

The committed Nx entry point reached `next build` and failed when `withNx` rebuilt the graph from the app directory. Inspecting the graph there showed `ProjectsWithNoNameError` for `docs-site`. Resolving the graph from the root found `worker`, `api`, `edunic-fe`, `edunic-docs` and `db`. The script runs the same pinned Next build directly from the repository root with a temporary `output: 'export'` setting. It restores the configuration, TypeScript config and generated Next type stub byte for byte. The real Google fonts fetched successfully during compilation. Retest the normal Nx command in CI and pin reproducible font inputs if network availability proves unreliable.

Run each Wrangler command from `docs/feasibility` in its own PowerShell session. Set `WRANGLER_SEND_METRICS=false` in each terminal. All service invocations use `--local`.

```powershell
cd docs/feasibility
$env:WRANGLER_SEND_METRICS='false'
& ../../.feasibility-tools/node_modules/.bin/wrangler.cmd dev --local --ip 127.0.0.1 --port 18780 --config wrangler.assets.jsonc
```

From the root, optionally set `EDUNIC_TEST_BROWSER` to an installed Chromium executable, then run `node docs/feasibility/navigation.mjs`. Browser requests to the test API are intercepted, fixture data is generated in memory and any other origins are blocked. The check passed for:

- 28 application HTML routes with query strings and a dedicated 404. Next emitted 30 static pages including framework/404 outputs. The export produced 312 files with a largest file of 1,752,723 bytes. A text scan checked common service credential names, database URLs and synthetic private identifiers.
- Direct entry at `/admin`, the static redirect to `/admin/dashboard` and the client guard to `/admin/login`. A direct fetch receives the Next redirect shell containing the target, and the browser follows it.
- Next client navigation from the public landing page to teacher sign-in, browser Back, family sign-in and hard reload.
- Mock director sign-in, wrong-role rejection in admin sign-in, authenticated requests targeting only the Edunic API, session removal in another tab and an expired-session redirect. Browser downloads and role/record ownership against a deployed API remain acceptance gates. The native API suites cover protected report and receipt responses.

## Worker, PDF and durable delivery probes

From `docs/feasibility` in separate PowerShell sessions (repeat the telemetry setting):

```powershell
# Raw Node HTTP, hash, default PDF bundle, local Postgres binding and queue/Cron
& ../../.feasibility-tools/node_modules/.bin/wrangler.cmd dev --local --ip 127.0.0.1 --port 18781 --test-scheduled --config wrangler.jsonc
# Unmodified Fastify application composition
& ../../.feasibility-tools/node_modules/.bin/wrangler.cmd dev --local --ip 127.0.0.1 --port 18782 --config wrangler.full-api.jsonc
# Separate result for startup-phase Fastify readiness
& ../../.feasibility-tools/node_modules/.bin/wrangler.cmd dev --local --ip 127.0.0.1 --port 18783 --config wrangler.fastify-startup.jsonc
# PDFKit's standalone bundle replaces only its package entry point
& ../../.feasibility-tools/node_modules/.bin/wrangler.cmd dev --local --ip 127.0.0.1 --port 18784 --config wrangler.pdf-standalone.jsonc
# Minimal Fastify, lazy readiness without the app's logger
& ../../.feasibility-tools/node_modules/.bin/wrangler.cmd dev --local --ip 127.0.0.1 --port 18785 --config wrangler.fastify.jsonc
```

From the root:

```powershell
curl.exe -i http://127.0.0.1:18782/health
curl.exe -i http://127.0.0.1:18785/health
& ./node_modules/.bin/tsx.cmd docs/feasibility/probe.ts
```

The committed API Worker returned HTTP 500, with `pino.symbols` undefined during construction. The minimal Fastify app returned HTTP 500 with a plugin timeout after `find-my-way` needed `new Function` in the request phase. Ajv also reported a schema compilation failure. The startup-phase variant fails during workerd startup because Fastify readiness awaits a promise that does not resolve synchronously. Raw Node HTTP, including a response emitted in two writes, worked. Compatibility date `2026-12-17`.

The auth fixture uses unchanged production functions for synthetic hashes. Node defaults are `N=16384`, `r=8`, `p=1` and `maxmem=32 MiB`. The persisted encoding uses a 16-byte random salt represented as hex and a 64-byte derived key, verified via timing-safe equality. Worker and Node accepted each other's hashes and rejected the wrong password. Each row reports 15 serial observations from the first complete run, using the host monotonic clock. Percentiles use nearest rank. [Node scrypt defaults](https://nodejs.org/api/crypto.html#cryptoscryptsyncpassword-salt-keylen-options)

| Operation | Native p50/p95 wall ms | Worker loopback p50/p95 wall ms | Output |
|---|---:|---:|---|
| Create password hash | 47.9 / 53.7 | — | Original encoding |
| Verify password hash | 48.7 / 50.8 for one check | 88.8 / 95.7 for a correct and wrong password in one request | Cross-runtime verification |
| Receipt | 5.4 / 7.5 | 11.9 / 19.9 | 1 page, 1,697 native bytes / 1,707 Worker bytes |
| Grade summary, 12 subjects per term, four terms | 6.7 / 8.7 | 14.3 / 16.4 | 2 pages, 2,756 / 2,789 bytes |
| Grade stress fixture, 120 subjects per term, four terms | 24.4 / 29.4 | 39.7 / 44.4 | 10 pages, 10,933 / 11,215 bytes |

All three default Worker PDFs returned HTTP 500. The reference error came from the default Helvetica path in PDFKit. The standalone alias returned HTTP 200 for all three and passed signature, EOF, page count and attachment headers. The stress fixture is a probe size. Define the supported input ceiling with the school and check approved text, layout, and memory at concurrency. Local bundler JS files were about 1.56 MB for the dependency probe, 2.99 MB with the PDF alias and 4.46 MB for the complete app before failure. These are single generated files. Media and other module files require a full bundle inventory. Neither runtime timings nor these sizes establish hosted CPU, memory, upload validation or startup performance.

PostgreSQL returned the expected synthetic role and database via the local binding. A Drizzle transaction inserted and rolled back a fixture row. Manual scheduled dispatch from an empty broker raced two callers against a pending SQL row. The emulator delivered a single generation and the completed row was excluded from the next scheduling run. In a repeat, a second fixture row with a prior generation and an expired lease advanced from generation 4 to 5 and completed with the broker empty at setup. No live queue expiry, provider timeout, delivery or alert occurred. Complete those checks before replacing Redis.

## Existing Node behavior

The root migration command passed. Nx worker tests failed to construct the graph on this setup. Running the committed Jest configs directly against the disposable Kiri services passed **51 existing worker tests across 5 suites** and **61 selected API tests across 11 suites**. The worker tests inject fake mail. To repeat from the root with the same loopback environment:

```powershell
$env:EVENT_BUS_BACKEND='redis'
node node_modules/jest/bin/jest.js --config apps/edunic-worker/jest.config.cjs --runInBand
Remove-Item Env:EVENT_BUS_BACKEND
node node_modules/jest/bin/jest.js --config apps/edunic-api/jest.config.cjs --runInBand --silent --testPathPatterns='(auth-flow|auth-rbac|payments|reports-|outbox)'
```

Stop the local Wrangler sessions when done. To remove only the two disposable containers from this guide, run `kiri stop edunic-feasibility-redis edunic-feasibility-pg`. The worktree and tracked reproduction files remain available.
