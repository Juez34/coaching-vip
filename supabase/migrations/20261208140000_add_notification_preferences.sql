alter table public.profiles
  add column if not exists notifications_preferences jsonb not null
  default '{"sessions":{"bell":true,"push":true},"requests":{"bell":true,"push":true}}'::jsonb;

create or replace function public.get_notification_push_preferences(
  p_recipient_id uuid,
  p_event text,
  p_resource_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  authorized_event boolean := false;
  preferences jsonb;
begin
  if auth.uid() is null or p_recipient_id is null or p_resource_id is null then
    return null;
  end if;

  if p_event = 'request_created' then
    authorized_event := exists (
      select 1
      from public.coaching_requests cr
      where cr.id = p_resource_id
        and cr.sender_id = auth.uid()
        and cr.receiver_id = p_recipient_id
        and cr.status = 'pending'
    );
  elsif p_event = 'session_created' then
    authorized_event := exists (
      select 1
      from public.programs p
      where p.id = p_resource_id
        and p.coach_id = auth.uid()
        and (
          coalesce(p.student_id, p.client_id, p.user_id) = p_recipient_id
          or exists (
            select 1 from public.coach_clients cc
            where cc.id = p.coach_client_id
              and cc.coach_id = auth.uid()
              and cc.linked_user_id = p_recipient_id
          )
        )
    );
  elsif p_event = 'session_completed' then
    authorized_event := exists (
      select 1
      from public.workout_logs wl
      join public.programs p on p.id = wl.program_id
      where wl.program_id = p_resource_id
        and wl.user_id = auth.uid()
        and wl.status = 'completed'
        and (
          p.coach_id = p_recipient_id
          or exists (
            select 1 from public.student_coaches sc
            where sc.student_id = auth.uid()
              and sc.coach_id = p_recipient_id
          )
        )
    );
  end if;

  if not authorized_event then
    return null;
  end if;

  select coalesce(pr.notifications_preferences,
    '{"sessions":{"bell":true,"push":true},"requests":{"bell":true,"push":true}}'::jsonb)
    into preferences
  from public.profiles pr
  where pr.id = p_recipient_id;

  return preferences;
end;
$function$;

revoke all on function public.get_notification_push_preferences(uuid, text, uuid) from public;
grant execute on function public.get_notification_push_preferences(uuid, text, uuid) to authenticated;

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
    or exists (
      select 1 from public.coaching_requests cr
      where cr.sender_id = (select auth.uid())
        and cr.receiver_id = push_subscriptions.user_id
        and cr.status = 'pending'
    )
  );
