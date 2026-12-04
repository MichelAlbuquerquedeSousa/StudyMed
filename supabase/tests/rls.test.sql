-- Testes de Row Level Security. Cada bloco falha (raise exception) se a regra não valer.
\set ON_ERROR_STOP on
insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');

-- Usuária A cria dados
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.items (id, kind, title, category, recurrence, start_time, end_time)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'evento', 'Anatomia', 'aula',
          '{"freq":"weekly","weekdays":[1],"startsOn":"2026-11-02"}', '07:30', '09:10');
insert into public.items (id, kind, title, category, date) values ('aaaaaaaa-0000-0000-0000-000000000002', 'tarefa', 'Resumo', 'estudo', '2026-11-22');
insert into public.item_occurrences (item_id, occurrence_date, done) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-11-16', true);
insert into public.exams (id, subject, title, date) values ('eeeeeeee-0000-0000-0000-000000000001', 'Anatomia', 'N1', '2026-11-27');
insert into public.exam_topics (exam_id, title, position) values ('eeeeeeee-0000-0000-0000-000000000001', 'Plexo braquial', 0);
insert into public.user_settings (category_colors) values ('{"aula":"#A8DADC"}');

do $$ begin
  if (select user_id from public.items limit 1) <> '11111111-1111-1111-1111-111111111111' then
    raise exception 'user_id deveria vir de auth.uid()';
  end if;
  raise notice 'ok - user_id preenchido automaticamente';
end $$;

-- Usuária B não enxerga nem altera nada de A
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select (select count(*) from public.items) + (select count(*) from public.item_occurrences)
       + (select count(*) from public.exams) + (select count(*) from public.exam_topics)
       + (select count(*) from public.user_settings) into n;
  if n <> 0 then raise exception 'B enxergou % linhas de A', n; end if;
  raise notice 'ok - outra conta não lê dados alheios';
end $$;

do $$ declare n int; begin
  update public.items set title = 'hack' where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B alterou itens de A'; end if;
  delete from public.exams where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B apagou provas de A'; end if;
  raise notice 'ok - outra conta não altera nem apaga dados alheios';
end $$;

do $$ begin
  begin
    insert into public.items (kind, title, category, date, user_id)
      values ('tarefa', 'forjada', 'estudo', '2026-11-22', '11111111-1111-1111-1111-111111111111');
    raise exception 'B inseriu linha em nome de A';
  exception when insufficient_privilege then raise notice 'ok - não é possível gravar em nome de outra conta';
  end;
end $$;

do $$ begin
  begin
    -- B tenta anexar ocorrência/conteúdo a item/prova de A (mesmo sabendo o UUID)
    insert into public.item_occurrences (item_id, occurrence_date, done) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-11-23', true);
    raise exception 'B anexou ocorrência ao item de A';
  exception when foreign_key_violation then raise notice 'ok - não é possível anexar dados a itens de outra conta';
  end;
  begin
    insert into public.exam_topics (exam_id, title) values ('eeeeeeee-0000-0000-0000-000000000001', 'x');
    raise exception 'B anexou conteúdo à prova de A';
  exception when foreign_key_violation then null;
  end;
end $$;

-- Visitante sem login
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  begin
    perform count(*) from public.items;
    raise exception 'anon conseguiu ler items';
  exception when insufficient_privilege then raise notice 'ok - visitante sem login não acessa as tabelas';
  end;
end $$;

-- Restrições de integridade
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$ begin
  begin
    insert into public.items (kind, title, category, date, start_time, end_time) values ('evento', 'x', 'aula', '2026-11-22', '10:00', '09:00');
    raise exception 'aceitou término antes do início';
  exception when check_violation then null; end;
  begin
    insert into public.items (kind, title, category, recurrence) values ('evento', 'x', 'aula', '{"freq":"daily"}');
    raise exception 'aceitou recorrência inválida';
  exception when check_violation then null; end;
  begin
    insert into public.items (kind, title, category, date) values ('tarefa', 'x', 'inventada', '2026-11-22');
    raise exception 'aceitou categoria inexistente';
  exception when check_violation then null; end;
  raise notice 'ok - restrições de integridade (horário, recorrência, categoria)';
