# Backup and recovery | Production gate

Approve objectives per school before handling real data. Proposed pilot targets are at most 24 hours of loss and four hours to restore. Reassess financial records separately. Tighten frequency or evaluate paid point-in-time recovery if daily backups cannot meet the agreed objective.

1. Use a controlled runner with direct TLS access for a consistent logical export. Include application files, schema revision, sequence state, release SHA and configuration references. Never include secret values in the manifest.
2. Encrypt before upload to a private school-specific R2 Standard bucket. Separate upload, retention and recovery permissions. Keep recovery keys independently protected and test access, including restoring backups encrypted before key rotation. Scope write and recovery credentials to the school bucket. Disable public endpoints and check denial from another installation. Never place plaintext exports or keys in CI artifacts.
3. Record checksums and verify uploaded ciphertext and recovered content. Estimate 14 daily and four weekly snapshots against [capacity](quotas-and-costs.md). Require approval for [R2 activation](https://developers.cloudflare.com/r2/get-started/). Alert on missing snapshots, retention failures and checksum mismatch.
4. Restore into an isolated target with delivery disabled before pilot, after material schema changes and periodically. Re-establish roles and credentials. Verify school identity, migration journal, links, academic totals, payment sequences, files, pending work and the delivery ledger. Record measured loss and elapsed time. Hold writes and outbound delivery until sign-off. Reconcile post-snapshot writes and uncertain provider sends with the ledger before reopening, using the school-approved recovery procedure. Stop release on mismatch.
5. Upgrade one synthetic installation while checking a second remains unchanged. Preserve rollback material until sign-off.

[Supabase backups](https://supabase.com/docs/guides/platform/backups) exclude file contents and daily backups omit custom role passwords. In-place recovery discards later writes. Preserve current state independently first.
