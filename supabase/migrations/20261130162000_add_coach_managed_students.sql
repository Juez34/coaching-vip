create table if not exists public.coach_clients (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  email text,
  linked_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.programs
  add column if not exists coach_client_id uuid references public.coach_clients(id) on delete set null;

create index if not exists coach_clients_coach_id_idx on public.coach_clients(coach_id);
create index if not exists programs_coach_client_id_idx on public.programs(coach_client_id);

alter table public.coach_clients enable row level security;
grant select, insert, update, delete on public.coach_clients to authenticated;

drop policy if exists coach_clients_select_owned on public.coach_clients;
create policy coach_clients_select_owned on public.coach_clients
for select to authenticated
using (coach_id = (select auth.uid()));

drop policy if exists coach_clients_insert_owned on public.coach_clients;
create policy coach_clients_insert_owned on public.coach_clients
for insert to authenticated
with check (coach_id = (select auth.uid()));

drop policy if exists coach_clients_update_owned on public.coach_clients;
create policy coach_clients_update_owned on public.coach_clients
for update to authenticated
using (coach_id = (select auth.uid()))
with check (coach_id = (select auth.uid()));

drop policy if exists coach_clients_delete_owned on public.coach_clients;
create policy coach_clients_delete_owned on public.coach_clients
for delete to authenticated
using (coach_id = (select auth.uid()));

drop policy if exists coaches_manage_offline_programs on public.programs;
create policy coaches_manage_offline_programs on public.programs
for all to authenticated
using (
  coach_id = (select auth.uid())
  and
  coach_client_id is not null
  and exists (
    select 1 from public.coach_clients cc
    where cc.id = programs.coach_client_id
      and cc.coach_id = (select auth.uid())
  )
)
with check (
  coach_id = (select auth.uid())
  and
  coach_client_id is not null
  and exists (
    select 1 from public.coach_clients cc
    where cc.id = programs.coach_client_id
      and cc.coach_id = (select auth.uid())
  )
);

drop policy if exists coaches_manage_offline_exercises on public.exercises;
create policy coaches_manage_offline_exercises on public.exercises
for all to authenticated
using (
  exists (
    select 1 from public.programs p
    join public.coach_clients cc on cc.id = p.coach_client_id
    where p.id = exercises.program_id
      and cc.coach_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.programs p
    join public.coach_clients cc on cc.id = p.coach_client_id
    where p.id = exercises.program_id
      and cc.coach_id = (select auth.uid())
  )
);
