-- Hardening from the Supabase security and performance advisors.

-- Signed-out visitors have no reason to call any of the API functions. Each
-- one already rejects non-officers; this turns them away before they run.
-- The RLS helpers (current_email, is_club_officer, is_club_advisor,
-- is_app_admin) stay callable: policies call them as the visitor's role,
-- and they only ever answer "no" for someone signed out.
revoke execute on function check_in_by_code(uuid, text) from public, anon;
revoke execute on function check_in_student(uuid, uuid, text) from public, anon;
revoke execute on function register_student(uuid, text, text, text, int, uuid) from public, anon;
revoke execute on function find_name_matches(uuid, text, text) from public, anon;
revoke execute on function start_meeting(uuid, text, text) from public, anon;
revoke execute on function end_meeting(uuid) from public, anon;
revoke execute on function import_roster(uuid, jsonb) from public, anon;
revoke execute on function create_club(text) from public, anon;

-- Policies call this, so it shouldn't depend on the caller's search_path.
alter function current_email() set search_path = '';

-- students_select looks up memberships by student; end_meeting deletes
-- kiosk locks by meeting.
create index memberships_student_idx on memberships (student_id);
create index kiosk_locks_meeting_idx on kiosk_locks (meeting_id);
