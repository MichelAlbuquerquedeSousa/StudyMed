-- Guarda de segurança GERAL: vale para TODAS as tabelas de public, inclusive as que forem criadas no futuro
-- (Estudos e Vida). Falha se alguma tabela ficar sem RLS, sem dona, sem regra "só a dona"
-- ou acessível a visitantes sem login.
\set ON_ERROR_STOP on

do $$ declare t record; n int := 0; begin
  for t in select c.relname, c.relrowsecurity from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind in ('r', 'p') loop
    n := n + 1;
    if not t.relrowsecurity then raise exception 'tabela % está SEM RLS', t.relname; end if;
    if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.relname and column_name = 'user_id') then
      raise exception 'tabela % não tem a coluna user_id (dona da linha)', t.relname;
    end if;
    if not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.relname) then
      raise exception 'tabela % não tem nenhuma política de RLS', t.relname;
    end if;
  end loop;
  raise notice 'ok - guarda: % tabelas, todas com RLS, dona (user_id) e política', n;
end $$;

do $$ declare p record; begin
  for p in select * from pg_policies where schemaname = 'public' loop
    if p.roles <> '{authenticated}' then
      raise exception 'política "%" de % vale para % (deveria ser só usuárias logadas)', p.policyname, p.tablename, p.roles;
    end if;
    if coalesce(p.qual, '') not like '%auth.uid()%' or (p.cmd in ('ALL', 'INSERT', 'UPDATE') and coalesce(p.with_check, '') not like '%auth.uid()%') then
      raise exception 'política "%" de % não restringe à própria usuária (auth.uid())', p.policyname, p.tablename;
    end if;
  end loop;
  raise notice 'ok - guarda: todas as políticas valem só para a própria usuária logada';
end $$;

do $$ declare t record; begin
  for t in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') loop
    if has_table_privilege('anon', 'public.' || quote_ident(t.relname), 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') then
      raise exception 'visitante sem login (anon) tem acesso a %', t.relname;
    end if;
  end loop;
  raise notice 'ok - guarda: visitante sem login não tem acesso a nenhuma tabela';
end $$;

-- Autoteste: a guarda precisa REALMENTE pegar uma tabela esquecida (criada como faria o Supabase).
do $$ begin
  create table public.guarda_autoteste (id int);
  begin
    if not (select relrowsecurity from pg_class where relname = 'guarda_autoteste')
       and has_table_privilege('anon', 'public.guarda_autoteste', 'SELECT') then
      raise exception 'detectada' using errcode = 'P0001';
    end if;
    raise exception 'a guarda NÃO detectaria uma tabela nova sem RLS e aberta a visitantes';
  exception when raise_exception then
    if sqlerrm <> 'detectada' then raise; end if;
  end;
  drop table public.guarda_autoteste;
  raise notice 'ok - guarda: autoteste (tabela nova esquecida seria detectada)';
end $$;
