# V1 source reconciliation

Read the [requirements](single-school-v1.md) and [roadmap](roadmap.md) first. Word editions named Technical Specifications - Single School V1.docx and Roadmap - Single School V1.docx summarize them alongside the unchanged originals. The prior version of any tracked guide is available at commit 7a116a2.

| Source and section | Disposition | Evidence or owner |
|---|---|---|
| Technical Specifications 1.0, cover and ``1–2 | Retire shared SaaS and per-request school selection. Keep an independent modular academic core. | [ADR 0001](adr/0001-one-school-per-installation.md) |
| ``3–4, 6 and 8 | Replace per-school membership, token and query filters with one local role and record relationships. | [Backend](backend-architecture.md), [migration history](migrations-runbook.md) |
| `5, academic integrity and MINED | Retain calendar and grading assumptions for approval, protect historical records and test promotion. | 9c7312c8, e3e6549b |
| ``7, 9 and 10 | Retain local flags and extensions. Replace speculative infrastructure phases. Defer offline decisions. | [ADR 0002](adr/0002-cloudflare-supabase-deployment.md), aebea5cd |
| April Roadmap phases 1–2 | Replace calendar deadlines and multi-school rollout counts with provisioning, access and academic evidence. | Milestones 01–03 |
| April Roadmap phases 3–4 and launch table | Exclude marketplace, cross-school administrator and platform subscriptions. Retain local tuition, family experience and reporting. | Milestones 04–05 |
| README, AGENTS, API contributor guidance and plan.md | Supersede legacy sequencing and tenant rules. Keep historical checklist dated. | 42bcea25, 9a614aa7 |
| Role guides, API conventions and old settings URL | Replace school catalog, hostname selection and obsolete headers with local login and settings. | [Handlers](../apps/edunic-api/src/routes/index.ts), [sign-in](../docs-site/docs/getting-started/sign-in.md) |
| Backend event notes and Railway guides | Preserve source history and keep infrastructure claims conditional. | [ADR 0003](adr/0003-durable-background-processing.md), [ADR 0004](adr/0004-backup-recovery-and-provider-retirement.md) |

Historical identifiers in SQL, archived architecture and the dated plan explain past behavior. The retained institutions table is a compatibility name. Exclusion statements and the DevPulse replacement task name deliberately mention retired concepts. No historical reference authorizes replay on real school data.
