# Operational bootstrap protection verification

DevPulse `787cff1e-4154-472c-b2af-e9fe6d83caa5` on `fix/operational-bootstrap-guard`, based on `8dd98bf7746f9039207da4bb9191755f8cec8701`. Implementation commit: `bed7aeb8a4e21bb11771fbc34ec5e3305524a799`. Verified on 2026-12-31. This record is a later commit that changes no code.

## Result

- `POST /admin/bootstrap` is removed. No HTTP route runs migrations or seeds. The API bundle contains no reference to the route, the seed or its demo password.
- `db:seed` and `db:reset` require a [local demo database](../deployment/demo-environment.md#local-demo-database) named explicitly in `EDUNIC_DEMO_DATABASE_URL`.
- `railway.demo-api.json` runs migrations only.
- `school:provision` is unchanged.

## Environment

Node 24.22.1, npm 12.0.2, PostgreSQL 17.11 (`postgres:17.11-alpine`) and Redis 7.4.12 (`redis:7-alpine`). Two disposable Kiri containers started from cached images with `--pull=never`, on loopback ports 55447 and 56397. CI pins these services by digest; these runs used tags. All records, credentials and mail transports were synthetic.

No reinstall was needed after the interrupted session: `npm ls --depth=0 --offline` exited 0 and no install process was running.

Test variables matched [CI](../../.github/workflows/railway-ci.yml): `NODE_ENV=test`, `TZ=UTC` (API), `EVENT_BUS_BACKEND` `memory` for API and `redis` for worker, plus `NX_ISOLATE_PLUGINS=false` and `npm_config_offline=true`.

## Commands and results

| Check | Command from the repository root | Result |
|---|---|---|
| Migrate and repeat | `npm run db:migrate` twice on a recreated database, before each suite | All exit 0 |
| Full API | `npm exec --offline -- nx run api:test --runInBand --silent --skip-nx-cache` | 1,139 passed across 99 suites, 0 failed, 0 skipped |
| Full worker | `npm exec --offline -- nx run worker:test --runInBand --silent --skip-nx-cache` | 51 passed across 5 suites, 0 failed |
| Lint | Nx `api:lint` and `worker:lint` with `--skip-nx-cache` | Exit 0. API reported 15 warnings, 0 errors |
| Types | `npm exec --offline -- tsc --noEmit -p apps/edunic-api/tsconfig.typecheck.json` | Exit 0 |
| API bundle | `npm exec --offline -- nx run api:build --skip-nx-cache`, then `node --check dist/apps/api/main.cjs` | Both exit 0 |

The full API suite covers first-director provisioning, role paths and migration up, down and up. Its new cases cover refusal of the old route for anonymous, all five roles and forged input in test and production mode, and the real demo CLI against scratch databases.

The first full API run had 1,138 passed and 1 failed because the shell lacked `TZ=UTC`: a timestamp in `classroom-activity.spec.ts` was 6 hours off, the local offset. The same code passed with `TZ=UTC`.

The frontend was not changed, so its lint, types and builds were not run.

## Remaining release gates

1. Nothing is pushed, merged or deployed. A running deployment keeps `POST /admin/bootstrap` until it receives this change.
2. Hosted demo databases seeded by earlier deploys may still hold accounts with published passwords. Someone with access must remove them or retire the database.
3. A new hosted demo starts empty, and there is no supported way to load sample data into it. Restoring that needs a product decision.
4. Hosted Linux CI has not run on this commit.
5. `db:reset` probably cannot reset anything: its first step, `drizzle-kit drop`, works on migration files. Its success path was not run. Recreate the demo database instead.
6. The demo content check and the seed are not one transaction, so a record written between them is not detected.
7. The API suite depends on `TZ=UTC`. Whether a server in another time zone shifts stored times was not investigated.
8. The [installation gates](../deployment/school-provisioning.md) still apply: owner approval, deployment, sender verification, recovery and Worker compatibility.