end $$;

-- Exclusão em cascata
delete from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000001';
delete from public.exams where id = 'eeeeeeee-0000-0000-0000-000000000001';
do $$ begin
  if exists (select 1 from public.item_occurrences) or exists (select 1 from public.exam_topics) then
    raise exception 'cascata falhou';
  end if;
  raise notice 'ok - excluir item/prova remove ocorrências/conteúdos';
end $$;

-- updated_at
do $$ declare t0 timestamptz; t1 timestamptz; begin
  select updated_at into t0 from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000002';
  perform pg_sleep(0.01);
  update public.items set done_at = now() where id = 'aaaaaaaa-0000-0000-0000-000000000002';
  select updated_at into t1 from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000002';
  if t1 <= t0 then raise exception 'updated_at não mudou'; end if;
  raise notice 'ok - updated_at atualizado automaticamente';
end $$;

-- ================= Desempenho (0002) =================
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.exams (id, subject, title, date) values ('eeeeeeee-0000-0000-0000-000000000009', 'Pediatria', 'AIM 2', '2026-11-23');
insert into public.semesters (id, name, starts_on, ends_on) values ('5e5e5e5e-0000-0000-0000-000000000001', '2026.2', '2026-08-03', '2027-01-08');
insert into public.disciplines (id, semester_id, name, aliases, passing_grade, recovery_passing)
  values ('d1d1d1d1-0000-0000-0000-000000000001', '5e5e5e5e-0000-0000-0000-000000000001', 'Pediatria', '{"Pediatria / Neonatologia","Ped"}', 7, 5);
insert into public.assessments (discipline_id, name, weight, grade, exam_id)
  values ('d1d1d1d1-0000-0000-0000-000000000001', 'AIM 2', 2, 8.5, 'eeeeeeee-0000-0000-0000-000000000009');

do $$ begin
  begin
    insert into public.assessments (discipline_id, name, weight, grade, max_grade) values ('d1d1d1d1-0000-0000-0000-000000000001', 'x', 2, 11, 10);
    raise exception 'aceitou nota acima da escala';
  exception when check_violation then null; end;
  begin
    insert into public.disciplines (semester_id, name, passing_grade) values ('5e5e5e5e-0000-0000-0000-000000000001', 'y', 12);
    raise exception 'aceitou média acima de 10';
  exception when check_violation then null; end;
  begin
    insert into public.assessments (discipline_id, name, exam_id) values ('d1d1d1d1-0000-0000-0000-000000000001', 'dup', 'eeeeeeee-0000-0000-0000-000000000009');
    raise exception 'aceitou a mesma prova em duas avaliações';
  exception when unique_violation then null; end;
  raise notice 'ok - desempenho: restrições (escala, média, prova única)';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select (select count(*) from public.semesters) + (select count(*) from public.disciplines) + (select count(*) from public.assessments) into n;
  if n <> 0 then raise exception 'B enxergou % linhas de desempenho de A', n; end if;
  begin
    insert into public.disciplines (semester_id, name) values ('5e5e5e5e-0000-0000-0000-000000000001', 'invasão');
    raise exception 'B anexou disciplina ao semestre de A';
  exception when foreign_key_violation then null; end;
  raise notice 'ok - desempenho: outra conta não lê nem anexa dados';
end $$;

select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
delete from public.exams where id = 'eeeeeeee-0000-0000-0000-000000000009';
do $$ begin
  if (select exam_id from public.assessments where name = 'AIM 2') is not null then raise exception 'vínculo não foi limpo'; end if;
  if (select grade from public.assessments where name = 'AIM 2') <> 8.5 then raise exception 'nota perdida ao apagar a prova'; end if;
  raise notice 'ok - desempenho: apagar a prova do calendário mantém a nota';
