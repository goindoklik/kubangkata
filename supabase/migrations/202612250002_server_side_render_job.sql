alter table public.short_projects
  add column if not exists render_job jsonb not null default '{}'::jsonb;

comment on column public.short_projects.render_job is
  'Server-side GitHub Actions render state and progress for Kubang Kata Studio.';
