import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { AuthRepository, AuthService } from '@edunic/source/domain/auth';
import { runMigrationsUpTo } from '../helpers/migrations.js';
import { runMigrationsDown } from '@edunic/source/db';

jest.setTimeout(60_000);
const profile = {
  name: 'Fixture School',
  timezone: 'America/Managua',
  currency: 'nio',
  directorEmail: 'owner@fixture.test',
  senderName: 'Fixture Office',
  replyToEmail: 'office@fixture.test',
};

function cli(
  mode: string,
  file: string,
  url: string,
  input: unknown = profile,
) {
  const child = spawn(
    process.execPath,
    [require.resolve('tsx/cli'), 'tools/provision-school.ts', mode, file],
    {
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        TEMP: process.env.TEMP,
        TMP: process.env.TMP,
        EDUNIC_SETUP_DATABASE_URL: url,
      },
      stdio: 'pipe',
      windowsHide: true,
    },
  );
  const chunks: Buffer[] = [];
  child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
  child.stderr.on('data', (chunk: Buffer) => chunks.push(chunk));
  child.stdin.end(JSON.stringify(input));
  return new Promise<{ code: number | null; output: string }>(
    (resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code) =>
        resolve({ code, output: Buffer.concat(chunks).toString().trim() }),
      );
    },
  );
}

type Install = { db: pg.Pool; url: string; credential: string };

