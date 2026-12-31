# Synthetic demo | Conditional hosted target

Use [local Kiri and Wrangler](../feasibility/README.md) while hosted compatibility is open. Keep a separate domain, database, tokens, queue, backup keys and a simulated email sink. Reject real records, external recipients, shared school bindings and automatic seeding of any hosted database.

Follow the [walkthrough](../demo-dashboard-walkthrough.md). Verify login, refresh, ownership denial, receipts, delayed notifications and restore. Confirm a paused database produces a visible unavailable state, and let the provider's inactivity policy operate normally. Edunic's $0 hosted target requires a Free-compatible API or an existing approved synthetic backend. Local scrypt interoperability passed, but hosted CPU and the Fastify startup gate are open. See [feasibility](cloudflare-supabase-feasibility.md) and [cost conditions](quotas-and-costs.md). An approved subscription or resource activation is a separate task.

## Local demo database

Use a disposable PostgreSQL server on your own machine. The demo accounts have published passwords, so never load them into a hosted database or one that belongs to a school.

1. Create an empty database whose name is `edunic_demo` or starts with `edunic_demo_`, for example `CREATE DATABASE edunic_demo;`.
2. Run the migrations with `DATABASE_URL`, then the seed with `EDUNIC_DEMO_DATABASE_URL`.

```sh
export DATABASE_URL=postgres://USER:PASSWORD@127.0.0.1:5432/edunic_demo
npm run db:migrate
export EDUNIC_DEMO_DATABASE_URL="$DATABASE_URL"
npm run db:seed
```

```powershell
$env:DATABASE_URL = 'postgres://USER:PASSWORD@127.0.0.1:5432/edunic_demo'
npm.cmd run db:migrate
$env:EDUNIC_DEMO_DATABASE_URL = $env:DATABASE_URL
npm.cmd run db:seed
```

Running the seed again adds no duplicates. `db:seed` and `db:reset` stop before any change when:

- `NODE_ENV` is `production`.
- `EDUNIC_DEMO_DATABASE_URL` is missing. They never fall back to `DATABASE_URL`.
- `DATABASE_URL` is set, in the shell or in `.env`, and differs from `EDUNIC_DEMO_DATABASE_URL`.
- The URL is not PostgreSQL, has no username, has query options, uses a host other than `127.0.0.1` or `[::1]`, or names another database.
- The database holds a school, user or student that the seed did not create, or its content cannot be checked. This includes records you added while trying the demo.

To start over, drop the demo database and repeat the steps. For a real school use [school provisioning](school-provisioning.md).
