// npm run seed: idempotent bootstrap for a fresh database.
// Creates Code Club and makes SEED_ADMIN_EMAIL an app admin and its advisor.
import { adminClient, ensureClub, must, requireEnv } from './admin';

async function main() {
  const db = adminClient();
  const adminEmail = requireEnv('SEED_ADMIN_EMAIL').toLowerCase();

  const club = await ensureClub('Code Club', 'code-club');
  must(await db.from('app_admins').upsert({ email: adminEmail }), 'app admin');
  must(
    await db
      .from('club_officers')
      .upsert({ club_id: club.id, email: adminEmail, role: 'advisor' }, { onConflict: 'club_id,email' }),
    'advisor',
  );
  console.log(`Seeded Code Club (code-club) with advisor ${adminEmail}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
