import { constants } from 'node:fs';
import { open, writeFile } from 'node:fs/promises';
import { ZodError } from 'zod';
import { createDb } from '../libs/db/src/create-db.js';
import { generateTemporaryPassword } from '../libs/domain/src/auth/application/password.js';
import {
  provisionSchool,
  SchoolSetupConflict,
} from '../libs/domain/src/institutions/application/provision-school.service.js';
import { SchoolSetupRepository } from '../libs/domain/src/institutions/infrastructure/school-setup.repository.js';

class InputError extends Error {}

function localDatabaseUrl() {
  const value = process.env.EDUNIC_SETUP_DATABASE_URL;
  if (!value) throw new InputError('Set EDUNIC_SETUP_DATABASE_URL explicitly.');
  const url = new URL(value);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', '[::1]'].includes(url.hostname) ||
    !url.username ||
    !/^\/[a-zA-Z0-9_-]+$/.test(url.pathname) ||
    url.search ||
    url.hash
  ) {
    throw new InputError(
      'Specify a loopback PostgreSQL URL with a database and user, without options.',
    );
  }
  return value;
}

async function readProfile() {
  if (process.stdin.isTTY)
    throw new InputError('Pipe a protected profile JSON document to stdin.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 16384) throw new InputError('Profile input is too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function readCredential(path: string) {
  const file = await open(
    path,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0),
  );
  try {
    const stat = await file.stat();
    if (
      !stat.isFile() ||
      stat.size !== 24 ||
      (process.platform !== 'win32' && stat.mode & 0o077)
    ) {
      throw new InputError('Use a private file created by --new-credential.');
    }
    const password = await file.readFile('utf8');
    if (!/^[A-Za-z0-9_-]{24}$/.test(password))
      throw new InputError('Invalid credential file.');
    return password;
  } finally {
    await file.close();
  }
}

async function main() {
  const [mode, path, ...extra] = process.argv.slice(2);
  if (mode === '--help' && !path) {
    console.log(
      'school:provision -- --new-credential FILE | --apply FILE < profile.json',
    );
    return;
  }
  if (!path || extra.length) throw new InputError('See --help for usage.');
  if (mode === '--new-credential') {
    await writeFile(path, generateTemporaryPassword(), {
      flag: 'wx',
      mode: 0o600,
    });
    console.log('Private initial credential created.');
    return;
  }
  if (mode !== '--apply') throw new InputError('See --help for usage.');
  const databaseUrl = localDatabaseUrl();
  const input = await readProfile();
  const password = await readCredential(path);
  const { db, pool } = createDb({ databaseUrl });
  try {
    console.log(
      await provisionSchool(new SchoolSetupRepository(db), input, password),
    );
  } finally {
    await pool.end();
  }
}

// pg/Drizzle, filesystem and parser errors may contain SQL parameters, input
// fragments or local paths. Only operator-safe messages cross the CLI boundary.
main().catch((error: unknown) => {
  if (error instanceof InputError) console.error(error.message);
  else if (error instanceof SchoolSetupConflict)
    console.error('Setup conflicts with existing ownership or configuration.');
  else if (error instanceof ZodError || error instanceof SyntaxError)
    console.error('Invalid school profile input.');
  else
    console.error(
      'Setup failed. Check the local target, migration, permissions and protected files.',
    );
  process.exitCode = 1;
});
