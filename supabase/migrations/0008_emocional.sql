-- =====================================================================
-- StudyMed — Vida · Emocional (registros) e Plano de crise
-- Rode no Supabase: SQL Editor → New query → cole este arquivo → Run.
-- Só ACRESCENTA tabelas; nada do que já existe é alterado.
-- =====================================================================

-- ---------- Registros emocionais ----------
create table public.emo_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  logged_on date not null,
  logged_at time,
  mood smallint check (mood between 1 and 5),
  anxiety smallint check (anxiety between 0 and 10),
  energy smallint check (energy between 1 and 5),
  sleep_hours numeric(3, 1) check (sleep_hours between 0 and 24),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  emotions text[] not null default '{}' check (
    cardinality(emotions) <= 12 and emotions <@ array['tranquila', 'feliz', 'animada', 'grata', 'ansiosa', 'triste', 'irritada', 'cansada', 'sobrecarregada', 'sozinha', 'com_medo', 'culpada']
  ),
  influences text check (char_length(influences) <= 1000),
  notes text check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (mood is not null or anxiety is not null or energy is not null or sleep_hours is not null or sleep_quality is not null
         or cardinality(emotions) > 0 or notes is not null)
);
create index emo_checkins_user_idx on public.emo_checkins (user_id, logged_on desc);

-- ---------- Plano de crise (um por usuária; cada lista é um array JSON) ----------
create table public.crisis_plan (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  warning_signs jsonb not null default '[]',   -- ["texto", ...]
  coping jsonb not null default '[]',
  distractions jsonb not null default '[]',
  contacts jsonb not null default '[]',        -- [{"name": "...", "phone": "..."}, ...]
  professionals jsonb not null default '[]',   -- [{"name": "...", "phone": "..."}, ...]
  safe_steps jsonb not null default '[]',
  reasons jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    jsonb_typeof(warning_signs) = 'array' and jsonb_typeof(coping) = 'array' and jsonb_typeof(distractions) = 'array'
    and jsonb_typeof(contacts) = 'array' and jsonb_typeof(professionals) = 'array' and jsonb_typeof(safe_steps) = 'array'
    and jsonb_typeof(reasons) = 'array'
  ),
  check (
    jsonb_array_length(warning_signs) <= 30 and jsonb_array_length(coping) <= 30 and jsonb_array_length(distractions) <= 30
    and jsonb_array_length(contacts) <= 30 and jsonb_array_length(professionals) <= 30 and jsonb_array_length(safe_steps) <= 30
    and jsonb_array_length(reasons) <= 30
  ),
  check (octet_length((warning_signs || coping || distractions || contacts || professionals || safe_steps || reasons)::text) <= 60000)
);

create trigger emo_checkins_updated_at before update on public.emo_checkins for each row execute function public.set_updated_at();
create trigger crisis_plan_updated_at before update on public.crisis_plan for each row execute function public.set_updated_at();

alter table public.emo_checkins enable row level security;
alter table public.crisis_plan enable row level security;

create policy "dona acessa seus registros emocionais" on public.emo_checkins
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa seu plano de crise" on public.crisis_plan
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.emo_checkins, public.crisis_plan to authenticated;
revoke all on public.emo_checkins, public.crisis_plan from anon;

alter publication supabase_realtime add table public.emo_checkins, public.crisis_plan;
