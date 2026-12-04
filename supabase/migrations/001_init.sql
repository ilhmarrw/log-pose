-- Log Pose: sessions + goals, one owner per row, last-write-wins per row.

create table public.sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  type text not null check (type in (
    'easy', 'tempo', 'interval', 'long', 'recovery_run',
    'push', 'pull', 'legs', 'stability',
    'jump_rope', 'other_cardio',
    'mobility', 'walk', 'stretching',
    'other'
  )),
  status text not null check (status in ('done', 'modified', 'skipped')),
  duration_sec integer check (duration_sec > 0),
  rpe smallint check (rpe between 1 and 10),
  knee_pain smallint check (knee_pain between 0 and 10),
  calf_pain smallint check (calf_pain between 0 and 10),
  avg_hr smallint check (avg_hr between 30 and 230),
  distance_km numeric check (distance_km > 0 and distance_km <= 100),
  cadence smallint check (cadence between 50 and 250),
  elevation_m numeric check (elevation_m >= 0),
  rounds smallint check (rounds >= 1),
  notes text,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  effective_from date not null,
  runs_per_week smallint not null check (runs_per_week between 0 and 7),
  km_per_week numeric not null check (km_per_week >= 0),
  run_days smallint[] not null default '{}',
  sessions_per_week smallint not null check (sessions_per_week between 0 and 21),
  big_goal_km numeric check (big_goal_km > 0),
  big_goal_deadline date,
  zones jsonb not null default '{}',
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  synced_at timestamptz not null default now()
);

create index sessions_user_synced on public.sessions (user_id, synced_at);
create index goals_user_synced on public.goals (user_id, synced_at);

-- Last-write-wins: a device with an older copy must not overwrite a newer row.
-- synced_at is the server's clock, used as the pull cursor.
create function public.lww() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  new.synced_at := now();
  return new;
end
$$;

create trigger sessions_lww before insert or update on public.sessions
  for each row execute function public.lww();
create trigger goals_lww before insert or update on public.goals
  for each row execute function public.lww();

alter table public.sessions enable row level security;
alter table public.goals enable row level security;

create policy sessions_owner on public.sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy goals_owner on public.goals for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Deletes are soft (deleted_at), so no delete grant.
revoke all on public.sessions, public.goals from anon, authenticated;
grant select, insert, update on public.sessions, public.goals to authenticated;
