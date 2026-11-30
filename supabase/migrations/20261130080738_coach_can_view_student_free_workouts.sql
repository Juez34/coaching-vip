create policy "coaches_select_student_free_programs"
on public.programs for select to authenticated
using (private.is_coach() and user_id is not null and private.is_coach_of(user_id));

create policy "coaches_select_student_free_exercises"
on public.exercises for select to authenticated
using (
  private.is_coach()
  and exists (
    select 1 from public.programs p
    where p.id = exercises.program_id
      and p.user_id is not null
      and private.is_coach_of(p.user_id)
  )
);

create policy "coaches_select_student_free_workout_logs"
on public.workout_logs for select to authenticated
using (
  private.is_coach()
  and exists (
    select 1 from public.programs p
    where p.id = workout_logs.program_id
      and p.user_id is not null
      and p.user_id = workout_logs.user_id
      and private.is_coach_of(p.user_id)
  )
);

create policy "coaches_update_student_free_workout_logs"
on public.workout_logs for update to authenticated
using (
  private.is_coach()
  and exists (
    select 1 from public.programs p
    where p.id = workout_logs.program_id
      and p.user_id is not null
      and p.user_id = workout_logs.user_id
      and private.is_coach_of(p.user_id)
  )
)
with check (
  private.is_coach()
  and exists (
    select 1 from public.programs p
    where p.id = workout_logs.program_id
      and p.user_id is not null
      and p.user_id = workout_logs.user_id
      and private.is_coach_of(p.user_id)
  )
);
