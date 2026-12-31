import childProcess from 'node:child_process';
import type { FastifyInstance, InjectOptions } from 'fastify';
import { sql } from 'drizzle-orm';
import { db } from '@edunic/source/db';
import { ADMIN_ROLES } from '@edunic/source/domain/authorization';
import { createTestApp } from '../helpers/app.js';
import { createAuthHeaders } from '../helpers/auth.js';
import { resetTestDatabase } from '../helpers/db.js';
import {
  createInstitutionFixture,
  createUserFixture,
} from '../helpers/fixtures.js';

// POST /admin/bootstrap used to run migrations and the demo seed against
// DATABASE_URL for any administrator. No HTTP route may do either.
const LAUNCHERS = [
  'exec',
  'execFile',
  'execFileSync',
  'execSync',
  'fork',
  'spawn',
  'spawnSync',
] as const;

const NOT_FOUND = { error: 'Not Found' };

// Row count of every table, the migration journal included.
async function rowCounts() {
  const result = await db.execute(sql`
    SELECT schemaname || '.' || tablename AS name,
           (xpath('/row/n/text()', query_to_xml(
             format('SELECT count(*) AS n FROM %I.%I', schemaname, tablename),
             false, true, '')))[1]::text AS rows
      FROM pg_tables
     WHERE schemaname IN ('public', 'drizzle')
     ORDER BY 1`);
  return result.rows;
}

describe.each(['test', 'production'])(
  'demo bootstrap over HTTP is refused (NODE_ENV=%s)',
  (mode) => {
    const previousMode = process.env.NODE_ENV;
    let app: FastifyInstance;
    let launchers: jest.SpyInstance[];

    beforeAll(async () => {
      process.env.NODE_ENV = mode;
      app = await createTestApp();
    });

    beforeEach(async () => {
      await resetTestDatabase();
      await createInstitutionFixture();
      // Throwing keeps a regression from seeding the test database for real.
      launchers = LAUNCHERS.map((name) =>
        jest.spyOn(childProcess, name).mockImplementation(() => {
          throw new Error(`${name} must not be called`);
        })
      );
    });

    afterEach(async () => {
      jest.restoreAllMocks();
      await resetTestDatabase();
    });

    afterAll(async () => {
      process.env.NODE_ENV = previousMode;
      await app.close();
    });

    async function expectRefusal(
      request: InjectOptions,
      status = 404,
      body: Record<string, unknown> = NOT_FOUND
    ) {
      const before = await rowCounts();
      const response = await app.inject({
        method: 'POST',
        url: '/admin/bootstrap',
        ...request,
      });

      expect(response.statusCode).toBe(status);
      expect(response.json()).toMatchObject(body);
      expect(await rowCounts()).toEqual(before);
      for (const launcher of launchers) {
        expect(launcher).not.toHaveBeenCalled();
      }
    }

    it('refuses an anonymous request', async () => {
      await expectRefusal({});
    });

    it.each([...ADMIN_ROLES, 'teacher', 'parent'] as const)('refuses the %s role', async (role) => {
      const user = await createUserFixture({ role });
      await expectRefusal({
        headers: await createAuthHeaders({ userId: user.id }),
        payload: {},
      });
    });

    it.each([
      ['garbage', 'Bearer not-a-token'],
      [
        'an unsigned director claim',
        `Bearer ${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{"sub":"70000000-0000-0000-0000-000000000001","role":"director"}').toString('base64url')}.`,
      ],
      ['another scheme', 'Basic YWRtaW46YWRtaW4='],
    ])('refuses a forged authorization header: %s', async (_name, value) => {
      await expectRefusal({ headers: { authorization: value } });
    });

    it('refuses forged target, mode and role input from a director', async () => {
      const user = await createUserFixture({ role: 'director' });
      await expectRefusal({
        url: '/admin/bootstrap?demo=true&force=1',
        headers: {
          ...(await createAuthHeaders({ userId: user.id })),
          'x-role': 'director',
          'x-demo-mode': 'true',
          'x-http-method-override': 'POST',
          'idempotency-key': 'forged-bootstrap',
        },
        payload: {
          demo: true,
          mode: 'demo',
          databaseUrl: 'postgres://u:p@127.0.0.1/edunic_demo',
          command: 'npx tsx tools/seed.ts',
        },
      });
    });

    // The body parser rejects the request before routing can answer 404.
    it('refuses a malformed JSON body from a director', async () => {
      const user = await createUserFixture({ role: 'director' });
      await expectRefusal(
        {
          headers: {
            ...(await createAuthHeaders({ userId: user.id })),
            'content-type': 'application/json',
          },
          payload: '{"demo": tru',
        },
        400,
        { code: 'VALIDATION_ERROR' }
      );
    });

    it.each(['GET', 'PUT', 'PATCH', 'DELETE'] as const)(
      'refuses %s from a director',
      async (method) => {
        const user = await createUserFixture({ role: 'director' });
        await expectRefusal({
          method,
          headers: await createAuthHeaders({ userId: user.id }),
        });
      }
    );

    it('registers no route under /admin', () => {
      expect(app.printRoutes({ commonPrefix: false })).not.toMatch(
        /admin\/|bootstrap|seed|migrat/i
      );
    });
  }
);
