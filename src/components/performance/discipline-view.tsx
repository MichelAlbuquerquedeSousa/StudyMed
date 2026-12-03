"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, ArrowLeft, CalendarCheck2, CalendarPlus, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { evaluate, parseGrade, splitWeight } from "@/lib/grades";
import { disciplineResult, evolution, suggestFromExams, toComponents, toRules } from "@/lib/performance";
import { formatShortDate, formatWeekdayShort } from "@/lib/time";
import type { Assessment, Discipline } from "@/lib/types";
import { newId, useApp } from "@/store/app-store";
import { Card, EmptyState } from "../ui/card";
import { Field, fieldBase, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../ui/form";
import { catVar } from "../ui/icons";
import { ProgressRing } from "../ui/progress";
import { Sheet } from "../ui/sheet";
import { DisciplineSheet } from "./forms";
import { Simulator } from "./simulator";
import { LineChart, shortDate } from "./charts";
import { fmt, GradeInput, StatusChip } from "./shared";

export function DisciplineView({ id }: { id: string }) {
  const discipline = useApp((s) => s.disciplines.find((d) => d.id === id));
  const semester = useApp((s) => s.semesters.find((x) => x.id === discipline?.semesterId));
  const allAssessments = useApp((s) => s.assessments);
  const exams = useApp((s) => s.exams);
  const deleteDiscipline = useApp((s) => s.deleteDiscipline);
  const router = useRouter();
  const [sheet, setSheet] = useState<null | "editar" | "grupo" | "calendario">(null);

  // Recuperação sempre por último; demais pela posição e, em empate, pelo nome (AIM 1, AIM 2…).
  const list = useMemo(
    () =>
      allAssessments
        .filter((a) => a.disciplineId === id)
        .sort((a, b) => Number(a.isRecovery) - Number(b.isRecovery) || a.position - b.position || a.name.localeCompare(b.name, "pt-BR", { numeric: true })),
    [allAssessments, id],
  );
  if (!discipline || !semester) {
    return (
      <div className="space-y-4">
        <BackLink />
        <EmptyState icon={<Target className="size-6" />} title="Disciplina não encontrada" />
      </div>
    );
  }
  const r = disciplineResult(discipline, allAssessments);
  const suggestions = suggestFromExams(discipline, semester, exams, allAssessments);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <BackLink />
        <div className="flex gap-1">
          <button type="button" onClick={() => setSheet("editar")} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg">
            <Pencil className="size-4" /> Editar
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirm(`Excluir “${discipline.name}” e todas as notas lançadas nela?`)) return;
              deleteDiscipline(discipline.id);
              router.push("/provas/notas");
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg"
          >
            <Trash2 className="size-4" /> Excluir
          </button>
        </div>
      </div>

      <header className="tint relative overflow-hidden rounded-[1.75rem] p-6 shadow-soft md:p-8" style={catVar("estudo")}>
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-wide uppercase opacity-75">Semestre {semester.name}</p>
            <h1 className="font-display mt-1 text-3xl leading-tight font-medium tracking-tight md:text-4xl">{discipline.name}</h1>
            <p className="mt-2 text-sm opacity-85">
              Aprovação com média {fmt(discipline.passingGrade)}
              {discipline.recoveryPassing !== undefined && ` · recuperação: (média + nota) ÷ 2 ≥ ${fmt(discipline.recoveryPassing)}`}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <ProgressRing percent={r.totalWeight ? Math.round((r.gradedWeight / r.totalWeight) * 100) : 0} size={92} stroke={8} category="estudo">
              <span className="text-xl font-semibold tabular-nums">{fmt(r.finalAverage ?? r.partialAverage)}</span>
            </ProgressRing>
            <div className="space-y-1.5">
              <StatusChip status={r.status} className="bg-white/60 dark:bg-white/10" />
              <p className="text-sm opacity-85">{r.finalAverage !== null ? "Média final" : "Média parcial"}</p>
              <p className="text-sm opacity-85 tabular-nums">
                {fmt(r.earned)} de {fmt(r.totalWeight)} pontos
              </p>
            </div>
          </div>
        </div>
      </header>

      <Summary discipline={discipline} list={list} />
      <Simulator discipline={discipline} list={list} />
      <Evolution discipline={discipline} />

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Avaliações</h2>
          <span className={clsx("text-sm tabular-nums", Math.abs(r.totalWeight - 10) > 1e-6 && list.length ? "font-medium text-accent" : "text-muted")}>Valores somam {fmt(r.totalWeight)} de 10</span>
        </div>
        {list.length === 0 ? (
          <p className="mb-3 text-sm text-muted">Adicione as avaliações com o valor de cada uma, ou traga as provas do calendário.</p>
        ) : (
          <ul className="space-y-2">
            {list.map((a) => (
              <AssessmentRow key={a.id} a={a} examLabel={examLabel(exams.find((e) => e.id === a.examId))} />
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <SecondaryButton onClick={() => addOne(discipline.id, list.length)}>
            <Plus className="size-4" /> Avaliação
          </SecondaryButton>
          <SecondaryButton onClick={() => setSheet("grupo")}>
            <Plus className="size-4" /> Grupo (ex.: 3 AIMs valendo 6)
          </SecondaryButton>
          <SecondaryButton onClick={() => setSheet("calendario")} disabled={suggestions.length === 0}>
            <CalendarPlus className="size-4" /> Provas do calendário ({suggestions.length})
          </SecondaryButton>
        </div>
      </Card>

      {sheet === "editar" && <DisciplineSheet discipline={discipline} semesterId={semester.id} onClose={() => setSheet(null)} />}
      {sheet === "grupo" && <GroupSheet discipline={discipline} position={list.length} onClose={() => setSheet(null)} />}
      {sheet === "calendario" && <CalendarSheet discipline={discipline} list={list} suggestions={suggestions} onClose={() => setSheet(null)} />}
    </div>
  );

  function addOne(disciplineId: string, position: number) {
    useApp.getState().saveAssessments([{ id: newId(), disciplineId, name: `Avaliação ${position + 1}`, maxGrade: 10, isRecovery: false, position }]);
  }
}

const examLabel = (e?: { date: string; startTime?: string }) => (e ? `${formatWeekdayShort(e.date)} ${formatShortDate(e.date)}${e.startTime ? ` · ${e.startTime}` : ""}` : undefined);

/** "Quanto preciso": resultado com a média de aprovação e com uma meta escolhida. */
function Summary({ discipline, list }: { discipline: Discipline; list: Assessment[] }) {
  const [target, setTarget] = useState(discipline.passingGrade !== undefined ? String(discipline.passingGrade).replace(".", ",") : "7");
  const components = toComponents(list);
  const rules = toRules(discipline);
  const base = evaluate(components, rules);
  const t = parseGrade(target);
  const goal = t !== null && t >= 0 && t <= 10 ? evaluate(components, { passingGrade: t, recovery: null }) : null;
  const remaining = list.filter((a) => !a.isRecovery && a.grade === undefined);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Target className="size-5 text-muted" />
        <label className="flex items-center gap-2 font-semibold">
          Quero fechar com
          <input value={target} onChange={(e) => setTarget(e.target.value)} inputMode="decimal" aria-label="Média desejada" className={`${fieldBase} w-20 text-center font-semibold`} />
        </label>
      </div>
      {goal && goal.issues.filter((i) => !/Média de aprovação/.test(i)).length === 0 && list.length > 0 ? (
        <p className="text-[0.95rem]">
          {goal.guaranteedAverage >= t! - 1e-9 ? (
            <>
              <strong>Já garantido.</strong> Mesmo com zero no que falta, sua média é {fmt(goal.guaranteedAverage)}.
            </>
          ) : goal.neededOnRemaining === null ? (
            <>Todas as avaliações foram lançadas: média final {fmt(goal.finalAverage)}.</>
          ) : goal.neededOnRemaining > 10 ? (
            <>
              <strong>Não é alcançável</strong> só com as avaliações restantes: o máximo possível é {fmt(goal.maxPossibleAverage)}.
            </>
          ) : (
            <>
              Você precisa de <strong className="text-lg tabular-nums">média {fmt(goal.neededOnRemaining)}</strong> em {remaining.map((a) => a.name).join(", ")} ({fmt(goal.remainingWeight)} pontos restantes).
            </>
          )}
        </p>
      ) : (
        <p className="text-sm text-muted">Informe o valor de todas as avaliações para calcular.</p>
      )}
      {base.neededOnRecovery !== null && (
        <p className="tint-soft rounded-xl px-3 py-2 text-sm" style={catVar("pratica")}>
          Média final {fmt(base.finalAverage)}: para ser aprovada na recuperação, precisa de <strong>{fmt(base.neededOnRecovery)}</strong> nela.
        </p>
      )}
      {base.issues.length > 0 && (
        <ul className="space-y-1.5">
          {base.issues.map((i) => (
            <li key={i} className="flex items-start gap-2 rounded-xl bg-[color-mix(in_oklab,var(--cat-pessoal)_35%,var(--surface))] px-3 py-1.5 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {i}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">Cálculo: cada nota é convertida para o valor da avaliação (ex.: 8 numa avaliação que vale 2 ⇒ 1,6 ponto). Notas oficiais não são alteradas aqui.</p>
    </Card>
  );
}

function AssessmentRow({ a, examLabel }: { a: Assessment; examLabel?: string }) {
  const save = useApp((s) => s.saveAssessments);
  const remove = useApp((s) => s.deleteAssessment);
  const setGrade = useApp((s) => s.setGrade);
  const [name, setName] = useState(a.name);
  const [weight, setWeight] = useState(a.weight !== undefined ? String(a.weight).replace(".", ",") : "");
  const [max, setMax] = useState(String(a.maxGrade).replace(".", ","));
  const [unit, setUnit] = useState(a.unit ?? "");
  const [open, setOpen] = useState(false);

  const commit = () => {
    const w = parseGrade(weight);
    const m = parseGrade(max);
    const next: Assessment = {
      ...a,
      name: name.trim() || a.name,
      unit: unit.trim() || undefined,
      weight: w !== null && w > 0 ? w : undefined,
      maxGrade: m !== null && m > 0 ? m : a.maxGrade,
    };
    if (JSON.stringify(next) !== JSON.stringify(a)) save([next]);
  };

  return (
    <li className={clsx("rounded-2xl border border-line p-3", a.isRecovery && "bg-surface-2/60")}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={commit} aria-label="Nome da avaliação" className="w-full min-w-0 rounded-lg bg-transparent px-1 py-1 font-semibold outline-none focus:bg-surface-2" />
          <p className="flex flex-wrap gap-x-2 px-1 text-xs text-muted">
            <span>{a.isRecovery ? "Recuperação" : a.weight !== undefined ? `vale ${fmt(a.weight)} ${a.weight === 1 ? "ponto" : "pontos"}` : "valor não informado"}</span>
            {a.unit && <span>· {a.unit}</span>}
            {examLabel && (
              <span className="inline-flex items-center gap-1">
                · <CalendarCheck2 className="size-3" /> {examLabel}
              </span>
            )}
          </p>
        </div>
        <GradeInput value={a.grade} max={a.maxGrade} onSave={(v) => setGrade(a.id, v)} label={`Nota de ${a.name}`} />
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Configurar ${a.name}`} className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2">
          <Pencil className="size-4" />
        </button>
      </div>
      {open && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Field label="Valor (pontos)">
            <input value={weight} onChange={(e) => setWeight(e.target.value)} onBlur={commit} inputMode="decimal" disabled={a.isRecovery} className={`${fieldClass} disabled:opacity-50`} />
          </Field>
          <Field label="Nota máxima">
            <input value={max} onChange={(e) => setMax(e.target.value)} onBlur={commit} inputMode="decimal" className={fieldClass} />
          </Field>
          <Field label="Unidade/etapa" className="col-span-2 sm:col-span-1">
            <input value={unit} onChange={(e) => setUnit(e.target.value)} onBlur={commit} placeholder="opcional" className={fieldClass} />
          </Field>
          <div className="col-span-2 flex items-end justify-between gap-2 sm:col-span-1">
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={a.isRecovery} onChange={(e) => save([{ ...a, isRecovery: e.target.checked, weight: e.target.checked ? undefined : a.weight }])} className="size-5 accent-[var(--accent)]" />
              Recuperação
            </label>
            <button type="button" onClick={() => confirm(`Excluir “${a.name}”?`) && remove(a.id)} aria-label={`Excluir ${a.name}`} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2">
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** "As AIMs valem 6, são 3" ⇒ AIM 1, AIM 2, AIM 3 valendo 2 cada. Reaproveita avaliações que já tenham esses nomes. */
function GroupSheet({ discipline, position, onClose }: { discipline: Discipline; position: number; onClose: () => void }) {
  // Seleciona a lista inteira (referência estável) e filtra fora do seletor.
  const allAssessments = useApp((s) => s.assessments);
  const existing = allAssessments.filter((a) => a.disciplineId === discipline.id);
  const save = useApp((s) => s.saveAssessments);
  const [base, setBase] = useState("AIM");
  const [total, setTotal] = useState("6");
  const [count, setCount] = useState("3");
  const [error, setError] = useState<string | null>(null);
  const t = parseGrade(total);
  const n = Number(count);
  const parts = t !== null && t > 0 && Number.isInteger(n) && n > 0 && n <= 20 ? splitWeight(t, n) : [];

  return (
    <Sheet open onClose={onClose} title="Grupo de avaliações">
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!base.trim()) return setError("Informe o nome (ex.: AIM).");
          if (!parts.length) return setError("Informe o valor total e a quantidade.");
          const names = parts.map((_, i) => `${base.trim()} ${i + 1}`);
          const reused = names.map((name) => existing.find((a) => a.name.toLowerCase() === name.toLowerCase()));
          // O grupo fica junto, em sequência, a partir da primeira posição já ocupada por ele.
          const start = Math.min(position, ...reused.filter(Boolean).map((a) => a!.position));
          const list: Assessment[] = parts.map((w, i) => {
            const same = reused[i];
            return same
              ? { ...same, weight: w, position: start + i }
              : { id: newId(), disciplineId: discipline.id, name: names[i], weight: w, maxGrade: 10, isRecovery: false, position: start + i };
          });
          save(list);
          onClose();
        }}
      >
        <Field label="Nome">
          <input value={base} onChange={(e) => setBase(e.target.value)} className={fieldClass} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Valor total do grupo">
            <input value={total} onChange={(e) => setTotal(e.target.value)} inputMode="decimal" className={fieldClass} />
          </Field>
          <Field label="Quantidade">
            <input value={count} onChange={(e) => setCount(e.target.value)} inputMode="numeric" className={fieldClass} />
          </Field>
        </div>
        {parts.length > 0 && (
          <p className="tint-soft rounded-xl px-3 py-2 text-sm" style={catVar("estudo")}>
            {parts.map((w, i) => `${base.trim() || "Avaliação"} ${i + 1}: ${fmt(w)}`).join(" · ")}
          </p>
        )}
        <p className="text-xs text-muted">Se já existir uma avaliação com o mesmo nome (ex.: “AIM 2” trazida do calendário), ela recebe o valor em vez de ser duplicada.</p>
        <FormError message={error} />
        <PrimaryButton type="submit" className="w-full">
          Aplicar
        </PrimaryButton>
      </form>
    </Sheet>
  );
}

function CalendarSheet({
  discipline,
  list,
  suggestions,
  onClose,
}: {
  discipline: Discipline;
  list: Assessment[];
  suggestions: ReturnType<typeof suggestFromExams>;
  onClose: () => void;
}) {
  const save = useApp((s) => s.saveAssessments);
  const [checked, setChecked] = useState<Set<string>>(() => new Set(suggestions.filter((s) => !s.isMakeup).map((s) => s.exam.id)));
  return (
    <Sheet open onClose={onClose} title="Provas do calendário">
      <p className="mb-3 text-sm text-muted">
        Provas de {discipline.name} no semestre. Segundas chamadas vêm desmarcadas. Avaliações com o mesmo nome são vinculadas, sem duplicar.
      </p>
      <ul className="mb-4 space-y-1.5">
        {suggestions.map((s) => (
          <li key={s.exam.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-surface-2">
              <input
                type="checkbox"
                checked={checked.has(s.exam.id)}
                onChange={(e) => setChecked((c) => {
                  const n = new Set(c);
                  if (e.target.checked) n.add(s.exam.id);
                  else n.delete(s.exam.id);
                  return n;
                })}
                className="size-5 accent-[var(--accent)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{s.name}</span>
                <span className="text-xs text-muted">
                  {examLabel(s.exam)}
                  {s.isRecovery && " · recuperação"}
                  {s.isMakeup && " · segunda chamada"}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <PrimaryButton
        type="button"
        className="w-full"
        disabled={checked.size === 0}
        onClick={() => {
          let pos = list.length;
          const out: Assessment[] = [];
          for (const s of suggestions.filter((x) => checked.has(x.exam.id))) {
            const same = list.find((a) => !a.examId && a.name.toLowerCase() === s.name.toLowerCase()) ?? out.find((a) => !a.examId && a.name.toLowerCase() === s.name.toLowerCase());
            if (same) out.push({ ...same, examId: s.exam.id });
            else out.push({ id: newId(), disciplineId: discipline.id, name: s.name, maxGrade: 10, isRecovery: s.isRecovery, examId: s.exam.id, position: pos++ });
          }
          save(out);
          onClose();
        }}
      >
        Adicionar {checked.size} {checked.size === 1 ? "prova" : "provas"}
      </PrimaryButton>
    </Sheet>
  );
}

function BackLink() {
  return (
    <Link href="/provas/notas" className="inline-flex min-h-10 items-center gap-1.5 rounded-full pr-3 text-sm font-medium text-muted hover:text-fg">
      <ArrowLeft className="size-4" /> Notas
    </Link>
  );
}

/** Evolução da média parcial a cada nota lançada (só aparece com pelo menos duas notas datadas). */
function Evolution({ discipline }: { discipline: Discipline }) {
  const assessments = useApp((s) => s.assessments);
  const points = evolution(discipline, assessments);
  if (points.length < 2) return null;
  return (
    <Card>
      <h2 className="mb-1 font-semibold">Evolução da média parcial</h2>
      <p className="mb-3 text-xs text-muted">Média depois de cada nota lançada{discipline.passingGrade !== undefined ? ` · tracejado: média para aprovação (${fmt(discipline.passingGrade)})` : ""}.</p>
      <LineChart
        label={`Evolução da média de ${discipline.name}`}
        reference={discipline.passingGrade}
        points={points.map((p) => ({ x: shortDate(p.date), y: p.partialAverage, detail: `após ${p.assessment} (nota ${fmt(p.grade)})` }))}
      />
    </Card>
  );
}
