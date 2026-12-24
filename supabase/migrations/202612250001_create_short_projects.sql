-- Kubang Kata Studio: per-user storyboard projects
create table public.short_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Proyek Shorts Baru',
  quote text not null,
  category text not null default 'Renungan',
  duration_seconds integer not null default 25 check (duration_seconds between 15 and 60),
  hook text not null default '',
  closing text not null default '',
  scenes jsonb not null default '[]'::jsonb,
  music_prompt text not null default '',
  status text not null default 'draft' check (status in ('draft','ready','produced')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index short_projects_user_updated_idx on public.short_projects (user_id, updated_at desc);
alter table public.short_projects enable row level security;
grant select, insert, update, delete on public.short_projects to authenticated;
create policy "Users can view their own short projects"
  on public.short_projects for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own short projects"
  on public.short_projects for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own short projects"
  on public.short_projects for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own short projects"
  on public.short_projects for delete to authenticated
  using ((select auth.uid()) = user_id);
