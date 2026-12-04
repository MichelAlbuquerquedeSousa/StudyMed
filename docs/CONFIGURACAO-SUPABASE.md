# Configuração do Supabase

Projeto: `qgrsoqmpdijuvoelhozr` · Plano gratuito.

## 1. Criar as tabelas (uma vez)

1. Abra o painel do Supabase → **SQL Editor** → **New query**.
2. Cole **todo** o conteúdo de [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql).
3. Clique em **Run**. Deve aparecer "Success. No rows returned".

Para conferir (no computador, com o projeto baixado):

```bash
npm run check:supabase
```

Ele confirma que o cadastro público está desativado, que cada tabela existe e que um visitante
sem login não lê nem grava nada.

### 1b. Desempenho Acadêmico (notas)
Do mesmo jeito, rode **também** [`supabase/migrations/0002_desempenho.sql`](../supabase/migrations/0002_desempenho.sql)
(SQL Editor → New query → colar → Run). Ele só acrescenta as tabelas de semestres, disciplinas
e avaliações; nada do que já existe é alterado. Enquanto não for rodado, a aba **Notas** mostra
um aviso e o resto do app funciona normalmente.

### 1c. Materiais do Google Drive
Rode também [`supabase/migrations/0003_drive.sql`](../supabase/migrations/0003_drive.sql). Ele cria
só as tabelas de **vínculos** (conexão com o Google, pasta de cada disciplina e link de cada
arquivo); nenhum arquivo é copiado para o Supabase. A configuração do Google está em
[`CONFIGURACAO-GOOGLE-DRIVE.md`](CONFIGURACAO-GOOGLE-DRIVE.md).

### 1d. Vida · Finanças (Meu mês livre)
Rode também [`supabase/migrations/0004_financas.sql`](../supabase/migrations/0004_financas.sql).
Cria as tabelas de contas, meses, valores de cada mês e ajustes (% da reserva, dinheiro guardado),
todas com RLS: só a sua conta lê e grava. Enquanto não for rodado, **Vida → Finanças** mostra um aviso.

### 1e. Vida · Planejamento de compras
Rode também [`supabase/migrations/0005_compras.sql`](../supabase/migrations/0005_compras.sql).
Cria a tabela de compras planejadas (com RLS só da sua conta). Enquanto não for rodado, só a aba
**Compras** mostra um aviso; o Mês livre funciona normalmente.

### 1f. Vida · Psicologia
Rode também [`supabase/migrations/0006_psicologia.sql`](../supabase/migrations/0006_psicologia.sql).
Cria as tabelas de sessões, temas, pontos para a próxima sessão e orientações, todas com RLS
só da sua conta. Enquanto não for rodado, **Vida → Psicologia** mostra um aviso.

### 1g. Vida · Saúde
Rode também [`supabase/migrations/0007_saude.sql`](../supabase/migrations/0007_saude.sql).
Cria as tabelas de bioimpedância, metas, pilates, remédios e consultas (RLS só da sua conta).
Enquanto não for rodado, **Vida → Saúde** mostra um aviso.

### 1h. Vida · Emocional e Plano de crise
Rode também [`supabase/migrations/0008_emocional.sql`](../supabase/migrations/0008_emocional.sql).
Cria os registros emocionais e o plano de crise (RLS só da sua conta). Enquanto não for rodado,
**Vida → Emocional** e **Plano de crise** mostram um aviso (os telefones do CVV e do SAMU aparecem sempre).

## 2. Criar a sua conta

Como o cadastro público está desativado, a conta é criada pelo painel:

1. **Authentication → Users → Add user → Create new user**.
2. Informe seu e-mail e uma senha forte.
3. Marque **Auto Confirm User** e clique em **Create user**.

## 3. Endereços permitidos (para "Esqueci minha senha")

**Authentication → URL Configuration**:

- **Site URL**: o endereço onde o app ficar publicado (ex.: `https://studymed-seu-nome.vercel.app`).
  Enquanto não houver deploy, use `http://localhost:3000`.
- **Redirect URLs**: adicione
  - `http://localhost:3000/**`
  - `https://SEU-ENDERECO.vercel.app/**` (quando existir)

O link de redefinição deve ser aberto **no mesmo navegador** em que você pediu a recuperação.

> O e-mail de recuperação usa o servidor de e-mails embutido do Supabase, que tem limite
> de poucos envios por hora no plano gratuito — suficiente para uso pessoal.

## 4. Variáveis de ambiente

O arquivo `.env.local` (não vai para o Git) contém:

```
NEXT_PUBLIC_SUPABASE_URL=https://qgrsoqmpdijuvoelhozr.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

A chave *publishable* é pública por design (vai para o navegador). Quem protege os dados é o RLS.
**Nunca** coloque no app a chave `service_role`/`secret`.

No deploy (Vercel), cadastre as mesmas duas variáveis em **Settings → Environment Variables**.

## Segurança — resumo

| Camada | O que faz |
|---|---|
| Cadastro desativado | Ninguém além de você cria conta |
| RLS em todas as tabelas | Cada linha só é visível/alterável pela dona (`user_id = auth.uid()`) |
| Chaves estrangeiras compostas | Impossível anexar ocorrências/conteúdos a itens de outra conta |
| `anon` sem privilégios | Visitante sem login não acessa nenhuma tabela |
| Proxy do Next.js | Redireciona quem não está logado para `/login` (conveniência; a proteção real é o RLS) |

Testes locais das regras (Postgres temporário, sem tocar no projeto real):

```bash
npm run test:db
```
