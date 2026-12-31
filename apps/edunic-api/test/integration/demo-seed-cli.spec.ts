import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

jest.setTimeout(60_000);

const TSX = require.resolve('tsx/cli');
const DEMO_SCHOOL_ID = '00000000-0000-0000-0000-000000000001';

type Env = Record<string, string | undefined>;
type Scratch = { db: pg.Pool; url: string };

// The real scripts in a child process that sees only what the test passes.
function run(args: string[], env: Env, cwd = process.cwd()) {
  const child = spawn(process.execPath, [TSX, ...args], {
    cwd,
    env: {
      SystemRoot: process.env.SystemRoot,
      ComSpec: process.env.ComSpec,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      ...env,
    } as NodeJS.ProcessEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const chunks: Buffer[] = [];
  child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
  child.stderr.on('data', (chunk: Buffer) => chunks.push(chunk));
  return new Promise<{ code: number | null; output: string }>(
    (done, reject) => {
      child.once('error', reject);
      child.once('close', (code) =>
        done({ code, output: Buffer.concat(chunks).toString() })
      );
    }
  );
}

const seed = (env: Env) => run([resolve('tools/seed.ts')], env);

async function rowCounts(db: pg.Pool) {
  const result = await db.query(`
    SELECT schemaname || '.' || tablename AS name,
           (xpath('/row/n/text()', query_to_xml(
             format('SELECT count(*) AS n FROM %I.%I', schemaname, tablename),
             false, true, '')))[1]::text AS rows
      FROM pg_tables
     WHERE schemaname IN ('public', 'drizzle')
     ORDER BY 1`);
  return Object.fromEntries(
    result.rows.map((row: { name: string; rows: string }) => [
      row.name,
      Number(row.rows),
    ])
  );
}

describe('demo data commands', () => {
  let admin: pg.Client;
  let base: URL;
  let directory: string;
  let marker: string;
  const created: { db: pg.Pool; name: string }[] = [];

  beforeAll(async () => {
    base = new URL(process.env.DATABASE_URL ?? '');
    if (!['127.0.0.1', 'localhost'].includes(base.hostname) || base.search) {
      throw new Error('A loopback test fixture is required');
    }
    base.hostname = '127.0.0.1';
    base.pathname = '/postgres';
    admin = new pg.Client({ connectionString: base.href });
    await admin.connect();

    // A stand-in `npx`, the only program on PATH for db:reset, records that a
    // child command started. The real drizzle-kit is never reachable.
    directory = await mkdtemp(join(tmpdir(), 'edunic-demo-cli-'));
    marker = join(directory, 'npx-called');
    await writeFile(
      join(directory, 'npx.cmd'),
      '@echo off\r\necho %*>>"%EDUNIC_TEST_MARKER%"\r\n'
    );
    await writeFile(
      join(directory, 'npx'),
      '#!/bin/sh\necho "$@" >> "$EDUNIC_TEST_MARKER"\n'
    );
    await chmod(join(directory, 'npx'), 0o755);
  });

  afterEach(async () => {
    await rm(marker, { force: true });
    for (const { db, name } of created.splice(0)) {
      await db.end();
      await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
    }
  });

  afterAll(async () => {
    await admin?.end();
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  async function scratch(
    prefix = 'edunic_demo_test_',
    migrated = true
  ): Promise<Scratch> {
    const name = prefix + randomUUID().replaceAll('-', '');
    await admin.query(`CREATE DATABASE ${name}`);
    const url = new URL(`/${name}`, base).href;
    const db = new pg.Pool({ connectionString: url });
    created.push({ db, name });
    if (migrated) {
      await migrate(drizzle(db), {
        migrationsFolder: 'libs/db/src/migrations',
      });
    }
    return { db, url };
  }

  // Runs in the empty scratch directory, away from the repository.
  const reset = (env: Env) =>
    run(
      [resolve('tools/reset-db.ts')],
      {
        PATH: directory,
        PATHEXT: '.CMD',
        EDUNIC_TEST_MARKER: marker,
        ...env,
      },
      directory
    );

  async function expectRefusal(
    command: (env: Env) => ReturnType<typeof run>,
    target: Scratch,
    env: Env,
    reason: RegExp
  ) {
    const before = await rowCounts(target.db);
    const result = await command(env);

    expect(result.output).toMatch(reason);
    expect(result.code).toBe(1);
    expect(result.output).not.toContain(base.password);
    expect(result.output).not.toContain('Seeding database');
    expect(result.output).not.toContain('Resetting database');
    expect(await rowCounts(target.db)).toEqual(before);
    expect(existsSync(marker)).toBe(false);
  }

  it('seeds a fresh demo database and repeats without duplicates', async () => {
    const target = await scratch();

    const first = await seed({ EDUNIC_DEMO_DATABASE_URL: target.url });
    expect(first).toMatchObject({
      code: 0,
      output: expect.stringContaining('Seed complete'),
    });
    const counts = await rowCounts(target.db);
    expect(counts).toMatchObject({
      'public.institutions': 1,
      'public.users': 5,
      'public.user_roles': 5,
      'public.students': 2,
    });

    // DATABASE_URL may be present when it names the same target.
    const second = await seed({
      EDUNIC_DEMO_DATABASE_URL: target.url,
      DATABASE_URL: target.url,
    });
    expect(second.code).toBe(0);
    expect(await rowCounts(target.db)).toEqual(counts);
  });

  it('asks for migrations when the demo database is empty', async () => {
    const target = await scratch(undefined, false);
    const result = await seed({ EDUNIC_DEMO_DATABASE_URL: target.url });

    expect(result.code).toBe(1);
    expect(result.output).toContain('npm run db:migrate');
    expect(await rowCounts(target.db)).toEqual({});
  });

  it('has no default target when the seed is called from code', async () => {
    const target = await scratch();
    const before = await rowCounts(target.db);
    const result = await run(
      ['-e', "require('./tools/seed.ts').seedDatabase().then(() => console.log('seeded'), () => console.log('rejected'))"],
      { DATABASE_URL: target.url }
    );

    expect(result.output).toContain('rejected');
    expect(await rowCounts(target.db)).toEqual(before);
  });

  // Each statement alone makes a demo-named database look operational.
  const OPERATIONAL_CONTENT = [
    [
      'a provisioned school',
      `WITH director AS (
         INSERT INTO users (email, password_hash)
         VALUES ('director@fixture.test', 'fixture-hash') RETURNING id
       ), role AS (
         INSERT INTO user_roles (user_id, role) SELECT id, 'director' FROM director
       )
       INSERT INTO institutions (name, timezone, currency, first_director_id)
       SELECT 'Fixture School', 'America/Managua', 'NIO', id FROM director`,
    ],
    [
      'one extra user',
      `INSERT INTO users (email, password_hash) VALUES ('extra@fixture.test', 'fixture-hash')`,
    ],
    ['another school', `INSERT INTO institutions (name) VALUES ('Colegio Central')`],
    [
      'a renamed demo school',
      `INSERT INTO institutions (id, name) VALUES ('${DEMO_SCHOOL_ID}', 'Fixture School')`,
    ],
    [
      'one extra student',
      `INSERT INTO students (first_name, first_last_name, date_of_birth)
       VALUES ('Fixture', 'Student', '2015-01-01')`,
    ],
  ];

  it.each(OPERATIONAL_CONTENT)(
    'refuses to seed a demo-named database that holds %s',
    async (_name, statement) => {
      const target = await scratch();
      await target.db.query(statement);
      await expectRefusal(
        seed,
        target,
        { EDUNIC_DEMO_DATABASE_URL: target.url, DATABASE_URL: target.url },
        /outside the demo data/
      );
    }
  );

  it('refuses when the content check cannot be completed', async () => {
    const target = await scratch();
    await target.db.query('ALTER TABLE students RENAME COLUMN id TO other_id');
    await expectRefusal(
      seed,
      target,
      { EDUNIC_DEMO_DATABASE_URL: target.url, DATABASE_URL: target.url },
      /could not be verified/
    );
  });

  describe.each([
    ['db:seed', seed],
    ['db:reset', (env: Env) => reset(env)],
  ])('%s target rules', (_name, command) => {
    it('refuses production mode', async () => {
      const target = await scratch();
      await expectRefusal(
        command,
        target,
        { NODE_ENV: 'production', EDUNIC_DEMO_DATABASE_URL: target.url, DATABASE_URL: target.url },
        /production/
      );
    });

    it('refuses a DATABASE_URL that names another database', async () => {
      const target = await scratch();
      const operational = await scratch('edunic_ops_test_');
      const env = {
        EDUNIC_DEMO_DATABASE_URL: target.url,
        DATABASE_URL: operational.url,
      };
      await expectRefusal(command, target, env, /ambiguous/);
      await expectRefusal(command, operational, env, /ambiguous/);
    });

    it('refuses a database without a demo name', async () => {
      const target = await scratch('edunic_ops_test_');
      await expectRefusal(
        command,
        target,
        { EDUNIC_DEMO_DATABASE_URL: target.url, DATABASE_URL: target.url },
        /edunic_demo/
      );
    });

    it('never falls back to DATABASE_URL', async () => {
      const target = await scratch();
      await expectRefusal(
        command,
        target,
        { DATABASE_URL: target.url },
        /EDUNIC_DEMO_DATABASE_URL/
      );
    });
  });

  it('refuses to reset a demo-named database that holds a provisioned school', async () => {
    const target = await scratch();
    await target.db.query(OPERATIONAL_CONTENT[0][1]);
    await expectRefusal(
      (env) => reset(env),
      target,
      { EDUNIC_DEMO_DATABASE_URL: target.url, DATABASE_URL: target.url },
      /outside the demo data/
    );
  });
});
