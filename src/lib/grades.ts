/**
 * Motor de cálculo do Desempenho Acadêmico (funções puras, testadas em tests/grades.test.ts).
 *
 * Modelo: cada avaliação (componente) tem um VALOR em pontos dentro do total da disciplina
 * (normalmente 10). A nota é lançada na escala da avaliação (normalmente 0–10) e convertida:
 *   pontos = nota / notaMáxima × valor
 * Média final (0–10) = pontos somados × 10 / valor total.
 *
 * Ex.: AIMs de Pediatria valem 6 no total, 3 AIMs ⇒ cada uma vale 2.
 *      Nota 8 numa AIM ⇒ 8/10 × 2 = 1,6 ponto.
 */

export interface Component {
  id: string;
  name: string;
  /** Valor em pontos dentro do total da disciplina (ex.: 2). null = ainda não informado. */
  weight: number | null;
  /** Nota máxima da avaliação (escala em que a nota é lançada). Padrão 10. */
  maxGrade: number;
  /** Nota obtida (null = ainda não realizada / não lançada). */
  grade: number | null;
  /** Avaliação de recuperação (ex.: NAF): não entra na média, só na regra de recuperação. */
  isRecovery?: boolean;
  unit?: string | null;
}

export interface Recovery {
  /** Média mínima depois da recuperação: (média + recuperação) / 2 ≥ passing. */
  passing: number;
}

export interface Rules {
  /** Média para aprovação (0–10), ex.: 7. */
  passingGrade: number;
  recovery?: Recovery | null;
}

export type Status = "sem-regras" | "em-andamento" | "aprovada" | "recuperacao" | "reprovada";

