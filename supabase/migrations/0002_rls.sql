-- Who is asking, and what they may see. Every table has RLS on; anything
-- without a policy is denied. Writes that change attendance go through the
-- security definer functions in later migrations, never direct inserts.

create function current_email() returns text
language sql stable as $$
  select lower(nullif(auth.jwt() ->> 'email', ''))
$$;

create function is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where email = current_email())
$$;

create function is_club_officer(p_club_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from club_officers where club_id = p_club_id and email = current_email()
  )
$$;

create function is_club_advisor(p_club_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from club_officers
    where club_id = p_club_id and email = current_email() and role = 'advisor'
  )
$$;

alter table clubs enable row level security;
alter table app_admins enable row level security;
alter table club_officers enable row level security;
alter table students enable row level security;
alter table memberships enable row level security;
alter table meetings enable row level security;
alter table checkins enable row level security;
alter table kiosk_locks enable row level security;

create policy clubs_select on clubs for select
  using (is_club_officer(id) or is_app_admin());
create policy clubs_insert on clubs for insert
  with check (is_app_admin());
create policy clubs_update on clubs for update
  using (is_club_advisor(id)) with check (is_club_advisor(id));

create policy app_admins_select on app_admins for select
  using (email = current_email());

create policy officers_select on club_officers for select
  using (is_club_officer(club_id) or is_app_admin());
create policy officers_insert on club_officers for insert
  with check (is_club_advisor(club_id) or is_app_admin());
create policy officers_delete on club_officers for delete
  using (is_club_advisor(club_id) or is_app_admin());

create policy students_select on students for select
  using (exists (
    select 1 from memberships m
    where m.student_id = students.id and is_club_officer(m.club_id)
  ));

create policy memberships_select on memberships for select
  using (is_club_officer(club_id));

create policy meetings_select on meetings for select
  using (is_club_officer(club_id));

create policy checkins_select on checkins for select
  using (exists (
    select 1 from meetings mt where mt.id = checkins.meeting_id and is_club_officer(mt.club_id)
  ));
create policy checkins_delete on checkins for delete
  using (exists (
    select 1 from meetings mt where mt.id = checkins.meeting_id and is_club_officer(mt.club_id)
  ));

create policy kiosk_locks_select on kiosk_locks for select
  using (email = current_email());
create policy kiosk_locks_insert on kiosk_locks for insert
  with check (
    email = current_email()
    and exists (select 1 from meetings mt where mt.id = meeting_id and is_club_officer(mt.club_id))
  );
create policy kiosk_locks_delete on kiosk_locks for delete
  using (email = current_email());
