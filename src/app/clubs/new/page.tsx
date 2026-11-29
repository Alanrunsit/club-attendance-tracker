import { notFound } from 'next/navigation';
import { isAppAdmin, kioskLock, redirectIfLocked, requireUser } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { CreateClubForm } from './CreateClubForm';

// App admins only. Everyone else gets a 404, like any club they don't run.
export default async function NewClubPage() {
  const { supabase, email } = await requireUser();
  const [lock, admin] = await Promise.all([kioskLock(supabase), isAppAdmin(supabase, email)]);
  redirectIfLocked(lock);
  if (!admin) notFound();

  return (
    <>
      <TopBar email={email} />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-8 pb-16 sm:px-6 sm:pt-10">
        <h1 className="display text-3xl font-semibold">Create a club</h1>
        <p className="mt-2 text-ink-2">
          You&apos;ll be its first advisor. Next you&apos;ll set a kiosk PIN, then add other officers by email.
          Students already in the system are recognized the first time they scan in here.
        </p>
        <CreateClubForm />
      </main>
    </>
  );
}
