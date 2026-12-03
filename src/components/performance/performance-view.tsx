"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart3, CalendarClock, ChevronRight, Database, FileText, GraduationCap, Pencil, Plus } from "lucide-react";
import { BarList } from "./charts";
import { currentSemester, disciplineResult, unlinkedExams } from "@/lib/performance";
import { formatShortDate, formatWeekdayShort } from "@/lib/time";
import type { Discipline, Exam } from "@/lib/types";
import { useApp, newId } from "@/store/app-store";
import { useNow } from "@/store/use-now";
import { Card, EmptyState, PageHeader } from "../ui/card";
import { fieldBase, PrimaryButton, SecondaryButton } from "../ui/form";
import { catVar } from "../ui/icons";
import { ProgressBar } from "../ui/progress";
import { DisciplineSheet, SemesterSheet } from "./forms";
import { fmt, ProvasTabs, StatusChip } from "./shared";

export function PerformanceView() {
  const now = useNow();
  if (!now) return null;
  return <Overview today={now.today} />;
}

function Overview({ today }: { today: string }) {
  const ready = useApp((s) => s.performanceReady);
  const semesters = useApp((s) => s.semesters);
  const disciplines = useApp((s) => s.disciplines);
  const assessments = useApp((s) => s.assessments);
  const exams = useApp((s) => s.exams);
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState<null | "novo-semestre" | "editar-semestre" | "nova-disciplina">(null);

  const semester = semesters.find((s) => s.id === picked) ?? currentSemester(semesters, today);
  const mine = useMemo(() => (semester ? disciplines.filter((d) => d.semesterId === semester.id).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) : []), [disciplines, semester]);
  const results = useMemo(() => new Map(mine.map((d) => [d.id, disciplineResult(d, assessments)])), [mine, assessments]);
  const pendingExams = useMemo(() => (semester ? unlinkedExams(semester, exams, disciplines, assessments) : []), [semester, exams, disciplines, assessments]);

  const header = (
    <>
      <ProvasTabs active="notas" />
      <PageHeader title="Notas" subtitle="Médias, situação e o que falta em cada disciplina" />
    </>
  );

  if (!ready) {
    return (
      <div>
        {header}
        <EmptyState
          icon={<Database className="size-6" />}
          title="Falta criar as tabelas de notas no Supabase"
          text="Rode o arquivo supabase/migrations/0002_desempenho.sql no SQL Editor do Supabase (como fez com o primeiro). O resto do app continua funcionando normalmente."
        />
      </div>
    );
  }

  if (!semester) {
    return (
      <div>
        {header}
        <Card className="text-center md:p-10">
          <GraduationCap className="mx-auto mb-3 size-8 text-muted" />
          <h2 className="text-lg font-semibold">Comece pelo semestre</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">Crie o semestre atual e depois as disciplinas com os valores de cada avaliação. As provas do calendário podem ser trazidas sem cadastro duplicado.</p>
          <PrimaryButton type="button" className="mt-5" onClick={() => setSheet("novo-semestre")}>
            Criar semestre
          </PrimaryButton>
        </Card>
        {sheet === "novo-semestre" && <SemesterSheet today={today} onClose={() => setSheet(null)} onSaved={setPicked} />}
      </div>
    );
  }

  const all = [...results.values()];
  const graded = assessments.filter((a) => mine.some((d) => d.id === a.disciplineId) && a.grade !== undefined).length;
  const total = assessments.filter((a) => mine.some((d) => d.id === a.disciplineId)).length;
  const attention = mine.filter((d) => {
    const r = results.get(d.id)!;
    return r.status === "recuperacao" || r.status === "reprovada" || (r.neededOnRemaining !== null && r.neededOnRemaining > 8);
  });

  return (
    <div className="space-y-5">
      {header}

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select value={semester.id} onChange={(e) => setPicked(e.target.value)} aria-label="Semestre" className={`${fieldBase} w-auto font-semibold`}>
            {[...semesters]
              .sort((a, b) => b.name.localeCompare(a.name))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  Semestre {s.name}
                </option>
              ))}
          </select>
          <SecondaryButton onClick={() => setSheet("editar-semestre")} aria-label="Editar semestre">
            <Pencil className="size-4" />
          </SecondaryButton>
          <SecondaryButton onClick={() => setSheet("novo-semestre")}>
            <Plus className="size-4" /> Semestre
          </SecondaryButton>
          <SecondaryButton onClick={() => setSheet("nova-disciplina")} className="border-accent text-accent">
            <Plus className="size-4" /> Disciplina
          </SecondaryButton>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="tint-soft rounded-full px-3 py-1 font-medium" style={catVar("aula")}>
            {mine.length} {mine.length === 1 ? "disciplina" : "disciplinas"}
          </span>
          <span className="tint-soft rounded-full px-3 py-1 font-medium" style={catVar("estudo")}>
            {graded} de {total} avaliações com nota
          </span>
          {attention.length > 0 && (
            <span className="tint-soft rounded-full px-3 py-1 font-medium" style={catVar("prova")}>
              {attention.length} {attention.length === 1 ? "pede" : "pedem"} atenção
            </span>
          )}
          {all.every((r) => r.status === "aprovada") && mine.length > 0 && (
            <span className="tint-soft rounded-full px-3 py-1 font-medium" style={catVar("estudo")}>
              Todas aprovadas
            </span>
          )}
        </div>
      </Card>

      {mine.length === 0 ? (
        <Card className="text-center">
          <GraduationCap className="mx-auto mb-2 size-7 text-muted" />
          <p className="font-medium">Nenhuma disciplina neste semestre</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Adicione as disciplinas e os valores das avaliações.</p>
          <PrimaryButton type="button" className="mt-4" onClick={() => setSheet("nova-disciplina")}>
            Nova disciplina
          </PrimaryButton>
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((d) => (
            <DisciplineCard key={d.id} d={d} result={results.get(d.id)!} />
          ))}
        </ul>
      )}
      {mine.some((d) => results.get(d.id)!.partialAverage !== null) && (
        <Card>
          <h2 className="mb-4 font-semibold">Médias do semestre</h2>
          <BarList
            label="Média atual de cada disciplina"
            reference={sharedPassing(mine)}
            referenceLabel={sharedPassing(mine) !== undefined ? `média para aprovação (${fmt(sharedPassing(mine))})` : undefined}
            data={mine.map((d) => {
              const r = results.get(d.id)!;
              return {
                key: d.id,
                label: d.name,
                value: r.finalAverage ?? r.partialAverage,
                href: `/provas/notas/${d.id}`,
                detail: r.partialAverage === null ? "sem notas lançadas" : `${r.finalAverage !== null ? "média final" : "média parcial"} · ${fmt(r.earned)} de ${fmt(r.totalWeight)} pontos`,
              };
            })}
          />
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href={`/provas/notas/relatorio/${semester.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
          <FileText className="size-4" /> Relatório do semestre
        </Link>
        <Link href="/provas/notas/comparativo" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
          <BarChart3 className="size-4" /> Comparativo entre semestres
        </Link>
      </div>

      {pendingExams.length > 0 && <PendingExams items={pendingExams} disciplines={mine} />}

      {sheet === "novo-semestre" && <SemesterSheet today={today} onClose={() => setSheet(null)} onSaved={setPicked} />}
      {sheet === "editar-semestre" && <SemesterSheet semester={semester} today={today} onClose={() => setSheet(null)} />}
      {sheet === "nova-disciplina" && <DisciplineSheet semesterId={semester.id} onClose={() => setSheet(null)} />}
    </div>
  );
}

function DisciplineCard({ d, result: r }: { d: Discipline; result: ReturnType<typeof disciplineResult> }) {
  const shown = r.finalAverage ?? r.partialAverage;
  const pct = r.totalWeight > 0 ? Math.round((r.gradedWeight / r.totalWeight) * 100) : 0;
  return (
    <li className="min-w-0">
      <Link href={`/provas/notas/${d.id}`} className="flex h-full flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-soft transition-transform hover:-translate-y-0.5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 truncate text-lg font-semibold">{d.name}</h2>
          <StatusChip status={r.status} />
        </div>
        <div className="flex items-end gap-4">
          <div>
            <p className="text-xs font-medium text-muted">{r.finalAverage !== null ? "Média final" : "Média parcial"}</p>
            <p className="text-3xl leading-tight font-semibold tabular-nums">{fmt(shown)}</p>
          </div>
          <div className="min-w-0 flex-1 pb-1 text-sm text-muted">
            {fmt(r.earned)} de {fmt(r.totalWeight)} pontos
          </div>
        </div>
        <ProgressBar percent={pct} category="estudo" label={`Avaliações lançadas em ${d.name}`} />
        <p className="text-sm">
          {r.status === "aprovada" && r.finalAverage === null
            ? "Aprovação garantida."
            : r.neededOnRemaining !== null
              ? r.neededOnRemaining > 10
                ? `Média ${fmt(d.passingGrade)} não é mais alcançável${d.recoveryPassing !== undefined ? " — recuperação" : ""}.`
                : `Precisa de média ${fmt(r.neededOnRemaining)} nas que faltam.`
              : r.neededOnRecovery !== null
                ? `Precisa de ${fmt(r.neededOnRecovery)} na recuperação.`
                : r.issues[0] ?? (r.finalAverage !== null ? "Todas as avaliações lançadas." : "Cadastre as avaliações.")}
        </p>
        <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-accent">
          Abrir <ChevronRight className="size-4" />
        </span>
      </Link>
    </li>
  );
}

function PendingExams({ items, disciplines }: { items: { exam: Exam; discipline?: Discipline }[]; disciplines: Discipline[] }) {
  const saveAssessments = useApp((s) => s.saveAssessments);
  const assessments = useApp((s) => s.assessments);
  const [choice, setChoice] = useState<Record<string, string>>({});
  if (!disciplines.length) return null;
  return (
    <Card>
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <CalendarClock className="size-4 text-muted" /> Provas do calendário sem nota vinculada
      </h2>
      <p className="mb-3 text-sm text-muted">Adicione à disciplina para lançar a nota sem cadastrar a prova de novo. Segundas chamadas não aparecem aqui.</p>
      <ul className="divide-y divide-line">
        {items.slice(0, 20).map(({ exam, discipline }) => {
          const target = choice[exam.id] ?? discipline?.id ?? "";
          const name = exam.title.split(/\s+[—–-]\s+/)[0];
          return (
            <li key={exam.id} className="flex flex-wrap items-center gap-2 py-2.5">
              <div className="w-full min-w-0">
                <p className="truncate font-medium">{exam.title}</p>
                <p className="text-xs text-muted">
                  {formatWeekdayShort(exam.date)} {formatShortDate(exam.date)}
                  {exam.startTime && ` · ${exam.startTime}`}
                </p>
              </div>
              <select value={target} onChange={(e) => setChoice((c) => ({ ...c, [exam.id]: e.target.value }))} aria-label={`Disciplina de ${exam.title}`} className={`${fieldBase} min-w-0 flex-1 text-sm sm:max-w-[14rem]`}>
                <option value="">Disciplina…</option>
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <SecondaryButton
                disabled={!target}
                onClick={() => {
                  // Reaproveita uma avaliação com o mesmo nome ainda sem prova vinculada; senão, cria.
                  const same = assessments.find((a) => a.disciplineId === target && !a.examId && a.name.toLowerCase() === name.toLowerCase());
                  const position = assessments.filter((a) => a.disciplineId === target).length;
                  saveAssessments([
                    same
                      ? { ...same, examId: exam.id }
                      : { id: newId(), disciplineId: target, name, maxGrade: 10, isRecovery: /\bnaf\b|recupera/i.test(name), examId: exam.id, position },
                  ]);
                }}
              >
                Adicionar
              </SecondaryButton>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Linha de referência só quando todas as disciplinas têm a mesma média de aprovação. */
function sharedPassing(list: Discipline[]): number | undefined {
  const values = [...new Set(list.map((d) => d.passingGrade))];
  return values.length === 1 && values[0] !== undefined ? values[0] : undefined;
}
