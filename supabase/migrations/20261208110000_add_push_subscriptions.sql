create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null check (jsonb_typeof(subscription) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_id_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists push_subscriptions_owner_manage on public.push_subscriptions;
create policy push_subscriptions_owner_manage
  on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists push_subscriptions_related_delivery on public.push_subscriptions;
create policy push_subscriptions_related_delivery
  on public.push_subscriptions for select to authenticated
  using (
    private.is_coach_of(user_id)
    or exists (
      select 1 from public.student_coaches sc
      where sc.student_id = (select auth.uid())
        and sc.coach_id = push_subscriptions.user_id
    )
    or exists (
      select 1 from public.profiles student
      where student.id = (select auth.uid())
        and student.coach_id = push_subscriptions.user_id
    )
    or exists (
      select 1 from public.coach_clients cc
      where cc.linked_user_id = push_subscriptions.user_id
        and cc.coach_id = (select auth.uid())
    )
  );