end $$;
delete from public.semesters where id = '5e5e5e5e-0000-0000-0000-000000000001';
do $$ begin
  if exists (select 1 from public.disciplines) or exists (select 1 from public.assessments) then raise exception 'cascata do semestre falhou'; end if;
  raise notice 'ok - desempenho: apagar o semestre remove disciplinas e avaliações';
end $$;

-- ================= Drive (0003) =================
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.items (id, kind, title, category, date) values ('aaaaaaaa-0000-0000-0000-0000000000d1', 'evento', 'Pediatria — Aula 20', 'aula', '2026-12-07');
insert into public.google_connections (refresh_token_enc, google_email) values ('cifrado', 'eu@example.com');
insert into public.drive_folders (subject_key, subject_label, folder_id, folder_name) values ('pediatria', 'Pediatria', 'F1', 'Pediatria');
insert into public.material_links (item_id, drive_file_id, name) values ('aaaaaaaa-0000-0000-0000-0000000000d1', 'FILE1', 'Aula 20.pdf');

do $$ begin
  begin
    insert into public.material_links (drive_file_id, name) values ('X', 'sem alvo');
    raise exception 'aceitou vínculo sem aula/prova';
  exception when check_violation then null; end;
  begin
    insert into public.material_links (item_id, drive_file_id, name) values ('aaaaaaaa-0000-0000-0000-0000000000d1', 'FILE1', 'repetido');
    raise exception 'aceitou o mesmo arquivo duas vezes na mesma aula';
  exception when unique_violation then null; end;
  raise notice 'ok - drive: restrições (alvo obrigatório, sem duplicar arquivo)';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select (select count(*) from public.google_connections) + (select count(*) from public.drive_folders) + (select count(*) from public.material_links) into n;
  if n <> 0 then raise exception 'B enxergou % linhas do Drive de A', n; end if;
  begin
    insert into public.material_links (item_id, drive_file_id, name) values ('aaaaaaaa-0000-0000-0000-0000000000d1', 'Y', 'invasão');
    raise exception 'B vinculou material à aula de A';
  exception when foreign_key_violation then null; end;
  raise notice 'ok - drive: outra conta não lê conexão/pastas/vínculos nem anexa material';
end $$;

reset role;
set role anon;
do $$ begin
  begin
    perform count(*) from public.google_connections;
    raise exception 'anon leu google_connections';
  exception when insufficient_privilege then raise notice 'ok - drive: visitante sem login não acessa a conexão'; end;
end $$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
delete from public.items where id = 'aaaaaaaa-0000-0000-0000-0000000000d1';
do $$ begin
  if exists (select 1 from public.material_links) then raise exception 'vínculo órfão'; end if;
  raise notice 'ok - drive: excluir a aula remove os vínculos (o arquivo no Drive não é tocado)';
end $$;

-- ---------------- Vida · Finanças ----------------
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.fin_settings (reserve_pct, saved_base, saved_since) values (25, 982, '2026-12');
insert into public.fin_accounts (id, name, kind) values ('f1000000-0000-0000-0000-000000000001', 'Cartão 1', 'cartao');
insert into public.fin_months (month, income, paid_manual, bank_balance) values ('2026-12', 750, 200, 982);
insert into public.fin_month_values (account_id, month, amount, paid) values ('f1000000-0000-0000-0000-000000000001', '2026-12', 291.06, true);

