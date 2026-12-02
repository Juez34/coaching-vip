create policy "coaches_update_visible_student_free_programs"
on public.programs for update to authenticated
using (
  private.is_coach()
  and user_id is not null
  and private.is_coach_of(user_id)
  and (select auth.uid()) = any(coalesce(visible_coach_ids, '{}'::uuid[]))
)
with check (
  private.is_coach()
  and user_id is not null
  and private.is_coach_of(user_id)
  and (select auth.uid()) = any(coalesce(visible_coach_ids, '{}'::uuid[]))
);

create policy "coaches_delete_visible_student_free_programs"
on public.programs for delete to authenticated
using (
  private.is_coach()
  and user_id is not null
  and private.is_coach_of(user_id)
  and (select auth.uid()) = any(coalesce(visible_coach_ids, '{}'::uuid[]))
);

create policy "coaches_manage_visible_student_free_exercises"
on public.exercises for all to authenticated
using (
  private.is_coach()
  and exists (
    select 1
    from public.programs p
    where p.id = exercises.program_id
      and p.user_id is not null
      and private.is_coach_of(p.user_id)
      and (select auth.uid()) = any(coalesce(p.visible_coach_ids, '{}'::uuid[]))
  )
)
with check (
  private.is_coach()
  and exists (
    select 1
    from public.programs p
    where p.id = exercises.program_id
      and p.user_id is not null
      and private.is_coach_of(p.user_id)
      and (select auth.uid()) = any(coalesce(p.visible_coach_ids, '{}'::uuid[]))
  )
);

create policy "programs_prevent_completed_updates"
on public.programs as restrictive for update to authenticated
using (
  not exists (
    select 1 from public.workout_logs wl where wl.program_id = programs.id
  )
)
with check (
  not exists (
    select 1 from public.workout_logs wl where wl.program_id = programs.id
  )
);

create policy "exercises_prevent_completed_inserts"
on public.exercises as restrictive for insert to authenticated
with check (
  exists (
    select 1 from public.programs p
    where p.id = exercises.program_id
      and not exists (select 1 from public.workout_logs wl where wl.program_id = p.id)
  )
);

create policy "exercises_prevent_completed_updates"
on public.exercises as restrictive for update to authenticated
using (
  exists (
    select 1 from public.programs p
    where p.id = exercises.program_id
      and not exists (select 1 from public.workout_logs wl where wl.program_id = p.id)
  )
)
with check (
  exists (
    select 1 from public.programs p
    where p.id = exercises.program_id
      and not exists (select 1 from public.workout_logs wl where wl.program_id = p.id)
  )
);

create policy "exercises_prevent_completed_deletes"
on public.exercises as restrictive for delete to authenticated
using (
  exists (
    select 1 from public.programs p
    where p.id = exercises.program_id
      and not exists (select 1 from public.workout_logs wl where wl.program_id = p.id)
  )
);
