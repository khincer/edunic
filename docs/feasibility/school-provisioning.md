# School provisioning verification

DevPulse `ca44a361-4c3c-45a1-b641-a66e7c00bae8` on `feat/school-provisioning`, based on `a0d27e04568f24f4b7ee8ab7646f714a0ac0c90a`. These local checks used Node 24.22.1, npm 12.0.2, PostgreSQL 17.11 and Redis 7.4.12. The four Kiri containers used the pinned CI images with `--pull=never`. API used loopback ports 55445 and 56395. Worker used 55446 and 56396. All records, credentials and mail transports were synthetic.

| Check | Command from the repository root | Final result |
|---|---|---|
| Locked install | `npm ci --offline --ignore-scripts --no-audit --no-fund` | 1,511 packages, exit 0 |
| Migrate and repeat | `npm run db:migrate` twice per fresh fixture | Both invocations passed on each database |
| Operator entry point | `npm run school:provision -- --new-credential FILE`, then `--apply FILE` twice with protected JSON stdin | All three exited 0. First apply reported provisioned, repeat reported already provisioned. Independent SQL counts were one school, one user, one director role and one matching owner link. |
| Focused regressions | `npm exec --offline -- jest --config apps/edunic-api/jest.config.cjs --runInBand --silent --runTestsByPath apps/edunic-api/test/integration/school-provisioning.spec.ts` | 8 passed, 0 failed |
| Full API | `npm exec --offline -- nx run api:test --runInBand --silent --skip-nx-cache` | 1,044 passed across 97 suites, 0 failed, 0 skipped |
| Full worker | `npm exec --offline -- nx run worker:test --runInBand --silent --skip-nx-cache` | 51 passed across 5 suites, 0 failed, 0 skipped |
| Lint and types | Nx `api:lint` and `edunic-fe:lint` with `--skip-nx-cache`; `tsc --noEmit -p` for `apps/edunic-api/tsconfig.typecheck.json` and `apps/edunic-fe/tsconfig.json` | All exited 0. API lint reported 15 existing warnings. Direct ESLint on the new CLI, service, repository and schema also passed. The API typecheck includes the CLI. |
| API bundle | `npm exec --offline -- nx run api:build --skip-nx-cache`, then `node --check dist/apps/api/main.cjs` | Both exited 0 |
| Static frontend | `npm exec --offline -- nx run edunic-fe:export --skip-nx-cache`, then `python tools/smoke-web.py export` | 28 routes, 37 referenced assets and missing-route 404 passed. The artifact guard checked 302 files totaling 3,651,329 bytes. |
| Standalone rollback | `npm run build:fe`, then `python tools/smoke-web.py standalone` | 28 routes, 37 referenced assets and missing-route 404 passed |

The focused CLI cases exercised identical and conflicting concurrent processes, stable IDs and hashes on repeat, rollback after a forced final-insert failure, retry after rollback, and direct rejection of a second profile. Two independently provisioned databases accepted their own director credentials through Edunic login and rejected each other's. Scratch upgrades preserved existing accounts and profile IDs, refused ambiguous pre-0017 data and kept the journal intact on refusal. The full API suite also covered all 18 migration steps up, down and up on an empty scratch database.

An intermediate full API run recorded 1,035 passed and 9 failed. Corrections isolated child process environments, updated the expected journal count and gave role checks one school fixture per test. The existing demo-bootstrap test also exceeded its five-second timeout on one run. The final full run passed with the original timeout and `npm_config_offline=true` for child commands. Earlier overlapping and interrupted runs were excluded from acceptance.

Use the [CI fixture environment](../../.github/workflows/railway-ci.yml) with the loopback ports above. On Windows use `npm.cmd` and `NX_ISOLATE_PLUGINS=false`. For the two frontend builds, `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` supplied response CSS with embedded font bytes from the CI base's cached Geist assets. This exercised the local layouts, bundles and HTTP paths offline. Hosted Linux CI and live font fetching remain unverified on this commit. Operational owner approval, deployment, sender verification, recovery and the separate demo-bootstrap guard retain their [installation gates](../deployment/school-provisioning.md).
