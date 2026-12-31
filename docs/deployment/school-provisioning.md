# Provision a school and its first director

Use this offline Node CLI once for each new, dedicated Edunic database. An authorized installation operator needs the school owner's approved profile, first director and credential handoff channel. Run from the repository root with the locked dependencies installed. Keep the API and worker stopped during first setup. Edunic continues to authenticate logins, and the normal runtime uses Node and Redis.

## Prepare the database

- For a new installation, confirm that the target database is dedicated and empty. Run `npm run db:migrate` with the migration identity and an explicitly selected `DATABASE_URL`. Verify the expected migration journal through 0017.
- For an existing installation, verify the backup and the journal through 0016 before applying **only 0017**. Stop if earlier entries are missing or the database contains records of uncertain ownership. Never replay 0010 on actual data. The migration locks the profile table, refuses multiple rows, preserves a single legacy row with its ID and sender settings, and leaves new fields null. A legacy installation needs owner-led reconciliation before any ownership backfill.
- Supply the setup connection separately as `EDUNIC_SETUP_DATABASE_URL` from a protected operator environment. Specify a literal loopback host, explicit database and user, with no URL query options. Use a trusted local connection and a setup identity authorized to lock the three tables and read and insert their records. The CLI runs no migrations and loads no dotenv file.

## Prepare private inputs

Create a private operator folder **outside** the checkout, shared storage, logs and build artifacts. Use mode 0700 on POSIX. On Windows restrict the folder's NTFS ACL to the authorized identities **before** creating files, and verify its inherited file ACLs. The credential generator uses exclusive creation and requests mode 0600 on POSIX. Windows file access follows the directory ACL.

Save the approved profile as UTF-8 JSON in that folder. This example contains only synthetic values.

```json
{
  "name": "Fixture School",
  "timezone": "America/Managua",
  "currency": "NIO",
  "directorEmail": "director@fixture.test",
  "senderName": "Fixture Office",
  "replyToEmail": "office@fixture.test"
}
```

Supply the school's own name, named IANA time zone and ISO currency supported by Node's ICU. The director email is normalized for Edunic login. Omit both sender fields to leave email unconfigured, or supply a plain display name and optional reply-to mailbox. The CLI checks syntax. Provider verification of the envelope From address and approval to enable outbound mail remain separate gates. Setup sends no messages and creates no academic calendar, fees or grading policies.

## Create and apply

The POSIX example assumes the private folder is available as `$private_dir` and the setup connection is already in the environment.

```sh
npm run school:provision -- --new-credential "$private_dir/director.key"
npm run school:provision -- --apply "$private_dir/director.key" < "$private_dir/profile.json"
```

On Windows with PowerShell 7 and UTF-8 input, use the equivalent commands after setting `$privateDir` to the ACL-protected folder.

```powershell
npm.cmd run school:provision -- --new-credential (Join-Path $privateDir 'director.key')
Get-Content -Raw -Encoding utf8 (Join-Path $privateDir 'profile.json') |
  npm.cmd run school:provision -- --apply (Join-Path $privateDir 'director.key')
```

Generate a **new file per installation**. The generator writes 18 random bytes encoded as a 24-character password. Keep the original private file across retries. A failed exclusive-create attempt leaves the existing credential intact. The application database stores the same salted scrypt format as ordinary Edunic accounts. Deliver the credential using the approved private channel, store or retire the local copy under the school's credential policy, and clear the setup connection from the operator environment.

A successful first run prints `provisioned`. A matching retry prints `already provisioned` and writes nothing. Both exit 0. Concurrent calls serialize while the transaction holds locks on institutions, users and user_roles. The database unique index enforces at most one school for all writers. The transaction commits the user, director role and profile together. Exactly one profile and one first director exist on successful clean setup. The first-director reference records provenance and does not change normal role authorization.

The [local verification record](../feasibility/school-provisioning.md) includes test commands and results for contention, interrupted writes and independent credentials.

## Refusal, interruption and rollback

- For an interrupted command, retry the **same** private inputs. This resolves an unknown commit outcome. A failure before commit rolls back all three inserts.
- Exit 1 with an ownership/configuration conflict means the operator must reconcile the target and inputs. An existing account on an otherwise empty installation, a legacy profile with no recorded owner, a changed profile, a different credential, or a changed director role blocks setup. Use the authorized account-recovery process after credential rotation or loss. Preserve the existing account.
- GET and PATCH on `/school-profile` retain their administrative access checks and return 404 before setup. The ordinary API and `user:create` are separate workflows. The API has no route that runs migrations or loads demo data: `POST /admin/bootstrap` was removed under `787cff1e-4154-472c-b2af-e9fe6d83caa5`.
- Never load demo data into a school database. It adds accounts with published passwords. `db:seed` and `db:reset` accept only a [local demo database](demo-environment.md#local-demo-database) and refuse one that holds any other school, user or student.
- Roll back the application binary while retaining the additive 0017 schema and data. Its down script is for unused scratch schemas and refuses to discard provisioning metadata. For a failed operational rollout, freeze writes, retain the journal and use the approved backup/restore plan. Never delete the profile or reset the database to retry.
- Record the release commit, migration status and setup outcome without credentials or contact details. The owner still needs to confirm operational values, director identity, handoff and recovery. Hosted CI, provider sender verification, restore rehearsal and Worker compatibility require separate evidence.
