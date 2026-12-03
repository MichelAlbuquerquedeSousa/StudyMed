import { describe, expect, it } from "vitest";
import {
  assessmentNameFromExam,
  currentSemester,
  disciplineResult,
  matchesDiscipline,
  suggestFromExams,
  suggestSemesterName,
  unlinkedExams,
} from "@/lib/performance";
import { assessmentFromRow, assessmentToRow, disciplineFromRow, disciplineToRow } from "@/lib/supabase/mappers";
import type { Assessment, Discipline, Exam, Semester } from "@/lib/types";

const sem: Semester = { id: "s2", name: "2026.2", startsOn: "2026-08-03", endsOn: "2027-01-08" };
const old: Semester = { id: "s1", name: "2026.1", startsOn: "2026-02-02", endsOn: "2026-06-30" };
const ped: Discipline = { id: "d1", semesterId: "s2", name: "Pediatria", aliases: ["Pediatria / Neonatologia", "Ped"], passingGrade: 7, recoveryPassing: 5 };
const nefro: Discipline = { id: "d2", semesterId: "s2", name: "Nefrologia", aliases: [] };
const exam = (id: string, subject: string, title: string, date: string): Exam => ({ id, subject, title, date, topics: [], source: "importado" });
const exams = [
  exam("e1", "Pediatria / Neonatologia", "AIM 2 — Pediatria / Neonatologia", "2026-11-23"),
  exam("e2", "Pediatria / Neonatologia", "AIM 3 — Pediatria / Neonatologia", "2026-12-14"),
  exam("e3", "Pediatria", "Segunda Chamada · AIM 2 — Pediatria", "2026-12-07"),
  exam("e4", "Pediatria", "NAF — Pediatria", "2027-01-04"),
  exam("e5", "Nefrologia", "AIM 2 — Nefrologia", "2026-12-09"),
  exam("e6", "Ped", "AIM 2 — Ped", "2026-11-23"),
  exam("e7", "Pediatria", "AIM 1 — Pediatria", "2026-05-10"), // semestre anterior
];

describe("semestre e disciplinas", () => {
  it("escolhe o semestre atual pela data", () => {
    expect(currentSemester([old, sem], "2026-12-03")?.id).toBe("s2");
    expect(currentSemester([old, sem], "2026-07-15")?.id).toBe("s1"); // férias: o último que começou
    expect(suggestSemesterName("2026-12-03")).toBe("2026.2");
    expect(suggestSemesterName("2027-02-10")).toBe("2027.1");
  });

  it("reconhece a disciplina pelo nome ou apelido, sem confundir com outras", () => {
    expect(matchesDiscipline("Pediatria / Neonatologia", ped)).toBe(true);
    expect(matchesDiscipline("Ped", ped)).toBe(true);
    expect(matchesDiscipline("pediatria", ped)).toBe(true);
    expect(matchesDiscipline("Nefrologia", ped)).toBe(false);
    expect(matchesDiscipline("Urologia/ Nefrologia", nefro)).toBe(true);
  });

  it("extrai o nome da avaliação do título da prova", () => {
    expect(assessmentNameFromExam(exams[0])).toBe("AIM 2");
    expect(assessmentNameFromExam(exam("x", "Fisio", "Prova — Fisiologia", "2026-12-01"))).toBe("Prova");
  });
});

describe("provas do calendário → avaliações (sem cadastro duplicado)", () => {
  it("sugere as provas da disciplina no semestre, marcando recuperação e segunda chamada", () => {
    const s = suggestFromExams(ped, sem, exams, []);
    expect(s.map((x) => [x.exam.id, x.name, x.isRecovery, x.isMakeup])).toEqual([
      ["e1", "AIM 2", false, false],
      ["e6", "AIM 2", false, false],
      ["e3", "Segunda Chamada · AIM 2", false, true],
      ["e2", "AIM 3", false, false],
      ["e4", "NAF", true, false],
    ]);
  });

  it("não sugere de novo uma prova que já virou avaliação", () => {
    const linked: Assessment[] = [{ id: "a1", disciplineId: "d1", name: "AIM 2", maxGrade: 10, isRecovery: false, examId: "e1", position: 0 }];
    expect(suggestFromExams(ped, sem, exams, linked).some((x) => x.exam.id === "e1")).toBe(false);
  });

  it("lista provas sem vínculo com a disciplina provável, sem segundas chamadas", () => {
    const u = unlinkedExams(sem, exams, [ped, nefro], []);
    expect(u.map((x) => [x.exam.id, x.discipline?.name])).toEqual([
      ["e1", "Pediatria"],
      ["e6", "Pediatria"],
      ["e5", "Nefrologia"],
      ["e2", "Pediatria"],
      ["e4", "Pediatria"],
    ]);
  });
});

