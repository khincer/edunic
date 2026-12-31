import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import { sql } from 'drizzle-orm';
import { createServer } from 'node:http';
import { createDb } from '../../libs/db/src/create-db';
import {
  hashPassword,
  verifyPassword,
} from '../../libs/domain/src/auth/application/password';
import { PaymentsPdfService } from '../../libs/domain/src/payments/application/payments-pdf.service';
import { ReportsPdfService } from '../../libs/domain/src/reports/application/reports-pdf.service';
import { password, receipt, report, wrongPassword } from './fixtures.mjs';

async function withDb<T>(
  run: (db: ReturnType<typeof createDb>['db']) => Promise<T>,
) {
  const { db, pool } = createDb({
    databaseUrl: env.SCHOOL_DB.connectionString,
  });
  try {
    return await run(db);
  } finally {
    await pool.end();
  }
}

const database = () =>
  withDb(async (db) => {
    const visible = await db.execute(
      sql`select current_database() as school, current_user as role`,
    );
    await db
      .transaction(async (tx) => {
        await tx.execute(
          sql`insert into feasibility_delivery (id) values ('rollback')`,
        );
        tx.rollback();
      })
      .catch((error) => {
        if (!(error instanceof Error) || error.message !== 'Rollback')
          throw error;
      });
    const rolledBack = await db.execute(
      sql`select id from feasibility_delivery where id = 'rollback'`,
    );
    return { ...visible.rows[0], rolledBack: rolledBack.rowCount === 0 };
  });

const record = (id: string, expired: boolean) =>
  withDb(async (db) => {
    // Simulate a missing broker message and, optionally, an earlier expired claim.
    await db.execute(sql`
    insert into feasibility_delivery (id, generation, lease_until)
    values (${id}, ${expired ? 4 : 0}, now() - interval '1 second')
    on conflict do nothing
  `);
    return { id };
  });
const outcome = (id: string) =>
  withDb(async (db) => {
    const result = await db.execute(
      sql`select generation, done from feasibility_delivery where id = ${id}`,
    );
    return result.rows[0] ?? null;
  });

const server = createServer((req, res) => {
  if (req.url === '/bridge') {
    res.writeHead(202, {
      'Content-Type': 'text/plain',
      'X-Feasibility': 'node-http',
    });
    res.write('synthetic ');
    res.end('stream');
    return;
  }
  res.writeHead(404).end();
});
const bridge = httpServerHandler(server);

export default {
  async fetch(request: Request, bindings: unknown, ctx: unknown) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === '/bridge') return bridge.fetch(request, bindings, ctx);
    if (path === '/hash') {
      const hash = hashPassword(password);
      return Response.json({
        hash,
        accepts: verifyPassword(password, hash),
        rejects: !verifyPassword(wrongPassword, hash),
      });
    }
    if (path === '/verify' && request.method === 'POST') {
      const { hash } = (await request.json()) as { hash: string };
      return Response.json({
        accepts: verifyPassword(password, hash),
        rejects: !verifyPassword(wrongPassword, hash),
      });
    }
    if (path.startsWith('/pdf/')) {
      const name = path.slice('/pdf/'.length);
      const pdf =
        name === 'receipt'
          ? await new PaymentsPdfService().renderPaymentReceiptPdf(receipt)
          : await new ReportsPdfService().renderStudentAcademicSummaryPdf(
              report(name === 'large' ? 120 : 12),
            );
      return new Response(pdf, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="' + name + '.pdf"',
        },
      });
    }
    if (path === '/database') return Response.json(await database());
    if (path.startsWith('/ledger/')) {
      const id = path.slice('/ledger/'.length);
      return Response.json(
        request.method === 'POST'
          ? await record(id, url.searchParams.has('expired'))
          : await outcome(id),
      );
    }
    return new Response(null, { status: 404 });
  },
  async scheduled() {
    const claims = await withDb(async (db) =>
      db.transaction(async (tx) =>
        tx.execute(sql`
      with due as (
        select id from feasibility_delivery where not done and lease_until <= now()
        order by id limit 5 for update skip locked
      )
      update feasibility_delivery as d
      set generation = d.generation + 1, lease_until = now() + interval '2 seconds'
      from due where d.id = due.id
      returning d.id, d.generation
    `),
      ),
    );
    for (const claim of claims.rows) {
      await env.JOBS.send(claim);
    }
  },
  async queue(batch: {
    messages: Array<{ body: { id: string; generation: number }; ack(): void }>;
  }) {
    await withDb(async (db) => {
      for (const message of batch.messages) {
        const { id, generation } = message.body;
        await db.execute(sql`
          update feasibility_delivery set done = true
          where id = ${id} and generation = ${generation} and not done
        `);
        message.ack();
      }
    });
  },
};