do $$ begin
  begin insert into public.fin_months (month, income) values ('2026-13', 1); raise exception 'aceitou mês inválido';
  exception when check_violation then null; end;
  begin insert into public.fin_accounts (name, kind) values ('x', 'poupanca'); raise exception 'aceitou tipo de conta inválido';
  exception when check_violation then null; end;
  begin insert into public.fin_month_values (account_id, month, amount) values ('f1000000-0000-0000-0000-000000000001', '2026-11', -5); raise exception 'aceitou valor negativo';
  exception when check_violation then null; end;
  begin insert into public.fin_settings (user_id, reserve_pct) values ('11111111-1111-1111-1111-111111111111', 150); raise exception 'aceitou %% acima de 100';
  exception when check_violation or unique_violation then null; end;
  raise notice 'ok - finanças: restrições (mês, tipo de conta, valores, %%)';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select (select count(*) from public.fin_settings) + (select count(*) from public.fin_accounts)
       + (select count(*) from public.fin_months) + (select count(*) from public.fin_month_values) into n;
  if n <> 0 then raise exception 'B enxergou % linhas financeiras de A', n; end if;
  update public.fin_months set income = 0 where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B alterou meses de A'; end if;
  begin
    insert into public.fin_month_values (account_id, month, amount) values ('f1000000-0000-0000-0000-000000000001', '2027-01', 1);
    raise exception 'B lançou valor na conta de A';
  exception when foreign_key_violation then null; end;
  raise notice 'ok - finanças: outra conta não lê, não altera e não lança valores nas contas alheias';
end $$;

reset role;
set role anon;
do $$ begin
  begin perform count(*) from public.fin_months; raise exception 'anon leu fin_months';
  exception when insufficient_privilege then raise notice 'ok - finanças: visitante sem login não acessa nada'; end;
end $$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
delete from public.fin_accounts where id = 'f1000000-0000-0000-0000-000000000001';
do $$ begin
  if exists (select 1 from public.fin_month_values) then raise exception 'valor órfão'; end if;
  raise notice 'ok - finanças: apagar a conta remove os valores dela';
end $$;

-- ---------------- Vida · Planejamento de compras ----------------
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.fin_purchases (id, name, price, priority, link, saved, monthly)
  values ('f2000000-0000-0000-0000-000000000001', 'Estetoscópio', 650, 'alta', 'https://exemplo.com/item', 100, 150);
do $$ begin
  begin insert into public.fin_purchases (name, price) values ('x', 0); raise exception 'aceitou preço zero';
  exception when check_violation then null; end;
  begin insert into public.fin_purchases (name, price, priority) values ('x', 1, 'urgente'); raise exception 'aceitou prioridade inválida';
  exception when check_violation then null; end;
  begin insert into public.fin_purchases (name, price, link) values ('x', 1, 'javascript:alert(1)'); raise exception 'aceitou link perigoso';
  exception when check_violation then null; end;
  begin insert into public.fin_purchases (name, price, saved) values ('x', 1, -1); raise exception 'aceitou juntado negativo';
  exception when check_violation then null; end;
  raise notice 'ok - compras: restrições (preço, prioridade, link só http/https, valores)';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select count(*) into n from public.fin_purchases;
  if n <> 0 then raise exception 'B enxergou compras de A'; end if;
  update public.fin_purchases set saved = 0 where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B alterou compras de A'; end if;
  delete from public.fin_purchases where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B apagou compras de A'; end if;
  begin
    insert into public.fin_purchases (user_id, name, price) values ('11111111-1111-1111-1111-111111111111', 'x', 1);
    raise exception 'B criou compra em nome de A';
  exception when insufficient_privilege then null; end;
  raise notice 'ok - compras: outra conta não lê, não altera, não apaga e não cria em nome de outra';
end $$;

reset role;
set role anon;
do $$ begin
  begin perform count(*) from public.fin_purchases; raise exception 'anon leu fin_purchases';
  exception when insufficient_privilege then raise notice 'ok - compras: visitante sem login não acessa nada'; end;
end $$;

