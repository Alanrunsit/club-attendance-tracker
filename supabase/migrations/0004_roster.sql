-- Advisor uploads a roster so students are recognized on their first scan.
-- p_rows: [{ first_name, last_name, id_code, grade }], already validated by
-- parseRoster() in the browser. Matches on id_code: existing students are
-- updated, never duplicated. Everyone becomes a member of the club.
create function import_roster(p_club_id uuid, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  sid uuid;
  was_new boolean;
  created int := 0;
  updated int := 0;
begin
  if not is_club_officer(p_club_id) then
    raise exception 'not_officer';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into students (id_code, first_name, last_name, grade)
      values (trim(r ->> 'id_code'), trim(r ->> 'first_name'), trim(r ->> 'last_name'), (r ->> 'grade')::int)
      on conflict (id_code) do update
        set first_name = excluded.first_name, last_name = excluded.last_name, grade = excluded.grade
      returning id, (xmax = 0) into sid, was_new;
    if was_new then created := created + 1; else updated := updated + 1; end if;
    insert into memberships (club_id, student_id) values (p_club_id, sid) on conflict do nothing;
  end loop;
  return jsonb_build_object('created', created, 'updated', updated);
end;
$$;
