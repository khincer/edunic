# ADR 0001 | One school per installation

**Accepted product decision.** The old SaaS design mixed school selection with access checks. Each installation now has one local school profile, one onboarding process and an independent data, release and recovery boundary. Give it dedicated credentials, domain, database, work queues and backups. Authorize by current role and academic relationships. Never route a request by a client-supplied school ID.

The cost is separate provisioning and upgrades. A shared control plane, marketplace and platform billing are excluded. Local tuition and extensions remain. [Provisioning proof](../deployment/school-installation.md) is outstanding.
