# Edunic Monorepo

One installation serves one school. Start with the [V1 specification](docs/single-school-v1.md), [roadmap](docs/roadmap.md) and [backend map](docs/backend-architecture.md). Cloudflare and Supabase are proposed targets. Current source includes a persistent Node worker (apps/edunic-worker), Redis Streams and BullMQ.

For role guides, open docs-site and run npm ci followed by npm start. Run npm run build there to check navigation.

This repository is an Nx monorepo. Dependencies are installed once at the workspace root, and each application is defined through `project.json` instead of nested package manifests.

## Applications

- `edunic-fe`
- `edunic-api`

`edunic-fe` is the single Next.js frontend. In local development it runs on port `3001` so the API can keep port `3000`. It owns:

- `http://localhost:3001/admin`
- `http://localhost:3001/teachers`
- `http://localhost:3001/students` and `http://localhost:3001/parents`

## Run apps

```sh
npx nx dev edunic-fe
```

You can also use the root npm shortcuts:

```sh
npm run dev:fe
npm run dev:web
```

## Build and lint

```sh
npx nx build edunic-fe

npx nx lint edunic-fe
```

## Workspace notes

- Keep dependencies in the root `package.json`.
- Avoid creating app-level `node_modules` folders.
- Use `npx nx show project <name>` to inspect targets for any project.

## Deployment

Read the [installation gates](docs/deployment/school-installation.md) and [transition plan](docs/deployment/railway-cutover-rollback.md). The following files describe legacy configuration. Live providers remain unverified.

- Railway staging setup: [docs/deployment/railway-staging.md](docs/deployment/railway-staging.md)
- Railway portfolio demo setup: [docs/deployment/railway-portfolio-demo.md](docs/deployment/railway-portfolio-demo.md)
- CI gate for staging deploys: `.github/workflows/railway-ci.yml`
