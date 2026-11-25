import { requireOfficer } from '@/lib/auth';

export default async function ClubHomePage({ params }: PageProps<'/c/[slug]'>) {
  const { slug } = await params;
  const { club } = await requireOfficer(slug);

  return (
    <div>
      <h1 className="text-2xl font-semibold">{club.name}</h1>
    </div>
  );
}
