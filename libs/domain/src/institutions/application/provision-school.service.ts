import {
  hashPassword,
  verifyPassword,
} from '../../auth/application/password.js';
import { SchoolSetupRepository } from '../infrastructure/school-setup.repository.js';
import { schoolSetupSchema } from '../schemas/provision-school.schemas.js';

export class SchoolSetupConflict extends Error {}

// A retry is a read-only ownership check. It may never repair or adopt an
// account, including after a later password rotation or profile/role change.
export async function provisionSchool(
  repository: SchoolSetupRepository,
  input: unknown,
  password: string,
) {
  const profile = schoolSetupSchema.parse(input);
  return repository.withLockedInstallation(async (tx) => {
    const existing = await tx.readProfile();
    if (existing) {
      if (
        existing.name !== profile.name ||
        existing.timezone !== profile.timezone ||
        existing.currency !== profile.currency ||
        existing.senderName !== profile.senderName ||
        existing.replyToEmail !== profile.replyToEmail ||
        existing.directorEmail !== profile.directorEmail ||
        existing.role !== 'director' ||
        !existing.passwordHash ||
        !verifyPassword(password, existing.passwordHash)
      ) {
        throw new SchoolSetupConflict();
      }
      return 'already provisioned';
    }
    if (await tx.hasAccounts()) throw new SchoolSetupConflict();
    await tx.create(profile, hashPassword(password));
    return 'provisioned';
  });
}
