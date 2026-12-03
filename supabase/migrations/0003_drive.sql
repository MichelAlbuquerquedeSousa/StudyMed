-- =====================================================================
-- StudyMed — Integração com o Google Drive
-- Rode no Supabase: SQL Editor → New query → cole este arquivo → Run.
-- Só ACRESCENTA tabelas. Os arquivos continuam no Drive: aqui ficam apenas
-- os vínculos e os dados mínimos para organizá-los.
-- =====================================================================

-- ---------- Conexão com o Google (uma por usuária) ----------
-- O refresh token é guardado CRIPTOGRAFADO pelo servidor (AES-GCM com chave derivada do
-- client secret, que só existe no servidor). Mesmo lido pelo navegador, não serve para nada.
create table public.google_connections (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  refresh_token_enc text not null check (char_length(refresh_token_enc) < 4000),
  google_email text check (char_length(google_email) <= 320),
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Pasta do Drive de cada disciplina ----------
create table public.drive_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_key text not null check (char_length(subject_key) between 1 and 120),   -- disciplina normalizada ("pediatria")
  subject_label text not null check (char_length(subject_label) between 1 and 120), -- como exibir ("Pediatria")
  folder_id text not null check (char_length(folder_id) between 1 and 200),
  folder_name text check (char_length(folder_name) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, subject_key)
);

-- ---------- Vínculo aula/prova ↔ arquivo do Drive ----------
-- O vínculo usa o ID do arquivo, que NÃO muda quando o arquivo é renomeado ou movido.
-- name/path/web_view_link são só cache para exibição (atualizados ao abrir).
create table public.material_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid,
  exam_id uuid,
  drive_file_id text not null check (char_length(drive_file_id) between 1 and 200),
  name text not null check (char_length(name) between 1 and 500),
  mime_type text check (char_length(mime_type) <= 200),
  web_view_link text check (char_length(web_view_link) <= 2000),
  path text check (char_length(path) <= 1000),
  missing boolean not null default false,          -- apagado/na lixeira/sem acesso
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint material_links_one_target check ((item_id is null) <> (exam_id is null)),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade,
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete cascade
);

create unique index material_links_item_file on public.material_links (item_id, drive_file_id) where item_id is not null;
create unique index material_links_exam_file on public.material_links (exam_id, drive_file_id) where exam_id is not null;
create index material_links_user_idx on public.material_links (user_id);

create trigger google_connections_updated_at before update on public.google_connections for each row execute function public.set_updated_at();
create trigger drive_folders_updated_at before update on public.drive_folders for each row execute function public.set_updated_at();
create trigger material_links_updated_at before update on public.material_links for each row execute function public.set_updated_at();

alter table public.google_connections enable row level security;
alter table public.drive_folders enable row level security;
alter table public.material_links enable row level security;

create policy "dono acessa sua conexão" on public.google_connections
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono acessa suas pastas" on public.drive_folders
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono acessa seus vínculos" on public.material_links
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.google_connections, public.drive_folders, public.material_links to authenticated;
revoke all on public.google_connections, public.drive_folders, public.material_links from anon;

alter publication supabase_realtime add table public.drive_folders, public.material_links;
