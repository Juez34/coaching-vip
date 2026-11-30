alter table public.programs
  add column if not exists visible_coach_ids uuid[] not null default '{}'::uuid[];

update public.programs p
set visible_coach_ids = array[student.coach_id]
from public.profiles student
where p.user_id = student.id
  and cardinality(p.visible_coach_ids) = 0
  and student.coach_id is not null;

drop policy if exists "coaches_select_student_free_programs" on public.programs;
drop policy if exists "coaches_select_student_free_exercises" on public.exercises;
drop policy if exists "coaches_select_student_free_workout_logs" on public.workout_logs;
drop policy if exists "coaches_update_student_free_workout_logs" on public.workout_logs;

create policy "coaches_select_student_free_programs"
on public.programs for select to authenticated
using (
  private.is_coach()
  and user_id is not null
  and private.is_coach_of(user_id)
  and (select auth.uid()) = any(coalesce(visible_coach_ids, '{}'::uuid[]))
);

create policy "coaches_select_student_free_exercises"
on public.exercises for select to authenticated
using (
  private.is_coach()
  and exists (
    select 1 from public.programs p
    where p.id = exercises.program_id
      and p.user_id is not null
      and private.is_coach_of(p.user_id)
      and (select auth.uid()) = any(coalesce(p.visible_coach_ids, '{}'::uuid[]))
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
      and (select auth.uid()) = any(coalesce(p.visible_coach_ids, '{}'::uuid[]))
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
      and (select auth.uid()) = any(coalesce(p.visible_coach_ids, '{}'::uuid[]))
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
      and (select auth.uid()) = any(coalesce(p.visible_coach_ids, '{}'::uuid[]))
  )
);
