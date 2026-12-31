import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { SchoolSetup } from '../schemas/provision-school.schemas.js';

type OwnedProfile = Omit<SchoolSetup, 'directorEmail'> & {
  directorEmail: string | null;
  role: string | null;
  passwordHash: string | null;
};

export class SchoolSetupRepository {
  constructor(private readonly db: NodePgDatabase) {}

  withLockedInstallation<T>(operation: (tx: LockedInstallation) => Promise<T>) {
    return this.db.transaction(
      async (tx) => {
        // Serialize the empty-state decision with every writer to these tables.
        // Ordinary reads continue; after a wait READ COMMITTED sees the winner.
        await tx.execute(sql`lock table public.institutions, public.users, public.user_roles
        in share row exclusive mode`);
        return operation(new LockedInstallation(tx));
      },
      { isolationLevel: 'read committed' },
    );
  }
}

class LockedInstallation {
  constructor(private readonly db: Pick<NodePgDatabase, 'execute'>) {}

  async readProfile() {
    const result = await this.db.execute<OwnedProfile>(sql`
      select i.name, i.timezone, i.currency, i.sender_name as "senderName",
             i.reply_to_email as "replyToEmail", u.email as "directorEmail",
             u.password_hash as "passwordHash", r.role
      from public.institutions i
      left join public.users u on u.id = i.first_director_id
        -- Login resolves email case-insensitively. Ambiguous credentials cannot prove ownership.
        and not exists (select 1 from public.users other
                        where lower(other.email) = lower(u.email) and other.id <> u.id)
      left join public.user_roles r on r.user_id = u.id
      limit 2`);
    if (result.rows.length > 1) throw new Error('Ambiguous installation');
    return result.rows[0];
  }

  async hasAccounts() {
    const result = await this.db.execute(
      sql`select 1 from public.users limit 1`,
    );
    return result.rows.length !== 0;
  }

  async create(profile: SchoolSetup, hash: string) {
    const result = await this.db.execute<{ id: string }>(sql`
      insert into public.users (email, password_hash)
      values (${profile.directorEmail}, ${hash}) returning id`);
    const id = result.rows[0].id;
    await this.db.execute(
      sql`insert into public.user_roles (user_id, role) values (${id}, 'director')`,
    );
    await this.db.execute(sql`
      insert into public.institutions (name, timezone, currency, sender_name, reply_to_email, first_director_id)
      values (${profile.name}, ${profile.timezone}, ${profile.currency}, ${profile.senderName}, ${profile.replyToEmail}, ${id})`);
  }
}
