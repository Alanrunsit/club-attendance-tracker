'use server';

import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';

export type CreateState = { error?: string } | undefined;

export async function createClub(_prev: CreateState, formData: FormData): Promise<CreateState> {
  const { supabase } = await requireUser();
  const name = String(formData.get('name') ?? '').trim();
  if (!name) return { error: 'Give the club a name.' };
  if (name.length > 80) return { error: 'Keep the name under 80 characters.' };

  const { data: slug, error } = await supabase.rpc('create_club', { p_name: name });
  if (error) {
    if (error.message === 'invalid_name') return { error: 'The name needs at least one letter or number.' };
    if (error.message === 'not_admin') return { error: 'Only app admins can create clubs.' };
    return { error: "Couldn't create the club. Try again." };
  }
  redirect(`/c/${slug}/settings?needPin=1`);
}
