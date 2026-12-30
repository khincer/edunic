# ADR 0004 | Independent recovery and provider retirement

**Required release policy.** Provider snapshots alone leave school recovery dependent on the source account. Protect encrypted logical exports and files in private school-specific R2 storage with separately held keys. Budget for retention and rehearse [restore](../deployment/backups-and-restore.md).

Keep previous environments through the agreed rollback window. [Railway retirement](../deployment/railway-cutover-rollback.md) requires reconciled writes, school acceptance and explicit permission. DNS reversal alone cannot reconcile new records.
