-- App admins create clubs. The creator becomes the club's first advisor in
-- the same transaction, so there's never a club nobody can run.
-- Slug rule must stay in sync with slugify() in src/lib/csv.ts.
create function create_club(p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare
  base text := trim(both '-' from regexp_replace(lower(trim(coalesce(p_name, ''))), '[^a-z0-9]+', '-', 'g'));
  candidate text;
  n int := 1;
  new_id uuid;
begin
  if not is_app_admin() then
    raise exception 'not_admin';
  end if;
  if base = '' then
    raise exception 'invalid_name';
  end if;

  candidate := base;
  while exists (select 1 from clubs where slug = candidate) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;

  insert into clubs (name, slug) values (trim(p_name), candidate) returning id into new_id;
  insert into club_officers (club_id, email, role) values (new_id, current_email(), 'advisor');
  return candidate;
end;
$$;
