// tools/ is not an Nx project, so the scripts are imported by path.
// eslint-disable-next-line @nx/enforce-module-boundaries
import { resolveDemoDatabaseUrl } from '../../../../tools/demo-target';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { getCliErrorMessage } from '../../../../tools/cli-utils';

const DEMO = 'postgres://demo_user:s3cret-pass@127.0.0.1:5432/edunic_demo';

function refusal(env: Record<string, string | undefined>): string {
  try {
    resolveDemoDatabaseUrl(env);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('Expected the demo target to be refused');
}

describe('demo database target', () => {
  it.each([
    DEMO,
    'postgresql://demo_user@127.0.0.1/edunic_demo',
    'postgres://demo_user:s3cret-pass@[::1]:5432/edunic_demo',
    'postgres://demo_user:s3cret-pass@127.0.0.1:55447/edunic_demo_sales_2',
  ])('accepts an explicit loopback demo database: %s', (url) => {
    expect(resolveDemoDatabaseUrl({ EDUNIC_DEMO_DATABASE_URL: url })).toBe(url);
  });

  it('accepts a DATABASE_URL that names the same target', () => {
    expect(
      resolveDemoDatabaseUrl({
        NODE_ENV: 'development',
        EDUNIC_DEMO_DATABASE_URL: DEMO,
        DATABASE_URL: DEMO,
      })
    ).toBe(DEMO);
  });

  it.each([undefined, ''])(
    'never falls back to DATABASE_URL when the variable is %p',
    (value) => {
      expect(
        refusal({ EDUNIC_DEMO_DATABASE_URL: value, DATABASE_URL: DEMO })
      ).toContain('EDUNIC_DEMO_DATABASE_URL');
    }
  );

  it.each(['production', 'Production', ' production '])(
    'refuses NODE_ENV=%p',
    (mode) => {
      expect(
        refusal({ NODE_ENV: mode, EDUNIC_DEMO_DATABASE_URL: DEMO })
      ).toContain('production');
    }
  );

  it('refuses a DATABASE_URL that differs as ambiguous', () => {
    expect(
      refusal({
        EDUNIC_DEMO_DATABASE_URL: DEMO,
        DATABASE_URL: 'postgres://owner:other-pass@127.0.0.1:5432/edunic',
      })
    ).toContain('ambiguous');
  });

  it.each([
    ['not a URL', 'edunic_demo s3cret-pass'],
    ['another protocol', 'mysql://demo_user:s3cret-pass@127.0.0.1/edunic_demo'],
    ['a socket', 'socket://demo_user:s3cret-pass@127.0.0.1/edunic_demo'],
    ['localhost', 'postgres://demo_user:s3cret-pass@localhost/edunic_demo'],
    ['a remote host', 'postgres://demo_user:s3cret-pass@db.example.com/edunic_demo'],
    ['another loopback spelling', 'postgres://demo_user:s3cret-pass@127.1/edunic_demo'],
    ['a loopback-looking host', 'postgres://demo_user:s3cret-pass@127.0.0.1.example.com/edunic_demo'],
    ['a loopback-looking user', 'postgres://127.0.0.1:s3cret-pass@db.example.com/edunic_demo'],
    ['no host', 'postgres://demo_user:s3cret-pass@/edunic_demo'],
    ['no username', 'postgres://127.0.0.1/edunic_demo'],
    ['a host override', `${DEMO}?host=db.example.com`],
    ['a port override', `${DEMO}?port=6543`],
    ['an empty query', `${DEMO}?`],
    ['a hash', `${DEMO}#s3cret-pass`],
    ['an empty hash', `${DEMO}#`],
    ['whitespace', ` ${DEMO}`],
    ['no database', 'postgres://demo_user:s3cret-pass@127.0.0.1'],
    ['the CI database', 'postgres://demo_user:s3cret-pass@127.0.0.1/edunic_ci'],
    ['the operational database', 'postgres://demo_user:s3cret-pass@127.0.0.1/edunic'],
    ['the compose database', 'postgres://demo_user:s3cret-pass@127.0.0.1/edu_platform'],
    ['a demo suffix', 'postgres://demo_user:s3cret-pass@127.0.0.1/production_edunic_demo'],
    ['a glued suffix', 'postgres://demo_user:s3cret-pass@127.0.0.1/edunic_demoprod'],
    ['an empty suffix', 'postgres://demo_user:s3cret-pass@127.0.0.1/edunic_demo_'],
    ['upper case', 'postgres://demo_user:s3cret-pass@127.0.0.1/Edunic_Demo'],
    ['an encoded name', 'postgres://demo_user:s3cret-pass@127.0.0.1/edunic%5Fdemo'],
    ['a nested path', 'postgres://demo_user:s3cret-pass@127.0.0.1/edunic_demo/edunic'],
  ])('refuses %s without echoing the URL', (_name, url) => {
    const message = refusal({ EDUNIC_DEMO_DATABASE_URL: url });

    expect(message).toContain('EDUNIC_DEMO_DATABASE_URL');
    expect(message).not.toContain('s3cret-pass');
    expect(message).not.toContain('demo_user');
    expect(message).not.toContain('example.com');
  });

  it('keeps both URLs out of the mismatch message', () => {
    const message = refusal({
      EDUNIC_DEMO_DATABASE_URL: DEMO,
      DATABASE_URL: 'postgres://owner:other-pass@db.example.com/edunic',
    });
    expect(message).not.toMatch(/s3cret-pass|other-pass|owner|example\.com/);
  });
});

describe('missing schema hint', () => {
  it('points operational setup at school:provision and marks the seed demo-only', () => {
    const message = getCliErrorMessage(
      Object.assign(new Error('relation "users" does not exist'), {
        code: '42P01',
      })
    );

    expect(message).toContain('npm run db:migrate');
    expect(message).toMatch(/operational.*school:provision/i);
    expect(message).toMatch(/demo.*db:seed/i);
    expect(message).not.toContain('seed the local school');
  });
});