export interface Result {
  /** Soma dos valores das avaliações regulares com valor informado. */
  totalWeight: number;
  /** Pontos já conquistados (avaliações lançadas). */
  earned: number;
  /** Valor das avaliações já lançadas. */
  gradedWeight: number;
  /** Valor das avaliações que faltam. */
  remainingWeight: number;
  /** Média parcial (0–10) considerando só o que já foi lançado; null se nada lançado. */
  partialAverage: number | null;
  /** Média final (0–10) — só quando todas as avaliações regulares foram lançadas. */
  finalAverage: number | null;
  /** Média mínima garantida (0–10), se tirar 0 no que falta. */
  guaranteedAverage: number;
  /** Média máxima possível (0–10), se tirar a nota máxima no que falta. */
  maxPossibleAverage: number;
  /** Nota média (0–10) necessária nas avaliações restantes para atingir a média de aprovação. */
  neededOnRemaining: number | null;
  /** Nota necessária na recuperação, quando aplicável. */
  neededOnRecovery: number | null;
  status: Status;
  /** Pendências que impedem um cálculo completo (nada é presumido). */
  issues: string[];
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** Divide um valor total igualmente entre N avaliações (ex.: 6 pontos em 3 AIMs ⇒ 2 cada). */
export function splitWeight(total: number, count: number): number[] {
  if (count <= 0) return [];
  const each = round(total / count, 4);
  const out = Array.from({ length: count }, () => each);
  // Ajuste de arredondamento na última, para a soma bater exatamente
  out[count - 1] = round(total - each * (count - 1), 4);
  return out;
}

/** Converte "8,5" / "8.5" / "  7 " em número; null se vazio ou inválido. */
export function parseGrade(input: string): number | null {
  const t = input.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function formatGrade(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
}

export function evaluate(components: Component[], rules: Rules | null): Result {
  const regular = components.filter((c) => !c.isRecovery);
  const recovery = components.find((c) => c.isRecovery) ?? null;
  const issues: string[] = [];

  const missingWeight = regular.filter((c) => c.weight === null || c.weight <= 0);
  if (missingWeight.length) issues.push(`Valor não informado: ${missingWeight.map((c) => c.name).join(", ")}`);
  const badGrades = regular.filter((c) => c.grade !== null && (c.grade < 0 || c.grade > c.maxGrade));
  if (badGrades.length) issues.push(`Nota fora da escala: ${badGrades.map((c) => `${c.name} (máx. ${formatGrade(c.maxGrade)})`).join(", ")}`);
  if (!rules) issues.push("Média de aprovação não informada");

  const weighted = regular.filter((c) => c.weight !== null && c.weight > 0);
  const totalWeight = weighted.reduce((s, c) => s + c.weight!, 0);
  const graded = weighted.filter((c) => c.grade !== null);
  const pending = weighted.filter((c) => c.grade === null);
  const earned = graded.reduce((s, c) => s + (Math.min(Math.max(c.grade!, 0), c.maxGrade) / c.maxGrade) * c.weight!, 0);
  const gradedWeight = graded.reduce((s, c) => s + c.weight!, 0);
  const remainingWeight = totalWeight - gradedWeight;

  if (totalWeight > 0 && Math.abs(totalWeight - 10) > 1e-6) {
    issues.push(`Os valores somam ${formatGrade(totalWeight)} (não 10); a média é proporcional ao total informado`);
  }

  const toAvg = (points: number) => (totalWeight > 0 ? (points * 10) / totalWeight : 0);
  const partialAverage = gradedWeight > 0 ? (earned * 10) / gradedWeight : null;
  const complete = weighted.length > 0 && pending.length === 0 && missingWeight.length === 0;
  const finalAverage = complete ? toAvg(earned) : null;
  const guaranteedAverage = toAvg(earned);
  const maxPossibleAverage = toAvg(earned + remainingWeight);

  let neededOnRemaining: number | null = null;
  let neededOnRecovery: number | null = null;
  let status: Status = "em-andamento";

  if (!rules || weighted.length === 0) {
    status = "sem-regras";
  } else {
    const target = rules.passingGrade;
    if (remainingWeight > 0 && missingWeight.length === 0) {
      // (earned + x/10 · remaining) · 10 / total ≥ target  ⇒  x = (target·total/10 − earned) · 10 / remaining
      neededOnRemaining = Math.max(0, ((target * totalWeight) / 10 - earned) * (10 / remainingWeight));
    }
    if (missingWeight.length === 0 && guaranteedAverage >= target - 1e-9) status = "aprovada";
    else if (complete && finalAverage! < target) {
      if (rules.recovery) {
        // (média + R) / 2 ≥ p  ⇒  R ≥ 2p − média
        neededOnRecovery = Math.max(0, 2 * rules.recovery.passing - finalAverage!);
        if (recovery && recovery.grade !== null) {
          const after = (finalAverage! + (recovery.grade / recovery.maxGrade) * 10) / 2;
          status = after >= rules.recovery.passing - 1e-9 ? "aprovada" : "reprovada";
        } else status = neededOnRecovery > 10 ? "reprovada" : "recuperacao";
      } else status = "reprovada";
    } else if (missingWeight.length === 0 && maxPossibleAverage < target - 1e-9) {
      status = rules.recovery ? "recuperacao" : "reprovada";
    }
  }

  return {
    totalWeight: round(totalWeight, 4),
    earned: round(earned, 4),
    gradedWeight: round(gradedWeight, 4),
    remainingWeight: round(remainingWeight, 4),
    partialAverage: partialAverage === null ? null : round(partialAverage),
    finalAverage: finalAverage === null ? null : round(finalAverage),
    guaranteedAverage: round(guaranteedAverage),
    maxPossibleAverage: round(maxPossibleAverage),
    neededOnRemaining: neededOnRemaining === null ? null : round(neededOnRemaining),
    neededOnRecovery: neededOnRecovery === null ? null : round(neededOnRecovery),
    status,
    issues,
  };
}

/** Média final com notas hipotéticas (não altera as notas oficiais). */
export function simulate(components: Component[], rules: Rules | null, hypothetical: Record<string, number | null>): Result {
  return evaluate(
    components.map((c) => (c.grade === null && hypothetical[c.id] !== undefined ? { ...c, grade: hypothetical[c.id] } : c)),
    rules,
  );
}

export const STATUS_LABEL: Record<Status, string> = {
  "sem-regras": "Regras incompletas",
  "em-andamento": "Em andamento",
  aprovada: "Aprovada",
  recuperacao: "Recuperação",
  reprovada: "Reprovada",
};