describe("cálculo por disciplina e conversão do banco", () => {
  it("usa as avaliações da disciplina com a regra cadastrada", () => {
    const as: Assessment[] = [
      { id: "a1", disciplineId: "d1", name: "AIM 1", weight: 2, maxGrade: 10, grade: 8, isRecovery: false, position: 0 },
      { id: "a2", disciplineId: "d1", name: "AIM 2", weight: 2, maxGrade: 10, grade: 6, isRecovery: false, position: 1 },
      { id: "a3", disciplineId: "d1", name: "AIM 3", weight: 2, maxGrade: 10, isRecovery: false, position: 2 },
      { id: "a4", disciplineId: "d1", name: "OSCE", weight: 2, maxGrade: 10, isRecovery: false, position: 3 },
      { id: "a5", disciplineId: "d1", name: "Extensão", weight: 2, maxGrade: 10, isRecovery: false, position: 4 },
      { id: "x", disciplineId: "d2", name: "Outra", weight: 10, maxGrade: 10, grade: 0, isRecovery: false, position: 0 },
    ];
    expect(disciplineResult(ped, as)).toMatchObject({ earned: 2.8, neededOnRemaining: 7, status: "em-andamento" });
  });

  it("números do Postgres (texto) viram números; ida e volta preserva os dados", () => {
    const d = disciplineFromRow({ id: "d", semester_id: "s", name: "Ped", aliases: null, passing_grade: "7.00", recovery_passing: null, notes: null });
    expect(d).toEqual({ id: "d", semesterId: "s", name: "Ped", aliases: [], passingGrade: 7, recoveryPassing: undefined, notes: undefined });
    expect(disciplineFromRow(disciplineToRow(ped))).toEqual({ ...ped, notes: undefined });
    const a: Assessment = { id: "a", disciplineId: "d", name: "AIM 2", weight: 2, maxGrade: 10, grade: 8.5, isRecovery: false, examId: "e1", position: 1, gradedOn: "2026-11-23" };
    expect(assessmentFromRow({ ...assessmentToRow(a), weight: "2.000", grade: "8.50", max_grade: "10.00" })).toEqual({ ...a, unit: undefined });
  });
});

import { bestAssessments, evolution, orderedSemesters, semesterSummary } from "@/lib/performance";

describe("painel, comparativo e relatório", () => {
  const a = (id: string, discipline: string, name: string, weight: number | undefined, grade: number | undefined, gradedOn?: string, extra: Partial<Assessment> = {}): Assessment => ({
    id,
    disciplineId: discipline,
    name,
    weight,
    maxGrade: 10,
    grade,
    gradedOn,
    isRecovery: false,
    position: Number(id.replace(/\D/g, "")) || 0,
    ...extra,
  });
  const list: Assessment[] = [
    a("a1", "d1", "AIM 1", 2, 8, "2026-09-10"),
    a("a2", "d1", "AIM 2", 2, 6, "2026-11-23"),
    a("a3", "d1", "AIM 3", 2, undefined),
    a("a4", "d1", "OSCE", 2, undefined),
    a("a5", "d1", "Extensão", 2, undefined),
    a("a6", "d1", "NAF", undefined, undefined, undefined, { isRecovery: true }),
    a("b1", "d2", "AIM 1", 5, 9, "2026-10-01"),
    a("b2", "d2", "AIM 2", 5, 8, "2026-12-01"),
    a("c1", "d3", "Trabalho", 2, 1.8, "2026-10-01", { maxGrade: 2 }),
  ];
  const d3: Discipline = { id: "d3", semesterId: "s2", name: "Urologia", aliases: [], passingGrade: 7 };
  const nef: Discipline = { ...nefro, passingGrade: 7 };

  it("evolução: média parcial depois de cada nota, em ordem de data", () => {
    expect(evolution(ped, list).map((p) => [p.date, p.assessment, p.partialAverage])).toEqual([
      ["2026-09-10", "AIM 1", 8],
      ["2026-11-23", "AIM 2", 7],
    ]);
  });

  it("resumo do semestre usa só o que foi registrado", () => {
    const s = semesterSummary(sem, [ped, nef, d3], list);
    expect(s.disciplines.map((x) => [x.discipline.name, x.average, x.isFinal, x.result.status])).toEqual([
      ["Nefrologia", 8.5, true, "aprovada"],
      ["Pediatria", 7, false, "em-andamento"],
      ["Urologia", 9, true, "aprovada"], // única avaliação já lançada: completa (valores ≠ 10 só geram aviso)
    ]);
    expect(s).toMatchObject({ average: 8.17, allFinal: false, approved: 2, graded: 5, pending: 3 });
  });

  it("média do semestre não arredonda duas vezes", () => {
    // Pediatria parcial = 4,6/6·10 = 7,666…; Nefrologia = 9 ⇒ 8,333… (e não 8,34)
    const two = [a("p1", "d1", "A", 2, 8, "2026-09-10"), a("p2", "d1", "B", 2, 6, "2026-09-11"), a("p3", "d1", "C", 2, 9, "2026-09-12"), a("p4", "d1", "D", 4, undefined), a("n1", "d2", "A", 10, 9, "2026-09-12")];
    expect(semesterSummary(sem, [ped, nef], two).average).toBe(8.33);
  });

  it("semestre sem notas não inventa média", () => {
    expect(semesterSummary(old, [ped], list)).toMatchObject({ average: null, graded: 0, approved: 0 });
  });

  it("melhores avaliações comparam na escala 0–10", () => {
    expect(bestAssessments(sem, [ped, nef, d3], list, 3).map((b) => `${b.discipline} ${b.assessment} ${b.normalized}`)).toEqual([
      "Nefrologia AIM 1 9",
      "Urologia Trabalho 9",
      "Nefrologia AIM 2 8",
    ]);
  });

  it("ordena semestres cronologicamente", () => {
    expect(orderedSemesters([sem, old]).map((s) => s.name)).toEqual(["2026.1", "2026.2"]);
  });
});
