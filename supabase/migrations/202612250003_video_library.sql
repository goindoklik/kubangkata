create table if not exists public.video_library (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'Lainnya',
  tags text[] not null default '{}',
  duration_seconds integer,
  width integer,
  height integer,
  orientation text,
  source text not null default 'upload' check (source in ('upload','pexels')),
  source_video_id text,
  source_url text,
  source_author text,
  source_author_url text,
  license_name text,
  drive_file_id text not null unique,
  drive_web_view_link text,
  thumbnail_url text,
  used_count integer not null default 0,
  last_used_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists video_library_created_at_idx on public.video_library (created_at desc);
create index if not exists video_library_category_idx on public.video_library (category);
create index if not exists video_library_tags_idx on public.video_library using gin (tags);
alter table public.video_library enable row level security;
revoke all on public.video_library from anon, authenticated;
grant select, insert, update, delete on public.video_library to service_role;
create unique index if not exists video_library_source_video_unique on public.video_library (source, source_video_id) where source_video_id is not null;
