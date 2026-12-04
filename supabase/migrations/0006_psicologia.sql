-- =====================================================================
-- StudyMed — Vida · Psicologia (sessões, temas, orientações, pontos para a próxima sessão)
-- Rode no Supabase: SQL Editor → New query → cole este arquivo → Run.
-- Só ACRESCENTA tabelas; nada do que já existe é alterado.
-- =====================================================================

-- ---------- Temas (ex.: ansiedade, faculdade, família) ----------
create table public.psy_themes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  archived boolean not null default false,   -- some da escolha, mas continua nas sessões antigas
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index psy_themes_user_name_idx on public.psy_themes (user_id, lower(btrim(name)));

-- ---------- Sessões ----------
create table public.psy_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_date date not null,
  therapist text check (char_length(therapist) <= 120),
  notes text check (char_length(notes) <= 20000),
  mood_before smallint check (mood_before between 1 and 5),   -- como cheguei (opcional)
  mood_after smallint check (mood_after between 1 and 5),     -- como saí (opcional)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index psy_sessions_user_date_idx on public.psy_sessions (user_id, session_date desc);

-- ---------- Temas de cada sessão ----------
create table public.psy_session_themes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  theme_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (session_id, theme_id),
  foreign key (session_id, user_id) references public.psy_sessions (id, user_id) on delete cascade,
  foreign key (theme_id, user_id) references public.psy_themes (id, user_id) on delete cascade
);
create index psy_session_themes_user_idx on public.psy_session_themes (user_id, theme_id);

-- ---------- Pontos para levar à próxima sessão ----------
create table public.psy_points (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_on date not null default current_date,
  brought_on date,                       -- preenchido = já levei para a sessão
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index psy_points_user_idx on public.psy_points (user_id, brought_on);

-- ---------- Orientações / combinados da terapia ----------
create table public.psy_guidance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  status text not null default 'a_fazer' check (status in ('a_fazer', 'tentando', 'feito', 'nao_serviu')),
  given_on date not null default current_date,
  status_on date not null default current_date,   -- quando o status mudou pela última vez
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index psy_guidance_user_idx on public.psy_guidance (user_id, status);

create trigger psy_themes_updated_at before update on public.psy_themes for each row execute function public.set_updated_at();
create trigger psy_sessions_updated_at before update on public.psy_sessions for each row execute function public.set_updated_at();
create trigger psy_points_updated_at before update on public.psy_points for each row execute function public.set_updated_at();
create trigger psy_guidance_updated_at before update on public.psy_guidance for each row execute function public.set_updated_at();

alter table public.psy_themes enable row level security;
alter table public.psy_sessions enable row level security;
alter table public.psy_session_themes enable row level security;
alter table public.psy_points enable row level security;
alter table public.psy_guidance enable row level security;

create policy "dona acessa seus temas" on public.psy_themes
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa suas sessões" on public.psy_sessions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa os temas das suas sessões" on public.psy_session_themes
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa seus pontos" on public.psy_points
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa suas orientações" on public.psy_guidance
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.psy_themes, public.psy_sessions, public.psy_session_themes, public.psy_points, public.psy_guidance to authenticated;
revoke all on public.psy_themes, public.psy_sessions, public.psy_session_themes, public.psy_points, public.psy_guidance from anon;

alter publication supabase_realtime add table public.psy_themes, public.psy_sessions, public.psy_session_themes, public.psy_points, public.psy_guidance;