describe('offline school provisioning', () => {
  let admin: pg.Client;
  let base: URL;
  let directory: string;
  const created: { db: pg.Pool; name: string }[] = [];

  beforeAll(async () => {
    base = new URL(process.env.DATABASE_URL ?? '');
    if (
      !['127.0.0.1', '[::1]', 'localhost'].includes(base.hostname) ||
      base.search
    ) {
      throw new Error('A loopback test fixture is required');
    }
    base.hostname = base.hostname === 'localhost' ? '127.0.0.1' : base.hostname;
    base.pathname = '/postgres';
    admin = new pg.Client({ connectionString: base.href });
    await admin.connect();
    directory = await mkdtemp(join(tmpdir(), 'edunic-provision-test-'));
  });

  afterEach(async () => {
    for (const { db, name } of created.splice(0)) {
      await db.end();
      await admin.query('DROP DATABASE ' + name);
    }
  });

  afterAll(async () => {
    await admin?.end();
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  async function fresh(latest = true): Promise<Install> {
    const name = 'edu_prov_' + randomUUID().replaceAll('-', '');
    await admin.query('CREATE DATABASE ' + name);
    const target = new URL('/' + name, base);
    const db = new pg.Pool({ connectionString: target.href });
    created.push({ db, name });
    if (latest)
      await migrate(drizzle(db), {
        migrationsFolder: 'libs/db/src/migrations',
      });
    const credential = join(directory, name);
    expect((await cli('--new-credential', credential, target.href)).code).toBe(
      0,
    );
    return { db, url: target.href, credential };
  }

  const apply = (i: Install, input: unknown = profile) =>
    cli('--apply', i.credential, i.url, input);
  async function counts(i: Install) {
    const result = await i.db
      .query(`select (select count(*)::int from institutions) as schools,
      (select count(*)::int from users) as users, (select count(*)::int from user_roles) as roles`);
    return result.rows[0];
  }

  async function state(i: Install) {
    const result = await i.db
      .query(`select i.id, i.name, i.timezone, i.currency, i.sender_name, i.reply_to_email,
      i.first_director_id, r.role, u.email, u.password_hash from institutions i
      join users u on u.id = i.first_director_id join user_roles r on r.user_id = u.id`);
    return result.rows[0];
  }

  async function withMigrationUrl<T>(i: Install, operation: () => Promise<T>) {
    const previous = process.env.DATABASE_URL;
    if (!previous) throw new Error('Missing fixture URL');
    process.env.DATABASE_URL = i.url;
    try {
      return await operation();
    } finally {
      process.env.DATABASE_URL = previous;
    }
  }

  it('serializes identical processes and keeps the original profile, account and hash on retry', async () => {
    const i = await fresh();
    const results = await Promise.all([apply(i), apply(i), apply(i)]);
    expect(results.map((r) => r.code)).toEqual([0, 0, 0]);
    expect(results.map((r) => r.output).sort()).toEqual([
      'already provisioned',
      'already provisioned',
      'provisioned',
    ]);
    const before = await state(i);
    expect(before).toMatchObject({
      role: 'director',
      currency: 'NIO',
      timezone: profile.timezone,
      name: profile.name,
      sender_name: profile.senderName,
      reply_to_email: profile.replyToEmail,
    });
    expect((await apply(i)).code).toBe(0);
    expect(JSON.stringify(await state(i)) === JSON.stringify(before)).toBe(
      true,
    );
    expect(await counts(i)).toEqual({ schools: 1, users: 1, roles: 1 });
    await expect(
      i.db.query("insert into institutions(name) values ('second')"),
    ).rejects.toMatchObject({ code: '23505' });
  });

  it('conflicting concurrent requests produce one winner and one refusal', async () => {
    const i = await fresh();
    const results = await Promise.all([
      apply(i),
      apply(i, { ...profile, directorEmail: 'other@fixture.test' }),
    ]);
    expect(results.map((r) => r.code).sort()).toEqual([0, 1]);
    expect(await counts(i)).toEqual({ schools: 1, users: 1, roles: 1 });
    expect((await state(i)).email).toBe(
      results[0].code === 0 ? profile.directorEmail : 'other@fixture.test',
    );
  });

  it('creates independent credentials usable only at their own installation through Edunic login', async () => {
    const a = await fresh();
    const b = await fresh();
    for (const i of [a, b]) expect((await apply(i)).code).toBe(0);
    const first = await state(a);
    const second = await state(b);
    expect(
      first.id !== second.id &&
        first.first_director_id !== second.first_director_id,
    ).toBe(true);
    expect(first.password_hash !== second.password_hash).toBe(true);
    expect((await cli('--new-credential', a.credential, a.url)).code).toBe(1);
    for (const [local, other] of [
      [a, b],
      [b, a],
    ]) {
      const service = new AuthService(new AuthRepository(drizzle(local.db)));
      const login = (password: string) =>
        service.login(
          { email: profile.directorEmail, password },
          'synthetic-test-key',
        );
      const result = await login(await readFile(local.credential, 'utf8'));
      expect(result.data.user.role).toBe('director');
      await expect(
        login(await readFile(other.credential, 'utf8')),
      ).rejects.toMatchObject({ statusCode: 401 });
      const conflict = await cli('--apply', other.credential, local.url);
      expect(conflict.code).toBe(1);
      expect(conflict.output).toBe(
        'Setup conflicts with existing ownership or configuration.',
      );
      expect(await counts(local)).toEqual({ schools: 1, users: 1, roles: 1 });
    }
  });

  it('rolls back both identity writes when the final profile insertion fails, then retries', async () => {
    const i = await fresh();
    await i.db.query(
      'alter table institutions add constraint fixture_failure check (false)',
    );
    const failure = await apply(i);
    expect(failure.code).toBe(1);
    expect(failure.output).toBe(
      'Setup failed. Check the local target, migration, permissions and protected files.',
    );
    expect(await counts(i)).toEqual({ schools: 0, users: 0, roles: 0 });
    await i.db.query(
      'alter table institutions drop constraint fixture_failure',
    );
    expect((await apply(i)).code).toBe(0);
  });

  it('rejects configuration drift or role changes and preserves the current account', async () => {
    const i = await fresh();
    expect((await apply(i)).code).toBe(0);
    for (const change of [
      { name: 'Other' },
      { timezone: 'UTC' },
      { currency: 'USD' },
      { senderName: 'Other' },
      { replyToEmail: null },
    ]) {
      expect((await apply(i, { ...profile, ...change })).code).toBe(1);
    }
    const original = await state(i);
    const duplicate = await i.db.query(
      "insert into users(email, password_hash) values ($1, 'legacy-hash') returning id",
      [profile.directorEmail.toUpperCase()],
    );
    expect((await apply(i)).code).toBe(1);
    expect(await counts(i)).toEqual({ schools: 1, users: 2, roles: 1 });
    await i.db.query('delete from users where id = $1', [duplicate.rows[0].id]);
    await i.db.query("update users set password_hash = 'rotated-fixture-hash'");
    expect((await apply(i)).code).toBe(1);
    expect((await state(i)).password_hash === 'rotated-fixture-hash').toBe(
      true,
    );
    await i.db.query('update users set password_hash = $1', [
      original.password_hash,
    ]);
    await i.db.query("update user_roles set role = 'teacher'");
    const changed = await state(i);
    expect((await apply(i)).code).toBe(1);
    expect(JSON.stringify(await state(i)) === JSON.stringify(changed)).toBe(
      true,
    );
    await expect(withMigrationUrl(i, runMigrationsDown)).rejects.toThrow(
      'School profile present',
    );
    expect(
      (
        await i.db.query(
          'select count(*)::int as n from drizzle.__drizzle_migrations',
        )
      ).rows[0].n,
    ).toBe(18);
  });

  it('refuses accounts without a profile and preserves an unowned legacy school through upgrade', async () => {
    const i = await fresh(false);
    await withMigrationUrl(i, () => runMigrationsUpTo('0016_student_names'));
    await i.db.query(
      "insert into users(email,password_hash) values ($1,'legacy-hash')",
      [profile.directorEmail],
    );
    await i.db.query(
      "insert into user_roles(user_id,role) select id,'director' from users",
    );
    await migrate(drizzle(i.db), {
      migrationsFolder: 'libs/db/src/migrations',
    });
    expect((await apply(i)).code).toBe(1);
    await withMigrationUrl(i, runMigrationsDown);
    const legacy = await i.db.query(
      'insert into institutions(name) values ($1) returning id, created_at',
      [profile.name],
    );
    await migrate(drizzle(i.db), {
      migrationsFolder: 'libs/db/src/migrations',
    });
    expect((await apply(i)).code).toBe(1);
    expect(
      (
        await i.db.query(
          'select id, created_at, first_director_id, timezone, currency from institutions',
        )
      ).rows,
    ).toEqual([
      {
        ...legacy.rows[0],
        first_director_id: null,
        timezone: null,
        currency: null,
      },
    ]);
    await expect(withMigrationUrl(i, runMigrationsDown)).rejects.toThrow(
      'School profile present',
    );
    expect(
      (
        await i.db.query(
          'select password_hash, role from users join user_roles on users.id=user_id',
        )
      ).rows,
    ).toEqual([{ password_hash: 'legacy-hash', role: 'director' }]);
  });

  it('refuses an ambiguous migration atomically and preserves both pre-existing profiles', async () => {
    const i = await fresh(false);
    await withMigrationUrl(i, () => runMigrationsUpTo('0016_student_names'));
    await i.db.query(
      "insert into institutions(name) values ('First'), ('Second')",
    );
    const rows = () => i.db.query('select * from institutions order by name');
    const before = (await rows()).rows;
    await expect(
      migrate(drizzle(i.db), { migrationsFolder: 'libs/db/src/migrations' }),
    ).rejects.toThrow();
    expect((await rows()).rows).toEqual(before);
    expect(
      (
        await i.db.query(
          'select count(*)::int as n from drizzle.__drizzle_migrations',
        )
      ).rows[0].n,
    ).toBe(17);
    expect((await apply(i)).code).toBe(1);
  });

  it('validates profile and target before writing, accepts an unconfigured sender', async () => {
    const i = await fresh();
    for (const bad of [
      { name: ' ' },
      { timezone: 'Mars/Local' },
      { currency: 'ZZZ' },
      { senderName: 'bad\r\nname' },
      { replyToEmail: 'invalid' },
      { directorEmail: 'invalid' },
      { senderName: null },
      { timezone: undefined },
      { currency: undefined },
    ]) {
      const result = await apply(i, { ...profile, ...bad });
      expect(result.code).toBe(1);
      expect(result.output).toBe('Invalid school profile input.');
    }
    expect((await cli('--apply', i.credential, '')).code).toBe(1);
    expect(
      (await cli('--apply', i.credential, i.url + '?host=remote.invalid')).code,
    ).toBe(1);
    expect(await counts(i)).toEqual({ schools: 0, users: 0, roles: 0 });
    expect(
      (await apply(i, { ...profile, senderName: null, replyToEmail: null }))
        .code,
    ).toBe(0);
  });
});
