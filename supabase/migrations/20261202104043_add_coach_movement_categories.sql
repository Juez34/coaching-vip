alter table public.profiles
  add column if not exists tracked_movement_categories jsonb not null default '[]'::jsonb;

alter table public.profiles
  add column if not exists tracked_movement_category_map jsonb not null default '{}'::jsonb;
