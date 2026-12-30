# Cost assumptions | Review before spending

A synthetic demo may cost **$0/month** only within available allowances. A standalone school starts near **$30/month** with Supabase Pro and Workers Paid, or **$50/month** with Resend Pro. These are estimates. Exclude domain, tax, AI inference, additional compute, IPv4, point-in-time recovery, storage and usage overages. No provider capacity or active plan has been verified.

| Service | Planning allowance and constraint |
|---|---|
| [Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Unlimited free static requests. SSR invokes compute. |
| [Workers](https://developers.cloudflare.com/workers/platform/limits/) | Free 100,000 requests/day and five Cron triggers per account, 10 ms CPU per HTTP or Cron invocation, 128 MB memory. Check 1 s startup and 64 MiB uncompressed bundle. [Paid](https://developers.cloudflare.com/workers/platform/pricing/) starts at $5/account/month and retains the memory limit. |
| [Hyperdrive](https://developers.cloudflare.com/hyperdrive/platform/pricing/) | Free 100,000 database queries/day. Count background work too. |
| [Queues](https://developers.cloudflare.com/queues/platform/pricing/) | Free 10,000 operations/day. Typical send, read and delete cost three operations before retries. [Retention](https://developers.cloudflare.com/queues/platform/limits/) is 24 hours on Free including dead letters. |
| [Supabase](https://supabase.com/pricing) | Free 500 MB database, 5 GB egress, two active free projects, inactivity pausing and no included daily backups. Pro from $25/month per organization with project compute charges and seven days of daily backups. |
| [R2 Standard](https://developers.cloudflare.com/r2/pricing/) | 10 GB-month, one million Class A and ten million Class B operations monthly. Requires subscription and bills excess usage. |
| [Resend](https://resend.com/pricing) | Free 100/day and 3,000/month. Pro starts at $20/month. Count recipients and defer excess safely. |
| [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) | Private Free allowance of $12 compute/month (roughly 2,000 standard Linux minutes) and 500 MB artifacts. Verify actual rates. |

Model 3,000 requests at eight statements plus 96 scheduled runs at ten statements as 24,960 queries/day before consumers. Five hundred messages consume about 1,500 queue operations before retries. Eighteen 200 MB snapshots occupy roughly 3.6 GB before files. Measure actual traffic and egress.

Inventory other projects and shared account usage first. Allocate headroom by installation, monitor weekly and alert at proposed 50%, 75% and 90% thresholds. Halt or defer nonessential work before exhaustion. Require approval for billable activation and overages.
