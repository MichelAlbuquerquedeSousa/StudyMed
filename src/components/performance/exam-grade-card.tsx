"use client";

import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { assessmentNameFromExam, currentSemester, disciplineResult, isRecoveryExam, matchesDiscipline } from "@/lib/performance";
import type { Exam } from "@/lib/types";
import { newId, useApp } from "@/store/app-store";
import { Card } from "../ui/card";
import { SecondaryButton } from "../ui/form";
import { fmt, GradeInput, StatusChip } from "./shared";

/** Cartão "Nota" na tela da prova: lança a nota direto na avaliação vinculada (sem cadastro duplicado). */
export function ExamGradeCard({ exam, today }: { exam: Exam; today: string }) {
  const ready = useApp((s) => s.performanceReady);
  const assessments = useApp((s) => s.assessments);
  const disciplines = useApp((s) => s.disciplines);
  const semesters = useApp((s) => s.semesters);
  const setGrade = useApp((s) => s.setGrade);
  const save = useApp((s) => s.saveAssessments);
  if (!ready) return null;

  const linked = assessments.find((a) => a.examId === exam.id);
  const semester = semesters.find((s) => s.startsOn && exam.date >= s.startsOn && (!s.endsOn || exam.date <= s.endsOn)) ?? currentSemester(semesters, today);
  const discipline = linked ? disciplines.find((d) => d.id === linked.disciplineId) : disciplines.find((d) => d.semesterId === semester?.id && matchesDiscipline(exam.subject, d));

  return (
    <Card>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <ClipboardCheck className="size-4 text-muted" /> Nota
      </h2>
      {linked && discipline ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <GradeInput value={linked.grade} max={linked.maxGrade} onSave={(v) => setGrade(linked.id, v)} label={`Nota de ${linked.name}`} />
            <div className="min-w-0 text-sm">
              <p className="font-medium">{linked.grade !== undefined ? "Realizada" : "Pendente"}</p>
              <p className="text-muted">
                {linked.name}
                {linked.weight !== undefined ? ` · vale ${fmt(linked.weight)}` : " · valor não informado"}
              </p>
            </div>
          </div>
          <ResultLine disciplineId={discipline.id} />
        </div>
      ) : discipline ? (
        <div className="space-y-2 text-sm">
          <p className="text-muted">Esta prova ainda não está nas notas de {discipline.name}.</p>
          <SecondaryButton
            onClick={() => {
              const name = assessmentNameFromExam(exam);
              const same = assessments.find((a) => a.disciplineId === discipline.id && !a.examId && a.name.toLowerCase() === name.toLowerCase());
              const position = assessments.filter((a) => a.disciplineId === discipline.id).length;
              save([same ? { ...same, examId: exam.id } : { id: newId(), disciplineId: discipline.id, name, maxGrade: 10, isRecovery: isRecoveryExam(exam), examId: exam.id, position }]);
            }}
          >
            Adicionar às notas de {discipline.name}
          </SecondaryButton>
        </div>
      ) : (
        <p className="text-sm text-muted">
          Nenhuma disciplina do semestre corresponde a “{exam.subject}”.{" "}
          <Link href="/provas/notas" className="font-medium text-accent">
            Abrir Notas
          </Link>{" "}
          para cadastrar ou adicionar “{exam.subject}” como outro nome da disciplina.
        </p>
      )}
    </Card>
  );
}

function ResultLine({ disciplineId }: { disciplineId: string }) {
  const d = useApp((s) => s.disciplines.find((x) => x.id === disciplineId))!;
  const assessments = useApp((s) => s.assessments);
  const r = disciplineResult(d, assessments);
  return (
    <Link href={`/provas/notas/${d.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
      <span>
        {d.name}: média {r.finalAverage !== null ? "final" : "parcial"} <strong className="tabular-nums">{fmt(r.finalAverage ?? r.partialAverage)}</strong>
      </span>
      <StatusChip status={r.status} />
    </Link>
  );
}
