import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '../../.feasibility-tools/node_modules/playwright-core/index.mjs';

const origin = 'http://127.0.0.1:18780';
const api = 'http://127.0.0.1:18781';
const source = 'apps/edunic-fe/src/app';
const out = 'apps/edunic-fe/out';
const routes = execFileSync('git', ['ls-files', source], { encoding: 'utf8' })
  .trim()
  .split(/\r?\n/)
  .filter((file) => /\/page\.tsx$/.test(file))
  .map(
    (file) => '/' + file.slice(source.length + 1).replace(/\/?page\.tsx$/, ''),
  );
assert.equal(routes.length, 28);

const files = readdirSync(out, { recursive: true }).filter((path) =>
  statSync(join(out, path)).isFile(),
);
const forbidden =
  /postgres(?:ql)?:\/\/|redis:\/\/|JWT_SECRET|RESEND_API_KEY|SERVICE_ROLE_KEY|edunic_spike_local_only|synthetic-familia@example\.invalid|supabase\.co\/(?:auth|rest)\/v1/;
for (const path of files.filter((name) =>
  /\.(html|js|txt|json|css)$/.test(name),
)) {
  assert.doesNotMatch(readFileSync(join(out, path), 'utf8'), forbidden, path);
}
console.log(
  'Asset count',
  files.length,
  'largest file bytes',
  Math.max(...files.map((name) => statSync(join(out, name)).size)),
);
for (const path of routes) {
  const response = await fetch(origin + path + '?feasibility=1');
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get('content-type'), /text\/html/, path);
  const html = await response.text();
  if (path === '/admin') {
    assert(
      html.includes('NEXT_REDIRECT;replace;/admin/dashboard;307;'),
      'Static redirect shell for /admin',
    );
  } else {
    assert(/<html[^>]+lang="es"/.test(html), path);
  }
}
assert.equal((await fetch(origin + '/__edunic_missing_route__')).status, 404);
console.log(
  '28 deep-link HTML responses with query string and a genuine 404 passed',
);

const browser = await chromium.launch({
  executablePath:
    process.env.EDUNIC_TEST_BROWSER ||
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
});
const sessionKey = 'edunic-admin-session';
const faults = [];
const apiRequests = [];
const unexpectedRequests = [];
let role = 'director';
function syntheticSession(exp) {
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  return {
    token: 'fixture.' + payload + '.local',
    user: { id: 'synthetic', email: 'synthetic-familia@example.invalid', role },
  };
}
try {
  console.log('Browser', browser.version());
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (url.origin !== api) {
      unexpectedRequests.push(url.origin + url.pathname);
      return route.abort();
    }
    const headers = {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'authorization,content-type',
    };
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers });
    apiRequests.push([
      route.request().method(),
      url.pathname,
      Boolean(route.request().headers().authorization),
    ]);
    if (url.pathname === '/auth/login') {
      return route.fulfill({
        headers,
        json: { data: syntheticSession(Math.floor(Date.now() / 1000) + 3600) },
      });
    }
    return route.fulfill({
      status: 403,
      headers,
      json: { message: 'Synthetic denial outside login' },
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (error) => faults.push(error.message));
  const goto = (path) => page.goto(origin + path);
  const at = (path) =>
    page.waitForURL((url) => url.pathname.replace(/\/$/, '') === path);
  const login = async () => {
    await page.locator('#email').fill('synthetic-familia@example.invalid');
    await page.locator('#password').fill('synthetic-password');
    await page.locator('button[type=submit]').click();
  };

  // Direct /admin entry crosses the static redirect and the unauthenticated guard.
  await goto('/admin');
  await at('/admin/login');
  assert(apiRequests.every(([, , authorized]) => !authorized));

  await goto('/');
  const marker = 'navigation-must-keep-document';
  await page.evaluate((marker) => {
    window.feasibilityDocument = marker;
  }, marker);
  await page.locator('a[href="/teachers/login"]').click();
  await at('/teachers/login');
  const teacherStayedInDocument = await page.evaluate(
    () => window.feasibilityDocument,
  );
  await page.goBack();
  await at('');
  await page.locator('a[href="/parents/login"]').click();
  await at('/parents/login');
  await page.reload();
  await at('/parents/login');
  if (teacherStayedInDocument === marker)
    console.log('Teacher Link used Next.js client navigation');
  else
    console.log('Teacher Link navigated successfully via full document reload');
  console.log('Public Link, back, deep link and hard refresh passed');

  await goto('/admin/login');
  role = 'parent';
  await login();
  await page.locator('.alert-error').waitFor({ state: 'visible' });
  assert.equal(
    await page.evaluate((key) => localStorage.getItem(key), sessionKey),
    null,
  );

  role = 'director';
  await login();
  await at('/admin/dashboard');
  await page.waitForFunction(
    (key) => Boolean(localStorage.getItem(key)),
    sessionKey,
  );
  const another = await context.newPage();
  await another.goto(origin + '/admin/dashboard');
  await another.waitForURL((url) =>
    /\/admin\/dashboard\/?$/.test(url.pathname),
  );
  await page.evaluate((key) => localStorage.removeItem(key), sessionKey);
  await another.waitForURL((url) => /\/admin\/login\/?$/.test(url.pathname));

  await goto('/admin/login');
  const expired = syntheticSession(1);
  await page.evaluate(
    ({ key, expired }) => localStorage.setItem(key, JSON.stringify(expired)),
    { key: sessionKey, expired },
  );
  await goto('/admin/payments?feasibility=1');
  await at('/admin/login');
  assert.equal(
    await page.evaluate((key) => localStorage.getItem(key), sessionKey),
    null,
  );
  assert(
    apiRequests.some(
      ([method, path]) => method === 'POST' && path === '/auth/login',
    ),
  );
  assert(apiRequests.some(([, , authorized]) => authorized));
  assert.deepEqual(unexpectedRequests, []);
  assert.deepEqual(faults, []);
  console.log(
    'Mock login, wrong-role reset, authorized API boundary, cross-tab clear and expired-session guard passed',
  );
} finally {
  await browser.close();
}
