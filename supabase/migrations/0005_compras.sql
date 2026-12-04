-- =====================================================================
-- StudyMed — Vida · Finanças · Planejamento de compras
-- Rode no Supabase: SQL Editor → New query → cole este arquivo → Run.
-- Só ACRESCENTA uma tabela; nada do que já existe é alterado.
-- =====================================================================

create table public.fin_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  price numeric(12, 2) not null check (price > 0),
  priority text not null default 'media' check (priority in ('alta', 'media', 'baixa')),
  link text check (link is null or (char_length(link) <= 2000 and link ~* '^https?://')),
  saved numeric(12, 2) not null default 0 check (saved >= 0),          -- quanto já juntei para este item
  monthly numeric(12, 2) check (monthly > 0),                           -- quanto separo por mês (vazio = sugestão)
  notes text check (char_length(notes) <= 1000),
  bought_on date,                                                       -- preenchido = já comprado
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index fin_purchases_user_idx on public.fin_purchases (user_id, bought_on, priority);
create trigger fin_purchases_updated_at before update on public.fin_purchases for each row execute function public.set_updated_at();

alter table public.fin_purchases enable row level security;
create policy "dona acessa suas compras" on public.fin_purchases
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.fin_purchases to authenticated;
revoke all on public.fin_purchases from anon;

alter publication supabase_realtime add table public.fin_purchases;
