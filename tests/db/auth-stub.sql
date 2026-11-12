-- Minimal stand-in for the parts of Supabase the migrations rely on.
-- auth.jwt() is defined exactly the way Supabase defines it.
create role authenticated nologin;
create role anon nologin;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid
$$;
grant usage on schema auth to authenticated, anon;
