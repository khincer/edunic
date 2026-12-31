import { execSync } from 'node:child_process';
import dotenv from 'dotenv';
import { getCliErrorMessage, parseFlags, renderHelp } from './cli-utils.js';
import { openDemoDatabase } from './demo-target.js';

async function main() {
  dotenv.config();

  const flags = parseFlags(process.argv.slice(2), []);

  if (flags.help) {
    renderHelp(
      'Drop, recreate, and reseed a local demo database. Never use it for a real school.',
      ['EDUNIC_DEMO_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/edunic_demo npm run db:reset'],
      [],
    );
    return;
  }

  const { databaseUrl, pool } = await openDemoDatabase(process.env);
  await pool.end();

  // drizzle-kit reads DATABASE_URL; the seed checks that both URLs agree.
  const options = {
    stdio: 'inherit' as const,
    env: { ...process.env, DATABASE_URL: databaseUrl },
  };

  console.log('Resetting database...');
  execSync('npx drizzle-kit drop --config=libs/db/src/drizzle.config.ts', options);
  execSync('npx drizzle-kit migrate --config=libs/db/src/drizzle.config.ts', options);
  execSync('npx tsx tools/seed.ts', options);

  console.log('Database reset complete.');
}

main().catch((error) => {
  console.error('Reset failed:', getCliErrorMessage(error));
  process.exitCode = 1;
});
