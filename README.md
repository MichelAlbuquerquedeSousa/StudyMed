# StudyMed

Planner acadêmico pessoal (PWA) para a rotina da faculdade de Medicina.
Next.js 16 · TypeScript · Tailwind CSS 4 · Supabase (a partir da Etapa 2).

> **Versão 1 completa (Etapas 1 a 5) + Desempenho Acadêmico + Materiais do Google Drive.** Os dados ficam no Supabase,
> protegidos por RLS, e sincronizam entre computador, iPhone e tablet.
> Configuração passo a passo: [`docs/CONFIGURACAO-SUPABASE.md`](docs/CONFIGURACAO-SUPABASE.md).
> Publicar e instalar no iPhone/tablet: [`docs/PUBLICAR-E-INSTALAR.md`](docs/PUBLICAR-E-INSTALAR.md).

Arquitetura, modelo de dados e plano de etapas: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Rodar localmente

Requisitos: Node.js 20.9+ (testado com 22).

```bash
npm install
cp .env.example .env.local   # e preencha com os dados do Supabase
npm run dev                  # http://localhost:3000
```

Para testar no iPhone/tablet na mesma rede Wi-Fi: `npm run dev -- -H 0.0.0.0` e abra
`http://IP-DO-COMPUTADOR:3000` no aparelho.

## Verificações

```bash
npm test               # testes unitários (datas/fuso, recorrência, progresso, conversões banco ↔ app)
npm run test:db        # regras de segurança (RLS) num Postgres temporário local
npm run check:supabase # confere o projeto Supabase real (tabelas criadas e bloqueadas para visitantes)
npm run lint
npm run typecheck
npm run build
```

## Desempenho Acadêmico

- Aba **Notas** dentro de Provas: semestres, disciplinas e avaliações com **valor em pontos**
  digitado por você (ex.: 3 AIMs valendo 6 ⇒ 2 cada, com o atalho "Grupo").
- Cálculo automático: pontos, média parcial/final, situação, **quanto falta** para a média de
  aprovação e para uma meta escolhida ("Quero fechar com 8"), recuperação "(média + nota) ÷ 2".
- As **provas do calendário** viram avaliações sem cadastro duplicado; lançar a nota (inclusive na
  tela da prova) marca a prova como realizada.
- **Simulador** (não grava): notas hipotéticas nas avaliações que faltam, com atalhos "todas com 7".
- **Painel**: médias do semestre em gráfico, evolução da média de cada disciplina, comparativo entre
  semestres (gráfico + tabela) e **relatório do semestre** pronto para imprimir ou salvar em PDF —
  tudo calculado só com as notas registradas.
- Requer a migração `supabase/migrations/0002_desempenho.sql`.
- Motor de cálculo em `src/lib/grades.ts` (testes em `tests/grades.test.ts`).

## Materiais do Google Drive

- Na aula (calendário) e na prova: seção **Materiais** — abre o arquivo direto no Drive, lista quando
  há vários, ou **Encontrar no Drive** (sugestões pelo tema da aula, busca por nome e conteúdo,
  navegação pelas pastas e pasta fixa por disciplina).
- O Drive continua sendo o único repositório: o banco guarda só o ID, o nome e o link de cada
  arquivo. Vínculo pelo ID ⇒ renomear/mover no Drive não quebra; apagados aparecem sinalizados.
- Acesso somente leitura; token criptografado no servidor. Requer a migração
  `supabase/migrations/0003_drive.sql` e o passo a passo de
  [`docs/CONFIGURACAO-GOOGLE-DRIVE.md`](docs/CONFIGURACAO-GOOGLE-DRIVE.md).

## Vida · Finanças (Meu mês livre)

- Renda, contas (valem para todos os meses; valor por mês), reserva automática
  (`min(renda × %, renda − contas)`, ou valor digitado), **livre para gastar** e quanto dá por dia
  nos dias que restam; contas pagas (✓ ou valor digitado), saldo do banco, dinheiro guardado e
  histórico de 12 meses. Importação da ferramenta antiga e backup no mesmo formato.
- Cálculos em `src/lib/financas.ts` (testes em `tests/financas.test.ts`). Requer a migração
  `supabase/migrations/0004_financas.sql`. Os dados não ficam guardados no aparelho.
- **Compras:** preço, prioridade, link, quanto já juntou e quanto separar por mês (ou sugestão =
  média do livre dos últimos 3 meses, dividida entre os itens sem valor próprio); meses que faltam,
  mês previsto, "comprei". **Raio-x** sem IA: contas que mais pesam e quanto sobraria reduzindo
  10/20/50%. Cálculos em `src/lib/compras.ts`; requer `supabase/migrations/0005_compras.sql`.

## Vida · Psicologia

- Sessões (data, profissional, temas, anotações, como cheguei/saí 1–5 opcional), pontos para a
  próxima sessão (marcados como levados ao registrar a sessão) e orientações com andamento
  (a fazer, tentando, feito, não serviu).
