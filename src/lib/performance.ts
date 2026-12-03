/** Ligação entre o Desempenho Acadêmico e o calendário (funções puras; testes em tests/performance.test.ts). */
import { evaluate, type Component, type Result, type Rules } from "./grades";
import type { ISODate } from "./time";
import type { Assessment, Discipline, Exam, Semester } from "./types";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Semestre que contém a data; senão, o mais recente que já começou; senão, o primeiro. */
export function currentSemester(semesters: Semester[], today: ISODate): Semester | undefined {
  const sorted = [...semesters].sort((a, b) => (b.startsOn ?? "").localeCompare(a.startsOn ?? "") || b.name.localeCompare(a.name));
  return (
    sorted.find((s) => s.startsOn && s.startsOn <= today && (!s.endsOn || s.endsOn >= today)) ??
    sorted.find((s) => s.startsOn && s.startsOn <= today) ??
    sorted[0]
  );
}

export function inSemester(date: ISODate, s: Semester): boolean {
  return (!s.startsOn || date >= s.startsOn) && (!s.endsOn || date <= s.endsOn);
}

/** A prova é desta disciplina? Compara o nome e os apelidos (sem acentos/maiúsculas). */
export function matchesDiscipline(subject: string, d: Discipline): boolean {
  const s = norm(subject);
  if (!s) return false;
  return [d.name, ...d.aliases].some((n) => {
    const a = norm(n);
    return a.length > 0 && (s === a || (a.length >= 3 && (s.startsWith(a + " ") || s.split(" ").includes(a))) || (s.length >= 3 && a.startsWith(s + " ")));
  });
}

/** "AIM 2 — Pediatria / Neonatologia" → "AIM 2"; "Prova — Fisiologia" → "Prova". */
export function assessmentNameFromExam(exam: Exam): string {
  const head = exam.title.split(/\s+[—–-]\s+/)[0].trim();
  return head || exam.title;
}

export const isRecoveryExam = (exam: Exam) => /\b(naf|recupera[cç][aã]o|exame final|prova final)\b/i.test(exam.title);
export const isMakeupExam = (exam: Exam) => /segunda chamada/i.test(exam.title);

export interface ExamSuggestion {
  exam: Exam;
  name: string;
  isRecovery: boolean;
  isMakeup: boolean;
}

/** Provas do calendário desta disciplina (no período do semestre) que ainda não viraram avaliação. */
export function suggestFromExams(d: Discipline, s: Semester, exams: Exam[], assessments: Assessment[]): ExamSuggestion[] {
  const linked = new Set(assessments.map((a) => a.examId).filter(Boolean));
  return exams
    .filter((e) => !linked.has(e.id) && inSemester(e.date, s) && matchesDiscipline(e.subject, d))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? ""))
    .map((exam) => ({ exam, name: assessmentNameFromExam(exam), isRecovery: isRecoveryExam(exam), isMakeup: isMakeupExam(exam) }));
}

/** Provas do calendário no semestre sem avaliação vinculada, com a disciplina provável (se houver). */
export function unlinkedExams(s: Semester, exams: Exam[], disciplines: Discipline[], assessments: Assessment[]) {
  const linked = new Set(assessments.map((a) => a.examId).filter(Boolean));
  const mine = disciplines.filter((d) => d.semesterId === s.id);
  return exams
    .filter((e) => !linked.has(e.id) && inSemester(e.date, s) && !isMakeupExam(e))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((exam) => ({ exam, discipline: mine.find((d) => matchesDiscipline(exam.subject, d)) }));
}

export function toComponents(assessments: Assessment[]): Component[] {
  return [...assessments]
    .sort((a, b) => a.position - b.position)
    .map((a) => ({ id: a.id, name: a.name, weight: a.weight ?? null, maxGrade: a.maxGrade, grade: a.grade ?? null, isRecovery: a.isRecovery, unit: a.unit ?? null }));
}

export function toRules(d: Discipline): Rules | null {
  if (d.passingGrade === undefined) return null;
  return { passingGrade: d.passingGrade, recovery: d.recoveryPassing !== undefined ? { passing: d.recoveryPassing } : null };
}

export function disciplineResult(d: Discipline, assessments: Assessment[]): Result {
  return evaluate(toComponents(assessments.filter((a) => a.disciplineId === d.id)), toRules(d));
}

/** Nome sugerido para um novo semestre: 2026.2 de julho a dezembro, 2027.1 de janeiro a junho. */
export function suggestSemesterName(today: ISODate): string {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  return `${y}.${m >= 7 ? 2 : 1}`;
}
