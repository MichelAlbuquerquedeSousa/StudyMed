-- =====================================================================
-- StudyMed — Vida · Saúde (bioimpedância, metas, pilates, remédios, consultas)
-- Rode no Supabase: SQL Editor → New query → cole este arquivo → Run.
-- Só ACRESCENTA tabelas; nada do que já existe é alterado.
-- Tudo é digitado pela usuária: o app não sugere nem altera remédio ou dose.
-- =====================================================================

-- ---------- Bioimpedância (digitada manualmente) ----------
create table public.health_bio (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5, 2) check (weight_kg between 10 and 400),
  body_fat_pct numeric(4, 1) check (body_fat_pct between 1 and 80),
  muscle_kg numeric(5, 2) check (muscle_kg between 1 and 200),
  water_pct numeric(4, 1) check (water_pct between 10 and 90),
  visceral_fat numeric(4, 1) check (visceral_fat between 0 and 60),
  bmr_kcal integer check (bmr_kcal between 300 and 6000),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(weight_kg, body_fat_pct, muscle_kg, water_pct, visceral_fat, bmr_kcal) is not null)
);
create index health_bio_user_idx on public.health_bio (user_id, measured_on desc);

-- ---------- Metas (uma por medida; pilates_week = aulas por semana) ----------
create table public.health_goals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  metric text not null check (metric in ('weight_kg', 'body_fat_pct', 'muscle_kg', 'water_pct', 'visceral_fat', 'bmr_kcal', 'pilates_week')),
  target numeric(7, 2) not null check (target >= 0),
  direction text not null check (direction in ('max', 'min')),   -- max: até o alvo; min: pelo menos o alvo
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, metric)
);

-- ---------- Pilates ----------
create table public.health_pilates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  done_on date not null,
  minutes integer check (minutes between 1 and 600),
  kind text not null default 'solo' check (kind in ('solo', 'aparelho', 'outro')),
  feeling smallint check (feeling between 1 and 5),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index health_pilates_user_idx on public.health_pilates (user_id, done_on desc);

-- ---------- Remédios (como prescritos, escritos pela usuária) ----------
create table public.health_meds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  dose text check (char_length(dose) <= 120),
  schedule text check (char_length(schedule) <= 200),
  prescriber text check (char_length(prescriber) <= 120),
  notes text check (char_length(notes) <= 1000),
  active boolean not null default true,
  started_on date,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index health_meds_user_idx on public.health_meds (user_id, active);

-- ---------- Consultas e exames ----------
create table public.health_appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  at_date date not null,
  at_time time,
  kind text not null check (char_length(btrim(kind)) between 1 and 120),   -- especialidade ou exame
  place text check (char_length(place) <= 200),
  notes text check (char_length(notes) <= 5000),
  return_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index health_appointments_user_idx on public.health_appointments (user_id, at_date desc);

create trigger health_bio_updated_at before update on public.health_bio for each row execute function public.set_updated_at();
create trigger health_goals_updated_at before update on public.health_goals for each row execute function public.set_updated_at();
create trigger health_pilates_updated_at before update on public.health_pilates for each row execute function public.set_updated_at();
create trigger health_meds_updated_at before update on public.health_meds for each row execute function public.set_updated_at();
create trigger health_appointments_updated_at before update on public.health_appointments for each row execute function public.set_updated_at();

alter table public.health_bio enable row level security;
alter table public.health_goals enable row level security;
alter table public.health_pilates enable row level security;
alter table public.health_meds enable row level security;
alter table public.health_appointments enable row level security;

create policy "dona acessa sua bioimpedância" on public.health_bio
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa suas metas de saúde" on public.health_goals
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa seu pilates" on public.health_pilates
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa seus remédios" on public.health_meds
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa suas consultas" on public.health_appointments
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.health_bio, public.health_goals, public.health_pilates, public.health_meds, public.health_appointments to authenticated;
revoke all on public.health_bio, public.health_goals, public.health_pilates, public.health_meds, public.health_appointments from anon;

alter publication supabase_realtime add table public.health_bio, public.health_goals, public.health_pilates, public.health_meds, public.health_appointments;
