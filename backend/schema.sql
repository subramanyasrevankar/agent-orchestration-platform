-- ============================================================
-- Core schema for the Agent Orchestration Platform
-- Run this in Supabase Dashboard > SQL Editor
-- ============================================================

-- Supabase already provides `auth.users` (managed by Supabase Auth).
-- This table extends it with app-specific fields like role.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'user' check (role in ('admin', 'user', 'viewer')),
  auth_provider text not null default 'local',
  created_at timestamptz not null default now()
);

-- Tasks: one row per user-submitted goal
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal text not null,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'awaiting_approval', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Agent logs: every step any agent takes, for the trace viewer
create table if not exists public.agent_logs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  agent_name text not null,
  step_input text,
  step_output text,
  tokens_used integer default 0,
  created_at timestamptz not null default now()
);

-- Index for the trace viewer's most common query: logs for one task, in order
create index if not exists idx_agent_logs_task_id_created_at
  on public.agent_logs (task_id, created_at);

-- Index for dashboard queries: a user's tasks, most recent first
create index if not exists idx_tasks_user_id_created_at
  on public.tasks (user_id, created_at desc);

-- Phase 3 addition: index for filtering tasks by status
-- (used by admin dashboards and by the status-polling endpoint)
create index if not exists idx_tasks_status
  on public.tasks (status);


-- ============================================================
-- Row Level Security (this is your RBAC layer)
-- ============================================================

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.agent_logs enable row level security;

-- Profiles: users can see and update only their own profile
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Tasks: users can only see and create their own tasks
create policy "Users can view own tasks"
  on public.tasks for select
  using (auth.uid() = user_id);

create policy "Users can insert own tasks"
  on public.tasks for insert
  with check (auth.uid() = user_id);

-- Phase 3 addition: users can update their own tasks
-- (needed since the status endpoint writes back the latest status)
create policy "Users can update own tasks"
  on public.tasks for update
  using (auth.uid() = user_id);

-- Admins can view all tasks (checks the role column on profiles)
create policy "Admins can view all tasks"
  on public.tasks for select
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'admin'
    )
  );

-- Agent logs: visible only to the owner of the parent task
create policy "Users can view logs for own tasks"
  on public.agent_logs for select
  using (
    exists (
      select 1 from public.tasks
      where tasks.id = agent_logs.task_id and tasks.user_id = auth.uid()
    )
  );


-- ============================================================
-- Auto-create a profile row whenever a new auth user signs up
-- (covers both email/password and Google OAuth sign-ups)
-- ============================================================

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, auth_provider)
  values (
    new.id,
    new.email,
    coalesce(new.raw_app_meta_data->>'provider', 'local')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();