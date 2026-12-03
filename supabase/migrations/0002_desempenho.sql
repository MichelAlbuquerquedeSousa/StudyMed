-- =====================================================================
-- StudyMed — Desempenho Acadêmico
-- Rode no Supabase: SQL Editor → New query → cole este arquivo → Run.
-- Só ACRESCENTA tabelas; nada do que já existe é alterado.
-- =====================================================================

-- ---------- Semestres (histórico e comparativo) ----------
create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),        -- ex.: "2026.2"
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, name),
  constraint semesters_period check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

-- ---------- Disciplinas de cada semestre, com regra de aprovação ----------
create table public.disciplines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  semester_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),
  -- Outros nomes usados no calendário ("Pediatria / Neonatologia", "Ped") para achar as provas.
  aliases text[] not null default '{}',
  passing_grade numeric(4, 2) check (passing_grade between 0 and 10),          -- ex.: 7
  recovery_passing numeric(4, 2) check (recovery_passing between 0 and 10),    -- ex.: 5; nulo = sem recuperação
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (semester_id, name),
  foreign key (semester_id, user_id) references public.semesters (id, user_id) on delete cascade
);

-- ---------- Avaliações de cada disciplina: valor, escala e nota ----------
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  discipline_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),        -- ex.: "AIM 2"
  unit text check (char_length(unit) <= 60),                              -- unidade/etapa, opcional
  weight numeric(6, 3) check (weight > 0),                                -- valor em pontos (ex.: 2); nulo = não informado
  max_grade numeric(6, 2) not null default 10 check (max_grade > 0),      -- escala da nota
  grade numeric(6, 2) check (grade >= 0),                                 -- nota obtida; nulo = pendente
  graded_on date,
  is_recovery boolean not null default false,                             -- NAF/recuperação: fora da média regular
  exam_id uuid,                                                           -- prova do calendário correspondente
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (discipline_id, user_id) references public.disciplines (id, user_id) on delete cascade,
  -- A prova vinculada precisa ser da mesma conta; se a prova for apagada, a avaliação continua (sem vínculo).
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete set null (exam_id),
  constraint assessments_grade_scale check (grade is null or grade <= max_grade)
);

create index disciplines_semester_idx on public.disciplines (semester_id);
create index assessments_discipline_idx on public.assessments (discipline_id, position);
create unique index assessments_exam_unique on public.assessments (exam_id) where exam_id is not null;

create trigger semesters_updated_at before update on public.semesters for each row execute function public.set_updated_at();
create trigger disciplines_updated_at before update on public.disciplines for each row execute function public.set_updated_at();
create trigger assessments_updated_at before update on public.assessments for each row execute function public.set_updated_at();

alter table public.semesters enable row level security;
alter table public.disciplines enable row level security;
alter table public.assessments enable row level security;

create policy "dono acessa seus semestres" on public.semesters
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono acessa suas disciplinas" on public.disciplines
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono acessa suas avaliações" on public.assessments
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.semesters, public.disciplines, public.assessments to authenticated;
revoke all on public.semesters, public.disciplines, public.assessments from anon;

alter publication supabase_realtime add table public.semesters, public.disciplines, public.assessments;
