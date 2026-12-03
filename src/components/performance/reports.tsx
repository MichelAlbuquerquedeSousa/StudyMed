"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { STATUS_LABEL } from "@/lib/grades";
import { bestAssessments, orderedSemesters, semesterSummary, toComponents } from "@/lib/performance";
import { formatLongDate } from "@/lib/time";
import { useApp } from "@/store/app-store";
import { useNow } from "@/store/use-now";
import { Card, EmptyState, PageHeader } from "../ui/card";
import { SecondaryButton } from "../ui/form";
import { BarList } from "./charts";
import { fmt, StatusChip } from "./shared";

function Back() {
  return (
    <Link href="/provas/notas" className="inline-flex min-h-10 items-center gap-1.5 rounded-full pr-3 text-sm font-medium text-muted hover:text-fg print:hidden">
      <ArrowLeft className="size-4" /> Notas
    </Link>
  );
}

/** Comparativo entre semestres: só médias calculadas a partir das notas registradas. */
export function ComparisonView() {
  const semesters = useApp((s) => s.semesters);
  const disciplines = useApp((s) => s.disciplines);
  const assessments = useApp((s) => s.assessments);
  const rows = useMemo(() => orderedSemesters(semesters).map((s) => semesterSummary(s, disciplines, assessments)), [semesters, disciplines, assessments]);
  const withData = rows.filter((r) => r.average !== null);

  return (
    <div className="space-y-5">
      <Back />
      <PageHeader title="Comparativo entre semestres" subtitle="Média das disciplinas em cada semestre, a partir das notas registradas" />
      {withData.length === 0 ? (
        <EmptyState icon={<Printer className="size-6" />} title="Ainda não há notas registradas" text="O comparativo aparece quando houver notas lançadas em pelo menos um semestre." />
      ) : (
        <>
          <Card>
            <h2 className="mb-4 font-semibold">Média do semestre</h2>
            <BarList
              label="Média de cada semestre"
              data={rows.map((r) => ({
                key: r.semester.id,
                label: r.semester.name,
                value: r.average,
                detail: r.average === null ? "sem notas" : `${r.allFinal ? "médias finais" : "inclui médias parciais"} · ${r.disciplines.length} disciplinas`,
              }))}
            />
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <caption className="mb-2 text-left font-semibold">Tabela</caption>
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Semestre</th>
                  <th className="py-2 pr-3 text-right font-medium">Média</th>
                  <th className="py-2 pr-3 font-medium">Tipo</th>
                  <th className="py-2 pr-3 text-right font-medium">Disciplinas</th>
                  <th className="py-2 pr-3 text-right font-medium">Aprovadas</th>
                  <th className="py-2 text-right font-medium">Avaliações lançadas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r, i) => {
                  const prev = rows.slice(0, i).reverse().find((x) => x.average !== null);
                  const diff = r.average !== null && prev?.average != null ? Math.round((r.average - prev.average) * 100) / 100 : null;
                  return (
                    <tr key={r.semester.id}>
                      <td className="py-2 pr-3 font-medium">{r.semester.name}</td>
                      <td className="py-2 pr-3 text-right font-semibold tabular-nums">
                        {fmt(r.average)}
                        {diff !== null && <span className="ml-1.5 text-xs font-normal text-muted">({diff > 0 ? "+" : ""}{fmt(diff)})</span>}
                      </td>
                      <td className="py-2 pr-3 text-muted">{r.average === null ? "—" : r.allFinal ? "final" : "parcial"}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{r.disciplines.length}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{r.approved}</td>
                      <td className="py-2 text-right tabular-nums">{r.graded}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">Entre parênteses: diferença em relação ao semestre anterior com notas. Média do semestre = média simples das médias das disciplinas com nota.</p>
          </Card>
        </>
      )}
    </div>
  );
}

/** Relatório do semestre: notas, médias, resultados, melhores avaliações e comparativo — só dados registrados. */
export function ReportView({ semesterId }: { semesterId: string }) {
  const now = useNow();
  const semesters = useApp((s) => s.semesters);
  const disciplines = useApp((s) => s.disciplines);
  const assessments = useApp((s) => s.assessments);
  const semester = semesters.find((s) => s.id === semesterId);
  if (!now) return null;
  if (!semester) {
    return (
      <div className="space-y-4">
        <Back />
        <EmptyState icon={<Printer className="size-6" />} title="Semestre não encontrado" />
      </div>
    );
  }
  const summary = semesterSummary(semester, disciplines, assessments);
  const best = bestAssessments(semester, disciplines, assessments, 5);
  const ordered = orderedSemesters(semesters);
  const previous = ordered.slice(0, ordered.findIndex((s) => s.id === semester.id)).map((s) => semesterSummary(s, disciplines, assessments)).filter((r) => r.average !== null);

  return (
    <article className="space-y-6 print:space-y-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Back />
        <SecondaryButton onClick={() => window.print()}>
          <Printer className="size-4" /> Imprimir ou salvar PDF
        </SecondaryButton>
      </div>

      <header>
        <p className="text-sm text-muted">StudyMed · relatório de desempenho</p>
        <h1 className="font-display text-3xl font-medium tracking-tight">Semestre {semester.name}</h1>
        <p className="mt-1 text-sm text-muted">
          Gerado em {formatLongDate(now.today)}. Contém somente notas e regras registradas no StudyMed.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:grid-cols-4">
        {[
          ["Média do semestre", summary.average === null ? "—" : `${fmt(summary.average)}${summary.allFinal ? "" : " (parcial)"}`],
          ["Disciplinas", String(summary.disciplines.length)],
          ["Aprovadas", String(summary.approved)],
          ["Avaliações lançadas", `${summary.graded} de ${summary.graded + summary.pending}`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface p-3 print:break-inside-avoid">
            <p className="text-xs text-muted">{k}</p>
            <p className="text-xl font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Resultados por disciplina</h2>
        {summary.disciplines.length === 0 && <p className="text-sm text-muted">Nenhuma disciplina cadastrada neste semestre.</p>}
        {summary.disciplines.map(({ discipline: d, result: r }) => {
          const comps = toComponents(assessments.filter((a) => a.disciplineId === d.id));
          return (
            <div key={d.id} className="rounded-2xl border border-line bg-surface p-4 print:break-inside-avoid">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{d.name}</h3>
                <span className="flex items-center gap-2 text-sm">
                  {r.finalAverage !== null ? "Média final" : "Média parcial"} <strong className="tabular-nums">{fmt(r.finalAverage ?? r.partialAverage)}</strong>
                  <StatusChip status={r.status} />
                </span>
              </div>
              <div>
                <table className="w-full text-[0.8rem] sm:text-sm">
                  <thead className="text-left text-xs text-muted">
                    <tr>
                      <th className="py-1 pr-3 font-medium">Avaliação</th>
                      <th className="py-1 pr-2 text-right font-medium">Valor</th>
                      <th className="py-1 pr-2 text-right font-medium">Nota</th>
                      <th className="py-1 text-right font-medium">Pontos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {comps.map((c) => (
                      <tr key={c.id}>
                        <td className="py-1 pr-3">
                          {c.name}
                          {c.isRecovery && <span className="text-muted"> (recuperação)</span>}
                        </td>
                        <td className="py-1 pr-2 text-right tabular-nums">{c.isRecovery ? "—" : fmt(c.weight)}</td>
                        <td className="py-1 pr-2 text-right tabular-nums">
                          {c.grade === null ? "pendente" : `${fmt(c.grade)}${c.maxGrade !== 10 ? ` / ${fmt(c.maxGrade)}` : ""}`}
                        </td>
                        <td className="py-1 text-right tabular-nums">{c.grade === null || c.isRecovery || c.weight === null ? "—" : fmt((c.grade / c.maxGrade) * c.weight)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-muted">
                {fmt(r.earned)} de {fmt(r.totalWeight)} pontos · aprovação com {fmt(d.passingGrade)} · situação: {STATUS_LABEL[r.status].toLowerCase()}
                {r.issues.length > 0 && ` · pendências: ${r.issues.join("; ")}`}
              </p>
            </div>
          );
        })}
      </section>

      <section className="print:break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Avaliações com maior nota</h2>
        {best.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma nota lançada.</p>
        ) : (
          <ol className="space-y-1 text-sm">
            {best.map((b, i) => (
              <li key={`${b.discipline}-${b.assessment}`} className="flex justify-between gap-3 border-b border-line py-1">
                <span>
                  {i + 1}. {b.discipline} — {b.assessment}
                </span>
                <span className="font-semibold tabular-nums">
                  {fmt(b.grade)}
                  {b.maxGrade !== 10 && ` / ${fmt(b.maxGrade)} (${fmt(b.normalized)} em 10)`}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="print:break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Comparativo com semestres anteriores</h2>
        {previous.length === 0 ? (
          <p className="text-sm text-muted">Não há semestres anteriores com notas registradas.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-1 pr-3 font-medium">Semestre</th>
                <th className="py-1 pr-3 text-right font-medium">Média</th>
                <th className="py-1 text-right font-medium">Aprovadas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...previous, summary].map((r) => (
                <tr key={r.semester.id} className={r.semester.id === semester.id ? "font-semibold" : ""}>
                  <td className="py-1 pr-3">{r.semester.name}</td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    {fmt(r.average)}
                    {r.average !== null && !r.allFinal && " (parcial)"}
                  </td>
                  <td className="py-1 text-right tabular-nums">
                    {r.approved} de {r.disciplines.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </article>
  );
}
