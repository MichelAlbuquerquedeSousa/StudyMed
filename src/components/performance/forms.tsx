"use client";

import { useState } from "react";
import { parseGrade } from "@/lib/grades";
import { suggestSemesterName } from "@/lib/performance";
import type { Discipline, Semester } from "@/lib/types";
import { useApp } from "@/store/app-store";
import { Field, fieldBase, fieldClass, FormError, PrimaryButton } from "../ui/form";
import { Sheet } from "../ui/sheet";

export function SemesterSheet({ semester, today, onClose, onSaved }: { semester?: Semester; today: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const save = useApp((s) => s.saveSemester);
  const all = useApp((s) => s.semesters);
  const [name, setName] = useState(semester?.name ?? suggestSemesterName(today));
  const [startsOn, setStartsOn] = useState(semester?.startsOn ?? "");
  const [endsOn, setEndsOn] = useState(semester?.endsOn ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <Sheet open onClose={onClose} title={semester ? "Editar semestre" : "Novo semestre"}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError("Dê um nome ao semestre (ex.: 2026.2).");
          if (all.some((s) => s.name === name.trim() && s.id !== semester?.id)) return setError("Já existe um semestre com esse nome.");
          if (startsOn && endsOn && endsOn < startsOn) return setError("O fim deve ser depois do início.");
          const id = save({ id: semester?.id, name: name.trim(), startsOn: startsOn || undefined, endsOn: endsOn || undefined });
          onSaved?.(id);
          onClose();
        }}
      >
        <Field label="Nome">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={fieldClass} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Início das aulas">
            <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={fieldClass} />
          </Field>
          <Field label="Fim do semestre">
            <input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={fieldClass} />
          </Field>
        </div>
        <p className="text-xs text-muted">As datas servem para trazer as provas do calendário deste período.</p>
        <FormError message={error} />
        <PrimaryButton type="submit" className="w-full">
          Salvar semestre
        </PrimaryButton>
      </form>
    </Sheet>
  );
}

export function DisciplineSheet({
  discipline,
  semesterId,
  onClose,
  onSaved,
}: {
  discipline?: Discipline;
  semesterId: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const save = useApp((s) => s.saveDiscipline);
  // Seleciona a lista inteira (referência estável) e filtra fora do seletor.
  const allDisciplines = useApp((s) => s.disciplines);
  const siblings = allDisciplines.filter((d) => d.semesterId === semesterId);
  const [name, setName] = useState(discipline?.name ?? "");
  const [aliases, setAliases] = useState((discipline?.aliases ?? []).join(", "));
  const [passing, setPassing] = useState(discipline?.passingGrade !== undefined ? String(discipline.passingGrade).replace(".", ",") : "7");
  const [hasRecovery, setHasRecovery] = useState(discipline?.recoveryPassing !== undefined);
  const [recovery, setRecovery] = useState(discipline?.recoveryPassing !== undefined ? String(discipline.recoveryPassing).replace(".", ",") : "5");
  const [error, setError] = useState<string | null>(null);

  return (
    <Sheet open onClose={onClose} title={discipline ? "Editar disciplina" : "Nova disciplina"}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError("Informe o nome da disciplina.");
          if (siblings.some((d) => d.name.toLowerCase() === name.trim().toLowerCase() && d.id !== discipline?.id)) return setError("Essa disciplina já existe neste semestre.");
          const p = parseGrade(passing);
          if (passing.trim() && (p === null || p < 0 || p > 10)) return setError("Média de aprovação deve estar entre 0 e 10.");
          const r = hasRecovery ? parseGrade(recovery) : null;
          if (hasRecovery && (r === null || r < 0 || r > 10)) return setError("Média após recuperação deve estar entre 0 e 10.");
          const id = save({
            id: discipline?.id,
            semesterId,
            name: name.trim(),
            aliases: aliases
              .split(",")
              .map((a) => a.trim())
              .filter(Boolean),
            passingGrade: p ?? undefined,
            recoveryPassing: r ?? undefined,
            notes: discipline?.notes,
          });
          onSaved?.(id);
          onClose();
        }}
      >
        <Field label="Disciplina">
          <input autoFocus={!discipline} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Pediatria" maxLength={120} className={fieldClass} />
        </Field>
        <Field label="Outros nomes no calendário (opcional)" hint="Separe por vírgula. Ex.: Pediatria / Neonatologia, Ped — usados para achar as provas desta disciplina.">
          <input value={aliases} onChange={(e) => setAliases(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Média para aprovação">
          <input value={passing} onChange={(e) => setPassing(e.target.value)} inputMode="decimal" className={`${fieldBase} w-28`} />
        </Field>
        <div className="rounded-xl border border-line p-3">
          <label className="flex min-h-8 cursor-pointer items-center justify-between gap-3">
            <span className="font-medium">Tem recuperação (ex.: NAF)</span>
            <input type="checkbox" checked={hasRecovery} onChange={(e) => setHasRecovery(e.target.checked)} className="size-5 accent-[var(--accent)]" />
          </label>
          {hasRecovery && (
            <div className="mt-3">
              <Field label="Média mínima depois da recuperação" hint="Regra: (média + nota da recuperação) ÷ 2 ≥ este valor.">
                <input value={recovery} onChange={(e) => setRecovery(e.target.value)} inputMode="decimal" className={`${fieldBase} w-28`} />
              </Field>
            </div>
          )}
        </div>
        <FormError message={error} />
        <PrimaryButton type="submit" className="w-full">
          {discipline ? "Salvar" : "Criar disciplina"}
        </PrimaryButton>
      </form>
    </Sheet>
  );
}
