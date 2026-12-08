-- ===========================================================================
-- ODD WORD GAME — Supabase schema, security policies & admin registration
--
-- HOW TO RUN (no programming needed):
--   1. Open your Supabase dashboard -> your project.
--   2. Left sidebar -> SQL Editor -> "New query".
--   3. Paste THIS ENTIRE FILE and press Run (Ctrl+Enter).
--   4. Run it as often as you like — every statement is idempotent
--      (IF NOT EXISTS / or replace), so re-running never breaks anything.
--
-- WHAT IT CREATES
--   * public.players       — one row per player device that opted in to sharing
--   * public.admin_users   — the list of Supabase Auth users allowed to READ
--                            player rows (i.e. you, the creator)
--   * Row Level Security   — the database itself refuses to return player
--                            data to anyone who is not authorised. This is
--                            the real access control: the public anon key in
--                            js/supabase-config.js cannot read a single row
--                            without a signed-in, authorised session.
--
-- NO SECRETS LIVE IN THIS FILE. It contains tables and policies only —
-- never paste the service_role / secret key anywhere in this repository.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Admin list: which Supabase Auth users may read player statistics.
--    Rows are added in step 4 (after you create your admin user in
--    Authentication -> Users).
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Players: one row per device/browser that EXPLICITLY opted in.
--    game_data holds the complete local save (username, completedLevels,
--    attempts, infinity) exactly as the game stores it, so the admin page
--    can show every level result and the Infinity Mode record.
-- ---------------------------------------------------------------------------
create table if not exists public.players (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users (id) on delete cascade,
  username   text not null default '',
  game_data  jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists players_updated_at_idx
  on public.players (updated_at desc);

-- Keep updated_at honest even if a client forgets to set it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists players_set_updated_at on public.players;
create trigger players_set_updated_at
  before update on public.players
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY — turn it on, then allow ONLY these exact cases.
--    With RLS enabled and these five policies, the rules are:
--
--      not signed in (anon / no token)  -> sees ZERO rows, inserts nothing
--      signed-in player (anonymous)     -> reads/updates/deletes ONLY their
--                                          own row, inserts only their own
--      signed-in admin (in admin_users) -> reads ALL player rows
--
--    Policies for the same action are OR-ed together, so the admin gets the
--    "own row" rules AND the "all rows" rule at once.
-- ---------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.players enable row level security;

-- 3a. An admin can see their own entry in admin_users (this is also what
--     makes the "admin reads all players" policy below evaluate to true).
drop policy if exists "admin can read own admin row" on public.admin_users;
create policy "admin can read own admin row"
  on public.admin_users for select
  to authenticated
  using (auth.uid() = id);

-- 3b. Players: read own record.
drop policy if exists "players read own record" on public.players;
create policy "players read own record"
  on public.players for select
  to authenticated
  using (auth.uid() = user_id);

-- 3c. Players: create own record (the game's upsert after opt-in).
drop policy if exists "players insert own record" on public.players;
create policy "players insert own record"
  on public.players for insert
  to authenticated
  with check (auth.uid() = user_id);

-- 3d. Players: update own record (every finished run re-uploads it).
drop policy if exists "players update own record" on public.players;
create policy "players update own record"
  on public.players for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3e. Players: delete own record ("Stop sharing & delete my data").
drop policy if exists "players delete own record" on public.players;
create policy "players delete own record"
  on public.players for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3f. THE ADMIN READ: every player row, but only for users listed in
--     admin_users. Unauthenticated requests never match any policy, so
--     they receive an empty result — player data stays private.
drop policy if exists "admin reads all player records" on public.players;
create policy "admin reads all player records"
  on public.players for select
  to authenticated
  using (exists (
    select 1 from public.admin_users a where a.id = auth.uid()
  ));

-- ---------------------------------------------------------------------------
-- 4. REGISTER YOUR ADMIN ACCOUNT.
--    First create the user in the dashboard:
--      Authentication -> Users -> "Add user" -> enter YOUR email + a strong
--      password -> leave "Auto Confirm User" ON -> Create user.
--    Then REPLACE the email below with that exact address and run this file
--    again (or just this last block). The insert is guarded, so running it
--    twice does nothing the second time.
-- ---------------------------------------------------------------------------
insert into public.admin_users (id, email)
select u.id, u.email
from auth.users u
where lower(u.email) = lower('YOUR-ADMIN-EMAIL@example.com')
  and not exists (
    select 1 from public.admin_users a where a.id = u.id
  );

-- ---------------------------------------------------------------------------
-- Optional hardening (recommended for a public site):
--   * Dashboard -> Authentication -> Sign In / Providers -> Email:
--     turn OFF "Allow new users to sign up" — the game never needs email
--     sign-ups, so strangers cannot create accounts at all.
--   * Dashboard -> Authentication -> Rate Limits: anonymous sign-ins are
--     limited to 30 per hour per IP by default; raise it if a whole class
--     opts in from the same network.
-- ---------------------------------------------------------------------------