-- ---------------- Vida · Psicologia ----------------
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.psy_themes (id, name) values ('f3000000-0000-0000-0000-000000000001', 'Ansiedade');
insert into public.psy_sessions (id, session_date, therapist, notes, mood_before, mood_after)
  values ('f3000000-0000-0000-0000-0000000000a1', '2026-12-02', 'Dra. X', 'anotação privada', 2, 4);
insert into public.psy_session_themes (session_id, theme_id) values ('f3000000-0000-0000-0000-0000000000a1', 'f3000000-0000-0000-0000-000000000001');
insert into public.psy_points (body) values ('Falar sobre a prova');
insert into public.psy_guidance (body, status) values ('Respiração antes de estudar', 'tentando');

do $$ begin
  begin insert into public.psy_themes (name) values (' ansiedade '); raise exception 'aceitou tema duplicado';
  exception when unique_violation then null; end;
  begin insert into public.psy_sessions (session_date, mood_before) values ('2026-12-03', 6); raise exception 'aceitou humor 6';
  exception when check_violation then null; end;
  begin insert into public.psy_guidance (body, status) values ('x', 'esquecido'); raise exception 'aceitou status inválido';
  exception when check_violation then null; end;
  begin insert into public.psy_points (body) values ('   '); raise exception 'aceitou ponto vazio';
  exception when check_violation then null; end;
  raise notice 'ok - psicologia: restrições (tema único, humor 1–5, status, texto)';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select (select count(*) from public.psy_themes) + (select count(*) from public.psy_sessions) + (select count(*) from public.psy_session_themes)
       + (select count(*) from public.psy_points) + (select count(*) from public.psy_guidance) into n;
  if n <> 0 then raise exception 'B enxergou % registros de psicologia de A', n; end if;
  update public.psy_sessions set notes = 'x' where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B alterou sessões de A'; end if;
  delete from public.psy_guidance where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B apagou orientações de A'; end if;
  -- B cria um tema próprio e tenta ligá-lo à sessão de A
  insert into public.psy_themes (id, name) values ('f3000000-0000-0000-0000-000000000002', 'Tema de B');
  begin
    insert into public.psy_session_themes (session_id, theme_id) values ('f3000000-0000-0000-0000-0000000000a1', 'f3000000-0000-0000-0000-000000000002');
    raise exception 'B marcou tema na sessão de A';
  exception when foreign_key_violation then null; end;
  raise notice 'ok - psicologia: outra conta não lê, não altera, não apaga e não mexe nas sessões alheias';
end $$;

reset role;
set role anon;
do $$ begin
  begin perform count(*) from public.psy_sessions; raise exception 'anon leu psy_sessions';
  exception when insufficient_privilege then raise notice 'ok - psicologia: visitante sem login não acessa nada'; end;
end $$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
delete from public.psy_sessions where id = 'f3000000-0000-0000-0000-0000000000a1';
do $$ begin
  if exists (select 1 from public.psy_session_themes) then raise exception 'tema de sessão órfão'; end if;
  if not exists (select 1 from public.psy_themes) then raise exception 'apagou o tema junto'; end if;
  raise notice 'ok - psicologia: apagar a sessão remove só as marcações de tema dela';
end $$;

-- ---------------- Vida · Saúde ----------------
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.health_bio (measured_on, weight_kg, body_fat_pct) values ('2026-12-01', 62.4, 27.5);
insert into public.health_goals (metric, target, direction) values ('body_fat_pct', 25, 'max'), ('pilates_week', 2, 'min');
insert into public.health_pilates (done_on, minutes, kind) values ('2026-12-02', 50, 'aparelho');
insert into public.health_meds (name, dose, schedule) values ('Remédio X', '1 comprimido', 'manhã');
insert into public.health_appointments (at_date, kind, return_on) values ('2026-12-10', 'Endocrinologia', '2027-03-10');

