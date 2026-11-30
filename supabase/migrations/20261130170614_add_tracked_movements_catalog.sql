alter table public.profiles
  add column if not exists tracked_movements jsonb not null default '["Squat","Back squat","Squat avant","Développé couché","Bench press","Développé incliné","Soulevé de terre","Deadlift","Rowing barre","Tirage horizontal","Tirage vertical","Tractions","Dips","Développé militaire","Overhead press","Hip thrust","Presse à cuisses","Fentes","Leg curl","Leg extension","Clean","Snatch"]'::jsonb;

update public.profiles
set tracked_movements = '["Squat","Back squat","Squat avant","Développé couché","Bench press","Développé incliné","Soulevé de terre","Deadlift","Rowing barre","Tirage horizontal","Tirage vertical","Tractions","Dips","Développé militaire","Overhead press","Hip thrust","Presse à cuisses","Fentes","Leg curl","Leg extension","Clean","Snatch"]'::jsonb
where role = 'coach'
  and (tracked_movements is null or jsonb_array_length(tracked_movements) = 0);
