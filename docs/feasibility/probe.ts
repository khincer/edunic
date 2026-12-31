import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import {
  hashPassword,
  verifyPassword,
} from '../../libs/domain/src/auth/application/password';
import { PaymentsPdfService } from '../../libs/domain/src/payments/application/payments-pdf.service';
import { ReportsPdfService } from '../../libs/domain/src/reports/application/reports-pdf.service';
import { password, receipt, report, wrongPassword } from './fixtures.mjs';

const api = 'http://127.0.0.1:18781';
const pdfAlias = 'http://127.0.0.1:18784';
const send = async (url: string, init?: RequestInit) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
const timed = async (fn: () => Promise<unknown> | unknown, n = 15) => {
  const samples: number[] = [];
  for (let i = 0; i < n; i++) {
    const start = performance.now();
    await fn();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  return [0.5, 0.95].map((p) =>
    Number(samples[Math.ceil(p * n) - 1].toFixed(1)),
  );
};

const pdfShape = (pdf: Buffer) => {
  assert.match(pdf.subarray(0, 8).toString(), /^%PDF-/);
  assert.match(pdf.subarray(-64).toString(), /%%EOF\s*$/);
  return {
    bytes: pdf.length,
    pages: (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length,
  };
};

async function check() {
  const bridge = await send(api + '/bridge');
  assert.equal(bridge.status, 202);
  assert.equal(bridge.headers.get('x-feasibility'), 'node-http');
  assert.equal(await bridge.text(), 'synthetic stream');
  const nodeHash = hashPassword(password);
  const worker = await send(api + '/hash');
  assert.equal(worker.status, 200);
  const { hash, accepts, rejects } = await worker.json();
  assert.equal(accepts && rejects, true);
  assert.match(hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(verifyPassword(password, hash), true);
  assert.equal(verifyPassword(wrongPassword, hash), false);
  const verifyOnWorker = () =>
    send(api + '/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hash: nodeHash }),
    });
  assert.deepEqual(await (await verifyOnWorker()).json(), {
    accepts: true,
    rejects: true,
  });
  console.log(
    'Node/worker cross-verification, wrong password rejection and Node HTTP streaming passed',
  );
  console.log(
    'Native hash creation p50/p95 ms',
    await timed(() => hashPassword(password)),
  );
  console.log(
    'Native single verification p50/p95 ms',
    await timed(() => verifyPassword(password, nodeHash)),
  );
  console.log(
    'Worker loopback /verify (two verifications) wall p50/p95 ms',
    await timed(async () => {
      assert.equal((await (await verifyOnWorker()).json()).accepts, true);
    }),
  );

  const fixtures = {
    receipt: () => new PaymentsPdfService().renderPaymentReceiptPdf(receipt),
    report: () =>
      new ReportsPdfService().renderStudentAcademicSummaryPdf(report(12)),
    large: () =>
      new ReportsPdfService().renderStudentAcademicSummaryPdf(report(120)),
  };
  for (const [name, render] of Object.entries(fixtures)) {
    console.log(
      'Native PDF',
      name,
      pdfShape(await render()),
      'p50/p95 ms',
      await timed(render),
    );
    const standard = await send(api + '/pdf/' + name);
    assert.equal(
      standard.status,
      500,
      'Expected default Worker font-loading regression for ' + name,
    );
    console.log(
      'Default Worker PDF',
      name,
      standard.status,
      standard.ok
        ? pdfShape(Buffer.from(await standard.arrayBuffer()))
        : (await standard.text()).split('\n')[0],
    );
    const standalone = await send(pdfAlias + '/pdf/' + name);
    assert.equal(standalone.status, 200, 'Worker standalone PDF ' + name);
    assert.equal(standalone.headers.get('content-type'), 'application/pdf');
    assert.equal(
      standalone.headers.get('content-disposition'),
      'attachment; filename="' + name + '.pdf"',
    );
    const result = pdfShape(Buffer.from(await standalone.arrayBuffer()));
    assert.equal(result.pages, pdfShape(await render()).pages);
    console.log(
      'Worker standalone PDF',
      name,
      standalone.status,
      result,
      'loopback wall p50/p95 ms',
      await timed(async () => {
        const response = await send(pdfAlias + '/pdf/' + name);
        assert.equal(response.status, 200);
        await response.arrayBuffer();
      }),
    );
  }

  const database = await send(api + '/database');
  assert.equal(database.status, 200);
  assert.deepEqual(await database.json(), {
    school: 'edunic_spike',
    role: 'edunic_spike',
    rolledBack: true,
  });
  const id = randomUUID();
  const expired = api + '/ledger/' + randomUUID();
  const ledger = api + '/ledger/' + id;
  assert.equal((await send(ledger, { method: 'POST' })).status, 200);
  assert.deepEqual(await (await send(ledger)).json(), {
    generation: 0,
    done: false,
  });
  assert.equal(
    (await send(expired + '?expired=1', { method: 'POST' })).status,
    200,
  );
  assert.deepEqual(await (await send(expired)).json(), {
    generation: 4,
    done: false,
  });
  const cron =
    api + '/cdn-cgi/local/scheduled?cron=' + encodeURIComponent('*/15 * * * *');
  const triggers = await Promise.all([send(cron), send(cron)]);
  for (const response of triggers)
    assert.equal(response.status, 200, await response.text());
  const deadline = Date.now() + 8000;
  let state;
  do {
    state = await (await send(ledger)).json();
    if (state?.done && (await (await send(expired)).json())?.done) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  } while (Date.now() < deadline);
  assert.deepEqual(state, { generation: 1, done: true });
  assert.deepEqual(await (await send(expired)).json(), {
    generation: 5,
    done: true,
  });
  assert.equal((await send(cron)).status, 200);
  assert.deepEqual(await (await send(ledger)).json(), state);
  console.log(
    'Postgres role, rollback, bounded Cron claim, expired-lease recovery, Queue acknowledgement and completed-item suppression passed',
  );
}

check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
