-- Club Check-In schema. One school per deployment.

create table clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kiosk_pin_hash text,
  created_at timestamptz not null default now()
);

-- People allowed to create clubs. Emails stored lowercase.
create table app_admins (
  email text primary key check (email = lower(email))
);

-- Officers are identified by the email on their sign-in, so "inviting" an
-- officer is just adding a row here.
create table club_officers (
  club_id uuid not null references clubs (id) on delete cascade,
  email text not null check (email = lower(email)),
  role text not null check (role in ('advisor', 'officer')),
  created_at timestamptz not null default now(),
  primary key (club_id, email)
);

-- Students never sign in. One record per student across every club.
-- id_code is whatever the ID card's barcode types; null for name-only check-ins.
create table students (
  id uuid primary key default gen_random_uuid(),
  id_code text unique,
  first_name text not null check (length(trim(first_name)) > 0),
  last_name text not null check (length(trim(last_name)) > 0),
  grade int check (grade between 9 and 12),
  -- Must stay in sync with normalizeName() in src/lib/normalize.ts.
  name_key text generated always as (
    lower(regexp_replace(trim(first_name || ' ' || last_name), '\s+', ' ', 'g'))
  ) stored,
  created_at timestamptz not null default now()
);
create index students_name_key_idx on students (name_key);

create table memberships (
  club_id uuid not null references clubs (id) on delete cascade,
  student_id uuid not null references students (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (club_id, student_id)
);

create table meetings (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  kind text not null default 'meeting' check (kind in ('meeting', 'event')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opened_by text
);
create index meetings_club_opened_idx on meetings (club_id, opened_at desc);
-- A club can only have one meeting open at a time.
create unique index meetings_one_open_per_club on meetings (club_id) where closed_at is null;

create table checkins (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings (id) on delete cascade,
  student_id uuid not null references students (id) on delete cascade,
  method text not null check (method in ('scan', 'name', 'manual')),
  checked_in_at timestamptz not null default now(),
  recorded_by text,
  unique (meeting_id, student_id)
);
create index checkins_student_idx on checkins (student_id);

-- While a row exists for an officer, their browser is locked to the kiosk.
create table kiosk_locks (
  email text primary key,
  meeting_id uuid not null references meetings (id) on delete cascade,
  created_at timestamptz not null default now()
);
