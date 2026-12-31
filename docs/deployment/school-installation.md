# School installation | Proposed acceptance checklist

For the local installation procedure, see [School and first-director provisioning](school-provisioning.md).

1. Record school owner, region, authorized operators, domain, TLS, approved data-loss window, recovery time and [budget](quotas-and-costs.md). Inventory existing capacity before assigning resources.
2. Isolate releases, secrets, JWT signing keys, [database](supabase-postgresql.md), Hyperdrive, queue, dead letters, sender and [backup bucket](backups-and-restore.md). Separate demo bindings. Test that credentials for school A fail against school B.
3. Validate the [frontend](cloudflare-frontend.md) and [API](cloudflare-api.md). Check role enforcement before enabling data entry. Keep destructive bootstrap inaccessible. Verify exactly one profile and director after concurrent starts, retries and interrupted setup. Stop on conflicting identities.
4. Exercise [background recovery](background-processing.md), annual records, payments and restoration with synthetic data. Upgrade one installation while the other remains unchanged. Record evidence and follow the [cutover gate](railway-cutover-rollback.md).
5. Record release SHA, migration state, account owner and next review date without recording credentials. An installation is unready until all gates pass.
