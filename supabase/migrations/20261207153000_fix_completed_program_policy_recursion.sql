-- Keep completed sessions read-only without evaluating workout_logs through
-- its own RLS policies while programs is being updated.
create or replace function private.program_has_workout_log(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.workout_logs wl
    where wl.program_id = p_program_id
  );
$$;

alter function private.program_has_workout_log(uuid) owner to postgres;
revoke all on function private.program_has_workout_log(uuid) from public, anon, authenticated;
grant execute on function private.program_has_workout_log(uuid) to authenticated;

drop policy if exists "programs_prevent_completed_updates" on public.programs;
create policy "programs_prevent_completed_updates"
on public.programs as restrictive for update to authenticated
using (not (select private.program_has_workout_log(programs.id)))
with check (not (select private.program_has_workout_log(programs.id)));
