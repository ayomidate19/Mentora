-- Run in the Supabase SQL editor. It is safe to run again after an update.
create table if not exists public.study_sets (
  id          uuid primary key,
  learner_id  uuid not null,
  revision    integer not null default 0,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists study_sets_learner_idx
  on public.study_sets (learner_id, updated_at desc);

-- Only the Next.js server reads this table, using the secret key.
-- RLS with no policies blocks the public (publishable) key completely.
alter table public.study_sets enable row level security;

grant select, insert, update, delete on public.study_sets to service_role;

-- Study sessions and reminders, which belong to the learner and not to one lesson.
create table if not exists public.learner_profiles (
  learner_id  uuid primary key,
  revision    integer not null default 0,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

alter table public.learner_profiles enable row level security;

grant select, insert, update, delete on public.learner_profiles to service_role;
