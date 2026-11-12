-- Check-in rules. Everything that writes attendance runs through these
-- functions, so the rules live in one place and the browser can't bypass them.
-- Errors are raised with short codes the app maps to messages:
--   not_officer, meeting_closed, invalid_method, student_not_found, invalid_link

-- Internal helpers live outside the public schema so the API never exposes them.
create schema if not exists private;

create function private.meeting_for_officer(p_meeting_id uuid) returns meetings
language plpgsql stable security definer set search_path = public as $$
declare
  m meetings;
begin
  select * into m from meetings where id = p_meeting_id;
  if not found or not is_club_officer(m.club_id) then
    raise exception 'not_officer';
  end if;
  return m;
end;
$$;

create function private.open_meeting_for_officer(p_meeting_id uuid) returns meetings
language plpgsql stable security definer set search_path = public as $$
declare
  m meetings := private.meeting_for_officer(p_meeting_id);
begin
  if m.closed_at is not null then
    raise exception 'meeting_closed';
  end if;
  return m;
end;
$$;

-- Records one check-in (idempotent) and makes the student a member of the
-- meeting's club. Returns the CheckInResult shape used by the app.
create function private.record_checkin(m meetings, s students, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  inserted int;
begin
  insert into memberships (club_id, student_id) values (m.club_id, s.id)
    on conflict do nothing;
  insert into checkins (meeting_id, student_id, method, recorded_by)
    values (m.id, s.id, p_method, current_email())
    on conflict (meeting_id, student_id) do nothing;
  get diagnostics inserted = row_count;
  return jsonb_build_object(
    'status', case when inserted = 1 then 'checked_in' else 'already_checked_in' end,
    'student', jsonb_build_object('id', s.id, 'first_name', s.first_name, 'last_name', s.last_name)
  );
end;
$$;

create function check_in_by_code(p_meeting_id uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m meetings := private.open_meeting_for_officer(p_meeting_id);
  s students;
begin
  select * into s from students where id_code = nullif(trim(p_code), '');
  if not found then
    return jsonb_build_object('status', 'unknown_code', 'student', null);
  end if;
  return private.record_checkin(m, s, 'scan');
end;
$$;

-- 'name' = student typed their name at the kiosk (meeting must be open).
-- 'manual' = officer fixed the list afterwards (allowed after the meeting ends).
create function check_in_student(p_meeting_id uuid, p_student_id uuid, p_method text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m meetings;
  s students;
begin
  if p_method = 'name' then
    m := private.open_meeting_for_officer(p_meeting_id);
  elsif p_method = 'manual' then
    m := private.meeting_for_officer(p_meeting_id);
  else
    raise exception 'invalid_method';
  end if;
  select * into s from students where id = p_student_id;
  if not found then
    raise exception 'student_not_found';
  end if;
  return private.record_checkin(m, s, p_method);
end;
$$;

-- First-time check-in. If the code already belongs to someone, check them in
-- instead. If p_link_student_id points at a name-only record, attach the code
-- to it rather than creating a duplicate student.
create function register_student(
  p_meeting_id uuid, p_code text, p_first text, p_last text, p_grade int, p_link_student_id uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  m meetings := private.open_meeting_for_officer(p_meeting_id);
  code text := nullif(trim(p_code), '');
  method text := case when nullif(trim(p_code), '') is null then 'name' else 'scan' end;
  s students;
begin
  if code is not null then
    select * into s from students where id_code = code;
    if found then
      return private.record_checkin(m, s, 'scan');
    end if;
  end if;

  if p_link_student_id is not null then
    select * into s from students where id = p_link_student_id and id_code is null for update;
    if not found then
      raise exception 'invalid_link';
    end if;
    if code is not null then
      update students set id_code = code where id = s.id returning * into s;
    end if;
    return private.record_checkin(m, s, method);
  end if;

  insert into students (id_code, first_name, last_name, grade)
    values (code, trim(p_first), trim(p_last), p_grade)
    returning * into s;
  return private.record_checkin(m, s, method);
end;
$$;

-- Exact name matches (case and spacing ignored) among this club's members,
-- plus name-only records from anywhere so a scanned ID can be linked to them.
-- Students with an ID in other clubs are never revealed.
create function find_name_matches(p_meeting_id uuid, p_first text, p_last text)
returns table (
  student_id uuid, first_name text, last_name text, grade int, has_id boolean, is_member boolean
)
language plpgsql stable security definer set search_path = public as $$
declare
  m meetings := private.meeting_for_officer(p_meeting_id);
  key text := lower(regexp_replace(trim(coalesce(p_first, '') || ' ' || coalesce(p_last, '')), '\s+', ' ', 'g'));
begin
  return query
    select s.id, s.first_name, s.last_name, s.grade, s.id_code is not null,
           exists (select 1 from memberships ms where ms.club_id = m.club_id and ms.student_id = s.id)
    from students s
    where s.name_key = key
      and (s.id_code is null
           or exists (select 1 from memberships ms where ms.club_id = m.club_id and ms.student_id = s.id))
    order by s.last_name, s.first_name;
end;
$$;

-- Starting a meeting closes any meeting the club left open (e.g. an officer
-- forgot to press End last week), so check-ins never land in the wrong one.
create function start_meeting(p_club_id uuid, p_title text, p_kind text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
begin
  if not is_club_officer(p_club_id) then
    raise exception 'not_officer';
  end if;
  update meetings set closed_at = now() where club_id = p_club_id and closed_at is null;
  insert into meetings (club_id, title, kind, opened_by)
    values (p_club_id, coalesce(nullif(trim(p_title), ''), 'Meeting'), p_kind, current_email())
    returning id into new_id;
  return new_id;
end;
$$;

create function end_meeting(p_meeting_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  m meetings := private.meeting_for_officer(p_meeting_id);
begin
  update meetings set closed_at = coalesce(closed_at, now()) where id = m.id;
  delete from kiosk_locks where meeting_id = m.id;
end;
$$;
