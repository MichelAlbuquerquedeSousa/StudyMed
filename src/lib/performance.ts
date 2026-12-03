/** Ligação entre o Desempenho Acadêmico e o calendário (funções puras; testes em tests/performance.test.ts). */
import { evaluate, type Component, type Result, type Rules } from "./grades";
import type { ISODate } from "./time";
import type { Assessment, Discipline, Exam, Semester } from "./types";

export const norm = (s: string) =>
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

// ---------------- Painel, comparativo e relatório (somente dados registrados) ----------------

export interface EvolutionPoint {
  date: ISODate;
  assessment: string;
  grade: number;
  maxGrade: number;
  /** Média parcial (0–10) depois desta nota. */
  partialAverage: number;
}

/** Média parcial após cada nota lançada (em ordem de data de lançamento). Ignora recuperação e notas sem data. */
export function evolution(d: Discipline, assessments: Assessment[]): EvolutionPoint[] {
  const mine = assessments.filter((a) => a.disciplineId === d.id && !a.isRecovery && a.grade !== undefined && a.gradedOn && a.weight !== undefined);
  const ordered = [...mine].sort((a, b) => a.gradedOn!.localeCompare(b.gradedOn!) || a.position - b.position);
  const out: EvolutionPoint[] = [];
  let earned = 0;
  let weight = 0;
  for (const a of ordered) {
    earned += (a.grade! / a.maxGrade) * a.weight!;
    weight += a.weight!;
    out.push({ date: a.gradedOn!, assessment: a.name, grade: a.grade!, maxGrade: a.maxGrade, partialAverage: Math.round(((earned * 10) / weight) * 100) / 100 });
  }
  return out;
}

export interface DisciplineSummary {
  discipline: Discipline;
  result: Result;
  /** Média que representa a disciplina agora: final se completa; senão parcial; null se nada lançado. */
  average: number | null;
  isFinal: boolean;
}

export interface SemesterSummary {
  semester: Semester;
  disciplines: DisciplineSummary[];
  /** Média simples das médias das disciplinas com nota (null se nenhuma). */
  average: number | null;
  /** true quando todas as disciplinas consideradas têm média final. */
  allFinal: boolean;
  approved: number;
  graded: number;
  pending: number;
}

export function semesterSummary(s: Semester, disciplines: Discipline[], assessments: Assessment[]): SemesterSummary {
  const mine = disciplines.filter((d) => d.semesterId === s.id).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const list: DisciplineSummary[] = mine.map((d) => {
    const result = disciplineResult(d, assessments);
    return { discipline: d, result, average: result.finalAverage ?? result.partialAverage, isFinal: result.finalAverage !== null };
  });
  const withAvg = list.filter((x) => x.average !== null);
  // Média do semestre a partir dos valores sem arredondamento (evita arredondar duas vezes).
  const exact = (x: DisciplineSummary) => (x.isFinal ? (x.result.earned * 10) / x.result.totalWeight : (x.result.earned * 10) / x.result.gradedWeight);
  const ids = new Set(mine.map((d) => d.id));
  const own = assessments.filter((a) => ids.has(a.disciplineId));
  return {
    semester: s,
    disciplines: list,
    average: withAvg.length ? Math.round((withAvg.reduce((sum, x) => sum + exact(x), 0) / withAvg.length) * 100) / 100 : null,
    allFinal: withAvg.length > 0 && withAvg.length === list.length && withAvg.every((x) => x.isFinal),
    approved: list.filter((x) => x.result.status === "aprovada").length,
    graded: own.filter((a) => a.grade !== undefined).length,
    pending: own.filter((a) => a.grade === undefined && !a.isRecovery).length,
  };
}

export interface BestAssessment {
  discipline: string;
  assessment: string;
  grade: number;
  maxGrade: number;
  /** Nota na escala 0–10, para comparar avaliações de escalas diferentes. */
  normalized: number;
}

/** Avaliações com maior nota proporcional (empates: ordem alfabética). */
export function bestAssessments(s: Semester, disciplines: Discipline[], assessments: Assessment[], limit = 5): BestAssessment[] {
  const byId = new Map(disciplines.filter((d) => d.semesterId === s.id).map((d) => [d.id, d]));
  return assessments
    .filter((a) => byId.has(a.disciplineId) && a.grade !== undefined)
    .map((a) => ({ discipline: byId.get(a.disciplineId)!.name, assessment: a.name, grade: a.grade!, maxGrade: a.maxGrade, normalized: Math.round((a.grade! / a.maxGrade) * 1000) / 100 }))
    .sort((a, b) => b.normalized - a.normalized || a.discipline.localeCompare(b.discipline, "pt-BR") || a.assessment.localeCompare(b.assessment, "pt-BR"))
    .slice(0, limit);
}

/** Semestres em ordem cronológica (pelo início; sem data, pelo nome). */
export function orderedSemesters(semesters: Semester[]): Semester[] {
  return [...semesters].sort((a, b) => (a.startsOn ?? a.name).localeCompare(b.startsOn ?? b.name) || a.name.localeCompare(b.name));
}