do $$ begin
  begin insert into public.health_bio (measured_on) values ('2026-12-02'); raise exception 'aceitou medição vazia';
  exception when check_violation then null; end;
  begin insert into public.health_bio (measured_on, body_fat_pct) values ('2026-12-02', 95); raise exception 'aceitou gordura 95%%';
  exception when check_violation then null; end;
  begin insert into public.health_goals (metric, target, direction) values ('altura', 1, 'max'); raise exception 'aceitou meta desconhecida';
  exception when check_violation then null; end;
  begin insert into public.health_pilates (done_on, kind) values ('2026-12-02', 'crossfit'); raise exception 'aceitou tipo inválido';
  exception when check_violation then null; end;
  begin insert into public.health_meds (name) values ('  '); raise exception 'aceitou remédio sem nome';
  exception when check_violation then null; end;
  raise notice 'ok - saúde: restrições (medição com ao menos um valor, faixas, metas, tipos)';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select (select count(*) from public.health_bio) + (select count(*) from public.health_goals) + (select count(*) from public.health_pilates)
       + (select count(*) from public.health_meds) + (select count(*) from public.health_appointments) into n;
  if n <> 0 then raise exception 'B enxergou % registros de saúde de A', n; end if;
  update public.health_meds set dose = '10 comprimidos' where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B alterou a dose de A'; end if;
  delete from public.health_bio where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B apagou medições de A'; end if;
  begin
    insert into public.health_meds (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'intruso');
    raise exception 'B criou remédio em nome de A';
  exception when insufficient_privilege then null; end;
  raise notice 'ok - saúde: outra conta não lê, não altera (nem dose), não apaga e não cria em nome de outra';
end $$;

reset role;
set role anon;
do $$ begin
  begin perform count(*) from public.health_meds; raise exception 'anon leu health_meds';
  exception when insufficient_privilege then raise notice 'ok - saúde: visitante sem login não acessa nada'; end;
end $$;

-- ---------------- Vida · Emocional e Plano de crise ----------------
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.emo_checkins (logged_on, mood, anxiety, sleep_hours, emotions) values ('2026-12-03', 2, 7, 5.5, '{ansiosa,cansada}');
insert into public.crisis_plan (warning_signs, contacts) values ('["não consigo dormir"]', '[{"name": "Mãe", "phone": "85999990000"}]');

do $$ begin
  begin insert into public.emo_checkins (logged_on) values ('2026-12-03'); raise exception 'aceitou registro vazio';
  exception when check_violation then null; end;
  begin insert into public.emo_checkins (logged_on, anxiety) values ('2026-12-03', 11); raise exception 'aceitou ansiedade 11';
  exception when check_violation then null; end;
  begin insert into public.emo_checkins (logged_on, emotions) values ('2026-12-03', '{inventada}'); raise exception 'aceitou emoção fora da lista';
  exception when check_violation then null; end;
  begin update public.crisis_plan set coping = '"texto"'; raise exception 'aceitou lista que não é array';
  exception when check_violation then null; end;
  raise notice 'ok - emocional: restrições (registro com conteúdo, faixas, emoções da lista, plano em listas)';
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  select (select count(*) from public.emo_checkins) + (select count(*) from public.crisis_plan) into n;
  if n <> 0 then raise exception 'B enxergou % registros emocionais/plano de A', n; end if;
  update public.crisis_plan set contacts = '[]' where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B alterou o plano de crise de A'; end if;
  delete from public.emo_checkins where true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B apagou registros de A'; end if;
  begin
    insert into public.crisis_plan (user_id) values ('11111111-1111-1111-1111-111111111111');
    raise exception 'B criou plano em nome de A';
  exception when insufficient_privilege or unique_violation then null; end;
  raise notice 'ok - emocional: outra conta não lê, não altera, não apaga e não cria em nome de outra';
end $$;

reset role;
set role anon;
do $$ begin
  begin perform count(*) from public.crisis_plan; raise exception 'anon leu crisis_plan';
  exception when insufficient_privilege then raise notice 'ok - emocional: visitante sem login não acessa nada'; end;
end $$;
