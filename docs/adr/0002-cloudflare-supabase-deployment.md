# ADR 0002 | Cloudflare and Supabase

**Selected direction with a blocked API runtime gate.** Minimize fixed costs without changing identity or SQL semantics. Prefer [static export](../deployment/cloudflare-frontend.md). Test [Fastify on Workers](../deployment/cloudflare-api.md) with Drizzle through uncached Hyperdrive to [dedicated Supabase PostgreSQL](../deployment/supabase-postgresql.md). Keep Edunic auth. The [feasibility review](../deployment/cloudflare-supabase-feasibility.md) proved local static export and the raw Node HTTP bridge. The tested Fastify startup paths failed. Retain the Node API while testing a supported path to parity. Reject Appwrite PostgreSQL, TablesDB and direct browser database access.

Appwrite Sites is a development fallback. An always-on runtime requires a separate decision if hard limits prevent parity. Reassess after CPU and memory measurements or changes to [pricing](../deployment/quotas-and-costs.md).
