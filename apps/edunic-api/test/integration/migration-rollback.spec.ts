import pg from 'pg';
import { runMigrations, runMigrationsDown } from '@edunic/source/db';

// P4-R6 / D6: every migration (0000-0017, incl. pre-existing) ships a sibling
// .down.sql and the down runner walks the chain backwards on a real Postgres.
// The scratch database is created empty, migrated up, rolled fully down and
// migrated up again — the up -> down -> up chain the rollback runbook relies on.
const SCRATCH_DB = 'edu_s5_rollback';

function scratchUrl() {
  const base = new URL(
    process.env.DATABASE_URL ??
      'postgres://postgres:postgres@localhost:5432/edu_platform'
  );
  base.pathname = `/${SCRATCH_DB}`;
  return base.toString();
}

function adminUrl() {
  const url = new URL(scratchUrl());
  url.pathname = '/postgres';
  return url.toString();
}

async function withScratchDatabaseUrl<T>(fn: () => Promise<T>): Promise<T> {
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = scratchUrl();

  try {
    return await fn();
  } finally {
    if (previousUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = previousUrl;
    }
  }
}

describe('migration down runner (P4-R6, D6)', () => {
  const admin = new pg.Client({ connectionString: adminUrl() });
  // pg.Client instances cannot be reconnected after end(), so each database
  // recreation gets a fresh scratch client.
  let scratch: pg.Client | undefined;

  beforeAll(async () => {
    await admin.connect();
  });

  afterAll(async () => {
    if (scratch) {
      await scratch.end();
    }
    await admin.query(`DROP DATABASE IF EXISTS ${SCRATCH_DB} WITH (FORCE)`);
    await admin.end();
  }, 60_000);

  async function recreateScratchDatabase() {
    if (scratch) {
      await scratch.end();
    }
    scratch = new pg.Client({ connectionString: scratchUrl() });
    await admin.query(`DROP DATABASE IF EXISTS ${SCRATCH_DB} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${SCRATCH_DB}`);
    await scratch.connect();
  }

  function db(): pg.Client {
    if (!scratch) {
      throw new Error('scratch database is not connected');
    }
    return scratch;
  }

  async function appliedCount() {
    const result = await db().query(
      'SELECT COUNT(*)::int AS count FROM drizzle.__drizzle_migrations'
    );
    return (result.rows[0] as { count: number }).count;
  }

  async function tableExists(table: string) {
    const result = await db().query(
      'SELECT to_regclass($1) IS NOT NULL AS exists',
      [`public.${table}`]
    );
    return (result.rows[0] as { exists: boolean }).exists;
  }

  async function columnExists(table: string, column: string) {
    const result = await db().query(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2
       ) AS exists`,
      [table, column]
    );
    return (result.rows[0] as { exists: boolean }).exists;
  }

  async function functionExists(name: string) {
    const result = await db().query(
      'SELECT EXISTS (SELECT 1 FROM pg_proc WHERE proname = $1) AS exists',
      [name]
    );
    return (result.rows[0] as { exists: boolean }).exists;
  }

  async function emailFlagRows() {
    const result = await db().query(
      `SELECT COUNT(*)::int AS count FROM feature_flags
       WHERE key = 'email_notifications'`
    );
    return (result.rows[0] as { count: number }).count;
  }

  it('up -> down -> up restores the full schema (0017 down to 0000)', async () => {
    await recreateScratchDatabase();
    await withScratchDatabaseUrl(runMigrations);
    expect(await appliedCount()).toBe(18);

    for (let step = 0; step < 18; step += 1) {
      await withScratchDatabaseUrl(runMigrationsDown);
    }
    expect(await appliedCount()).toBe(0);
    for (const table of [
      'email_deliveries',
      'outbox_events',
      'report_history',
      'users',
      'students',
    ]) {
      expect(await tableExists(table)).toBe(false);
    }

    await withScratchDatabaseUrl(runMigrations);
    expect(await appliedCount()).toBe(18);
    expect(await columnExists('students', 'institution_id')).toBe(false);
    expect(await columnExists('students', 'first_last_name')).toBe(true);
    for (const table of [
      'email_deliveries',
      'outbox_events',
      'report_history',
      'users',
      'students',
      'user_roles',
      'subjects',
      'payments',
    ]) {
      expect(await tableExists(table)).toBe(true);
    }
  }, 60_000);

  it('rolls back exactly one migration per step (0017 down to 0005)', async () => {
    await recreateScratchDatabase();
    await withScratchDatabaseUrl(runMigrations);

    // 0017 can be removed from an unused scratch database.
    expect(await columnExists('institutions', 'first_director_id')).toBe(true);
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(17);
    expect(await columnExists('institutions', 'first_director_id')).toBe(false);

    // 0016 down: last_name comes back; the two added name columns and their
    // check go.
    expect(await columnExists('students', 'second_last_name')).toBe(true);
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(16);
    expect(await columnExists('students', 'last_name')).toBe(true);
    expect(await columnExists('students', 'first_last_name')).toBe(false);
    expect(await columnExists('students', 'second_name')).toBe(false);
    expect(await columnExists('students', 'second_last_name')).toBe(false);

    // 0015 down: the school column, the per-school tables and the function
    // come back.
    expect(await columnExists('students', 'institution_id')).toBe(false);
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(15);
    expect(await columnExists('students', 'institution_id')).toBe(true);
    expect(await tableExists('institution_feature_flags')).toBe(true);
    expect(await tableExists('institution_extensions')).toBe(true);
    expect(await functionExists('single_school_id')).toBe(true);

    // 0014 down: the default function and extensions.config go; data stays.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(14);
    expect(await functionExists('single_school_id')).toBe(false);
    expect(await columnExists('extensions', 'config')).toBe(false);

    // 0013 down: user_institution_roles comes back; user_roles stays.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(13);
    expect(await tableExists('user_institution_roles')).toBe(true);
    expect(await tableExists('user_roles')).toBe(true);

    // 0012 down: the receipt number sequence goes.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(12);

    // 0011 down: the materia name comes back as free text.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(11);
    expect(await columnExists('grades', 'subject')).toBe(true);

    // 0010 down: the merge is irreversible, but the email key goes back to
    // the institution-scoped one. 0009's tables stay.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(10);
    expect(await tableExists('user_roles')).toBe(true);
    expect(await columnExists('grades', 'subject_id')).toBe(true);
    const emailUnique = await db().query(
      `select conname from pg_constraint
        where conrelid = 'email_deliveries'::regclass and contype = 'u'`
    );
    expect(emailUnique.rows.map((row: { conname: string }) => row.conname)).toEqual(
      ['email_deliveries_institution_event_recipient_unique']
    );

    // 0009 down: the single-school tables go; 0008's ledger stays.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(9);
    expect(await tableExists('user_roles')).toBe(false);
    expect(await tableExists('subjects')).toBe(false);
    expect(await tableExists('payments')).toBe(false);
    expect(await columnExists('grades', 'subject_id')).toBe(false);
    expect(await tableExists('email_deliveries')).toBe(true);

    // 0008 down: only the email ledger goes; 0007's columns stay.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(8);
    expect(await tableExists('email_deliveries')).toBe(false);
    expect(await tableExists('outbox_events')).toBe(true);
    expect(await columnExists('guardians', 'email')).toBe(true);

    // 0007 down: the email columns and the seeded flag row go, nothing else.
    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(7);
    expect(await columnExists('guardians', 'email')).toBe(false);
    expect(await columnExists('institutions', 'sender_name')).toBe(false);
    expect(await columnExists('institutions', 'reply_to_email')).toBe(false);
    expect(await emailFlagRows()).toBe(0);
    expect(await tableExists('outbox_events')).toBe(true);

    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(6);
    expect(await tableExists('outbox_events')).toBe(false);
    expect(await tableExists('report_history')).toBe(true);
    expect(await tableExists('users')).toBe(true);

    await withScratchDatabaseUrl(runMigrationsDown);
    expect(await appliedCount()).toBe(5);
    expect(await tableExists('report_history')).toBe(false);
    expect(await tableExists('messages')).toBe(false);
    expect(await tableExists('users')).toBe(true);
  }, 90_000);

  it('rejects with a clear error when there is nothing to roll back', async () => {
    await recreateScratchDatabase();
    await expect(withScratchDatabaseUrl(runMigrationsDown)).rejects.toThrow(
      'No migrations to roll back'
    );
  }, 60_000);
});
