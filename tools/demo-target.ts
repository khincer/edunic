import { createDb } from '../libs/db/src/create-db.js';
import { CliError } from './cli-utils.js';

// The records that identify the demo school. The seed writes them, and any
// other school, user or student marks the database as operational.
export const demoIdentity = {
  institution: {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Colegio Central',
  },
  users: {
    centralAdmin: '70000000-0000-0000-0000-000000000001',
    centralTeacher: '70000000-0000-0000-0000-000000000002',
    centralParent: '70000000-0000-0000-0000-000000000003',
    centralViceDirector: '70000000-0000-0000-0000-000000000004',
    centralSubdirector: '70000000-0000-0000-0000-000000000005',
  },
  students: {
    johnDoe: '30000000-0000-0000-0000-000000000001',
    janeSmith: '30000000-0000-0000-0000-000000000002',
  },
};

type DemoDb = ReturnType<typeof createDb>;

const UNDEFINED_TABLE = '42P01';

// Messages never include either URL: both can carry credentials.
export function resolveDemoDatabaseUrl(
  env: Record<string, string | undefined>,
): string {
  if (env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new CliError('Demo data is refused when NODE_ENV is production.');
  }

  const value = env.EDUNIC_DEMO_DATABASE_URL;

  if (!value) {
    throw new CliError(
      'Set EDUNIC_DEMO_DATABASE_URL to a local demo database. DATABASE_URL is never used as a fallback.',
    );
  }

  if (!isLocalDemoUrl(value)) {
    throw new CliError(
      'EDUNIC_DEMO_DATABASE_URL must be a PostgreSQL URL with a username, the literal host 127.0.0.1 or [::1], a database named edunic_demo or edunic_demo_<suffix>, and no options.',
    );
  }

  if (env.DATABASE_URL && env.DATABASE_URL !== value) {
    throw new CliError(
      'The demo target is ambiguous: DATABASE_URL and EDUNIC_DEMO_DATABASE_URL differ. Unset DATABASE_URL or make them equal.',
    );
  }

  return value;
}

function isLocalDemoUrl(value: string): boolean {
  // pg lets ?host= and similar options override the visible target.
  if (/[\s?#]/.test(value) || !URL.canParse(value)) {
    return false;
  }

  const url = new URL(value);

  return (
    ['postgres:', 'postgresql:'].includes(url.protocol) &&
    ['127.0.0.1', '[::1]'].includes(url.hostname) &&
    url.username !== '' &&
    /^\/edunic_demo(_[a-z0-9_]+)?$/.test(url.pathname)
  );
}

// The only way to get a connection for demo data. The content check covers
// what the URL cannot show: a loopback address can be a tunnel to production.
export async function openDemoDatabase(
  env: Record<string, string | undefined>,
): Promise<DemoDb & { databaseUrl: string }> {
  const databaseUrl = resolveDemoDatabaseUrl(env);
  const { db, pool } = createDb({ databaseUrl });

  try {
    await assertOnlyDemoData(pool);
  } catch (error) {
    await pool.end();
    throw error;
  }

  return { db, pool, databaseUrl };
}

async function assertOnlyDemoData(pool: DemoDb['pool']): Promise<void> {
  const { institution, users, students } = demoIdentity;
  const foreignRows: [table: string, query: string, values: unknown[]][] = [
    [
      'users',
      'SELECT 1 FROM users WHERE id::text <> ALL($1::text[]) LIMIT 1',
      [Object.values(users)],
    ],
    [
      'institutions',
      'SELECT 1 FROM institutions WHERE id::text <> $1 OR name IS DISTINCT FROM $2 LIMIT 1',
      [institution.id, institution.name],
    ],
    [
      'students',
      'SELECT 1 FROM students WHERE id::text <> ALL($1::text[]) LIMIT 1',
      [Object.values(students)],
    ],
  ];

  for (const [table, query, values] of foreignRows) {
    if (await hasRows(pool, query, values)) {
      throw new CliError(
        `Refused: ${table} holds records outside the demo data, so this may be an operational database. Nothing was changed.`,
      );
    }
  }
}

async function hasRows(
  pool: DemoDb['pool'],
  query: string,
  values: unknown[],
): Promise<boolean> {
  try {
    return (await pool.query(query, values)).rows.length > 0;
  } catch (error) {
    const code = (error as { code?: string }).code;

    // A database without migrations has no tables and so no records.
    if (code === UNDEFINED_TABLE) {
      return false;
    }

    throw new CliError(
      `Refused: the content of the demo database could not be verified (${code ?? 'unknown error'}). Nothing was changed.`,
    );
  }
}