- Painel só com contagens (`src/lib/psicologia.ts`): temas mais frequentes por período, orientações
  por andamento, pontos pendentes e médias de como cheguei/saí. Não interpreta nem dá diagnóstico.
  Requer `supabase/migrations/0006_psicologia.sql`. Nada fica guardado no aparelho.

## Vida · Saúde

- Bioimpedância digitada (peso, % gordura, massa muscular, % água, gordura visceral, TMB) com
  comparação com a medição anterior e com metas ("até" / "pelo menos"), gráfico e histórico.
- Pilates: aulas, contagem por semana (8 semanas), meta semanal e semanas seguidas na meta.
- Remédios exatamente como anotados (o app não sugere nem altera remédio ou dose) e consultas/
  exames com retorno. Cálculos em `src/lib/saude.ts`; requer `supabase/migrations/0007_saude.sql`.

## Vida · Emocional e Plano de crise

- Registro rápido (tudo opcional): humor, ansiedade 0–10, energia, sono (horas e qualidade),
  emoções de uma lista, o que influenciou e notas. Histórico por dia, com edição.
- Padrões só com estatística (`src/lib/emocional.ts`): médias semanais, ansiedade com <6 h × ≥7 h
  de sono, humor por dia da semana e emoções mais marcadas; cada comparação exige 5 registros por
  grupo. Sem IA, sem diagnóstico, sem sugestão de tratamento.
- Registro com humor 1 ou ansiedade ≥ 8 mostra, com calma, o atalho do Plano de crise e do CVV 188.
- Plano de crise em 7 partes, com botões de ligar e CVV/SAMU fixos no topo. Só o plano fica copiado
  no aparelho para abrir sem internet (apagado ao sair da conta); registros emocionais nunca.
  Requer `supabase/migrations/0008_emocional.sql`.

## Etapa 5

- Importar planejamento por texto colado ou PDF com texto: prévia editável, sinais de dados
  ambíguos/incompletos, duplicatas e conflitos, confirmação, e desfazer por lote.
  Detalhes em [`docs/IMPORTACAO.md`](docs/IMPORTACAO.md).
- "Importar" na barra inferior do celular.

## Etapa 4

- Instalável no iPhone, tablet Samsung e computador: manifest, ícones (incluindo maskable e
  apple-touch-icon), modo tela cheia e atalhos (Agenda, Tarefas, Provas).
- Service worker próprio (`public/sw.js`): páginas com rede primeiro e cópia offline; arquivos do
  Next em cache; Supabase nunca passa pelo cache. Telas principais guardadas após o login.
- Sem internet: aviso no topo, consulta dos dados salvos; alterações que falham são desfeitas na tela.
- Aviso de nova versão com botão "Atualizar"; ao sair da conta, o cache do aparelho é apagado.
- Cabeçalhos de segurança (nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy).
- Ícones gerados por `node scripts/generate-icons.mjs` a partir de `scripts/icon.svg`.

## Etapa 3

- Formulário completo de atividade (criar e editar): tarefa ou evento fixo, categoria, data ou
  "sem data", horários (a duração é mantida ao mudar o início), local, observações e repetição
  semanal com data de término.
- Reagendar: itens avulsos mudam de data/horário; em itens recorrentes há **só esta ocorrência**
  (reagendar, cancelar o dia, voltar ao horário original) e **toda a série** (editar, excluir).
  Atalhos "Adiar para amanhã" e "Próxima semana".
- Provas: criar (colando a lista de conteúdos de uma vez), editar e excluir; o botão + também cria provas.
- Conteúdos: arrastar pela alça para reordenar (toque, mouse ou teclado: espaço, setas, espaço).
- Tarefas sem data aparecem em uma seção própria na tela Tarefas.

## Etapa 2

- Login com e-mail e senha, "esqueci minha senha", sair; rotas protegidas.
- Dados no Supabase com RLS; sincronização em tempo real entre aparelhos.
- Atualização otimista com aviso e recarga automática em caso de falha.
- Dados de exemplo opcionais (carregar/remover em Ajustes), sempre marcados como fictícios.

## Etapa 1

- **Dashboard**: saudação, "acontecendo agora / a seguir", programação do dia, tarefas pendentes
  (atrasadas, hoje, próximos dias), próximas provas com contagem regressiva, progresso de estudos,
  atalhos rápidos.
- **Agenda**: visões Dia, Semana e Mês; blocos coloridos por categoria; eventos sobrepostos lado a lado;
  linha do "agora"; filtro por categoria; toque num horário vazio para adicionar.
- **Tarefas**: pendentes e concluídas, agrupadas por dia; checkboxes grandes com microanimação.
- **Provas**: lista cronológica, dias restantes, % concluída; detalhe com checklist de conteúdos
  (marcar, adicionar, renomear, reordenar, excluir).
- **Nova atividade** (botão + sempre visível): tarefa ou evento fixo, categoria, data, horário,
  local e repetição semanal.
- **Ajustes**: tema claro/escuro/automático e cores das categorias personalizáveis (com aviso de contraste).
- Fuso **America/Fortaleza** em todos os cálculos, mesmo com o aparelho em outro fuso.
