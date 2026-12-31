# Edunic | Single-school V1

This specification supersedes Technical Specifications 1.0. The implementation baseline is main at 7a116a2. The [roadmap](roadmap.md) tracks acceptance. A route in source proves implementation only. No hosting configuration, compliance claim or production readiness follows from its presence.

## 01 | Installation contract

One operational installation serves exactly one school. Give each school its own domain, TLS, release and rollback schedule, configuration, signing and service credentials, database, queue bindings, backup bucket and recovery keys. Onboard a second school by creating a separate installation. A shared provider account requires explicit access boundaries and capacity accounting.

No shared tenant control plane, school selector, cross-school routing, marketplace or platform subscription billing. A school may record tuition and issue receipts locally. Keep optional capabilities configurable for public and private schools. The public landing page offers role-specific sign-in. Academic and financial data require authorized API access.

The institutions table stores the local profile with name, sender identity and reply-to address. GET and PATCH /school-profile support administrative users. A profile ID identifies a record only. Migration 0017 enforces a single profile at the database level and preserves an empty pre-setup state. The [offline setup CLI](deployment/school-provisioning.md) creates the school and its first director together. The repository refuses ambiguous legacy data.

**Acceptance.** A clean installation must create one profile and one initial director through a controlled setup operation. Repeated and concurrent setup must preserve identity, reject conflicting input and recover safely from failure. Demonstrate independent upgrades and restore across two synthetic schools. Refuse ambiguous data and never combine real schools. Keep demo initialization unavailable in operational environments.

## 02 | Identity and child-data protection

Edunic owns login, JWT validation and authorization. POST /auth/login accepts email and password. The API resolves a current local role from user_roles. Each account has one role. Director, vice_director and subdirector share the administrative group. The admin audience and /admin paths remain valid. No separate deputy privilege split is approved.

Teachers work within assigned classrooms, subjects and enrollments. Parents read their linked children’s records and use permitted messaging and notification controls. Students are records. The students page points families to the parent portal. Student login remains deferred.

**Acceptance.** Test every read and write with an authorized user and an unrelated user, including forged record IDs, lists, downloads, historical enrollments and message recipients. Preserve historical grade and attendance links. Check password recovery, session expiry, revocation, cross-tab sign-out and rate controls. Preserve scrypt strength. Minimize personal data in audit, queue and error records. Enrollment and recipient authorization remain open release gates.

## 03 | School-year workflows

Keep students, guardians, teacher assignments, classrooms, subjects, topics, periods, enrollments and annual academic history linked. Validate enrollment dates and duplicates. Record daily attendance per enrollment. Grades use enrollmentId, subjectId, optional topicId and an integer score from 0 through 100. Keep assignments, exams, school events and family notifications scoped to the intended audience.

Treat the original four-bimestre calendar and passing threshold of 60 as proposed policy requiring school confirmation. Obtain dated approval for weighting, rounding, absence treatment, remediation, transfers, repeat years, promotion and locked periods. Preserve corrections with an attributable audit trail.

**Acceptance.** Run a synthetic academic year from intake through year close. Repeat promotion safely, verify prior years remain readable and compare averages and outcomes against school-approved examples. Check classroom activity, report history, CSV escaping, printable PDF summaries and required MINED formats. Existing exports do not certify compliance. Block pilot approval on unresolved policy or mismatched records.

## 04 | Operations and communications

Administrative staff record local payments, review balances and issue numbered receipts. Verify concurrent numbering, duplicate requests, corrections, guardian access and reconciliation after restore. No payment gateway is assumed. Feature flags, extension definitions, configuration and custom fields are local to the installation.

Persist academic changes and their events atomically. In-app notifications must remain available when email is disabled or delayed. Verify recipient eligibility again before delivery. Keep sensitive payloads out of queue messages. Test duplicate delivery, interruption, retry, expired leases, provider uncertainty and operator replay with simulated email only.

**Acceptance.** Demonstrate that duplicate processing cannot create a second financial record. Quota exhaustion must preserve pending delivery without blocking academic work. Cross-check email and in-app outcomes independently. Test staff and family navigation, accessibility, refresh and recovery after connection loss.

## 05 | Deployment and release

Today the application uses Next.js, a Fastify listener, Drizzle with PostgreSQL and a persistent Redis Streams and BullMQ worker. The proposed Cloudflare deployment has not been benchmarked. Prefer static assets only after route parity. Test an HTTP Worker with uncached Hyperdrive and dedicated Supabase PostgreSQL. Keep all database access behind Edunic. No Supabase Auth or browser database integration.

Replace continuous consumers only after bounded Queues and Cron processing recovers durable work beyond queue expiry. Preserve Redis until API idempotency, health and worker behavior have replacements. Require private encrypted R2 backups, a measured restore and signed recovery objectives. The synthetic $0 target and standalone $30 monthly estimate ($50 with Resend Pro) depend on quotas and workload.

**Release veto.** Stop on weaker security, unsupported runtime behavior, missing privacy controls, unverified recovery, unsafe migration or unapproved spending. Keep prior deployments through acceptance and rollback. Railway retirement requires explicit authorization. Verify Vercel independently.

## Evidence and decisions

Use the [backend map](backend-architecture.md), [migration history](migrations-runbook.md), [installation checklist](deployment/school-installation.md) and [cost assumptions](deployment/quotas-and-costs.md). DevPulse records execution status. The ADRs below govern design choices.

- [ADR 0001 | School boundary](adr/0001-one-school-per-installation.md)
- [ADR 0002 | Runtime target](adr/0002-cloudflare-supabase-deployment.md)
- [ADR 0003 | Durable processing](adr/0003-durable-background-processing.md)
- [ADR 0004 | Recovery and retirement](adr/0004-backup-recovery-and-provider-retirement.md)

See the [source reconciliation table](source-reconciliation.md) for historical requirements and their replacements.
