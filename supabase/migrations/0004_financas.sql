-- =====================================================================
-- StudyMed — Vida · Finanças (Meu mês livre)
-- Rode no Supabase: SQL Editor → New query → cole este arquivo → Run.
-- Só ACRESCENTA tabelas; nada do que já existe é alterado.
-- Meses no formato 'AAAA-MM'. Valores em reais (2 casas).
-- =====================================================================

-- ---------- Configuração: % da reserva e dinheiro já guardado ----------
create table public.fin_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  reserve_pct numeric(5, 2) not null default 10 check (reserve_pct between 0 and 100),
  saved_base numeric(12, 2) check (saved_base >= 0),                                   -- valor que eu já tinha guardado…
  saved_since text check (saved_since ~ '^\d{4}-(0[1-9]|1[0-2])$'),                    -- …no início deste mês
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Contas: valem para todos os meses ----------
create table public.fin_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind text not null check (kind in ('cartao', 'fixa', 'outra')),
  position integer not null default 0,
  -- Conta removida: some dos meses novos, mas os meses antigos mantêm o valor (histórico intacto).
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

-- ---------- Cada mês: renda, reserva, pagamentos e saldo ----------
create table public.fin_months (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  income numeric(12, 2) check (income >= 0),
  reserve_manual numeric(12, 2) check (reserve_manual >= 0),   -- vazio = reserva automática
  paid_manual numeric(12, 2) check (paid_manual >= 0),         -- vazio = soma das contas marcadas ✓
  bank_balance numeric(12, 2),                                 -- saldo na conta do banco (pode ser negativo)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);

-- ---------- Valor de cada conta em cada mês ----------
create table public.fin_month_values (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id uuid not null,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount numeric(12, 2) check (amount >= 0),
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (account_id, month),
  foreign key (account_id, user_id) references public.fin_accounts (id, user_id) on delete cascade
);

create index fin_accounts_user_idx on public.fin_accounts (user_id, position);
create index fin_month_values_user_month_idx on public.fin_month_values (user_id, month);

create trigger fin_settings_updated_at before update on public.fin_settings for each row execute function public.set_updated_at();
create trigger fin_accounts_updated_at before update on public.fin_accounts for each row execute function public.set_updated_at();
create trigger fin_months_updated_at before update on public.fin_months for each row execute function public.set_updated_at();
create trigger fin_month_values_updated_at before update on public.fin_month_values for each row execute function public.set_updated_at();

alter table public.fin_settings enable row level security;
alter table public.fin_accounts enable row level security;
alter table public.fin_months enable row level security;
alter table public.fin_month_values enable row level security;

create policy "dona acessa suas configurações financeiras" on public.fin_settings
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa suas contas" on public.fin_accounts
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa seus meses" on public.fin_months
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dona acessa os valores dos seus meses" on public.fin_month_values
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.fin_settings, public.fin_accounts, public.fin_months, public.fin_month_values to authenticated;
revoke all on public.fin_settings, public.fin_accounts, public.fin_months, public.fin_month_values from anon;

alter publication supabase_realtime add table public.fin_settings, public.fin_accounts, public.fin_months, public.fin_month_values;
