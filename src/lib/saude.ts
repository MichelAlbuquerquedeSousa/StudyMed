/**
 * Vida · Saúde — tipos e cálculos (diferenças, contagens). Sem IA e sem recomendações:
 * os remédios são só o que a usuária escreveu. Testes em tests/saude.test.ts.
 */
import { addDays, daysBetween, startOfWeek } from "./time";

export type BioMetric = "weight_kg" | "body_fat_pct" | "muscle_kg" | "water_pct" | "visceral_fat" | "bmr_kcal";
export type GoalMetric = BioMetric | "pilates_week";
export type GoalDirection = "max" | "min";

export const BIO_METRICS: { key: BioMetric; label: string; unit: string; decimals: number; deltaUnit: string; min: number; max: number }[] = [
  { key: "weight_kg", label: "Peso", unit: "kg", decimals: 1, deltaUnit: "kg", min: 10, max: 400 },
  { key: "body_fat_pct", label: "Gordura corporal", unit: "%", decimals: 1, deltaUnit: "ponto", min: 1, max: 80 },
  { key: "muscle_kg", label: "Massa muscular", unit: "kg", decimals: 1, deltaUnit: "kg", min: 1, max: 200 },
  { key: "water_pct", label: "Água corporal", unit: "%", decimals: 1, deltaUnit: "ponto", min: 10, max: 90 },
  { key: "visceral_fat", label: "Gordura visceral", unit: "", decimals: 1, deltaUnit: "", min: 0, max: 60 },
  { key: "bmr_kcal", label: "Taxa metabólica basal", unit: "kcal", decimals: 0, deltaUnit: "kcal", min: 300, max: 6000 },
];
export const metricInfo = (k: BioMetric) => BIO_METRICS.find((m) => m.key === k)!;

export interface BioEntry {
  id: string;
  date: string;
  values: Partial<Record<BioMetric, number>>;
  notes?: string;
}
export interface Goal {
  metric: GoalMetric;
  target: number;
  direction: GoalDirection;
}
export type PilatesKind = "solo" | "aparelho" | "outro";
export const PILATES_KIND: Record<PilatesKind, string> = { solo: "Solo", aparelho: "Aparelho", outro: "Outro" };
export interface PilatesClass {
  id: string;
  date: string;
  minutes?: number;
  kind: PilatesKind;
  feeling?: number;
  notes?: string;
}
export interface Med {
  id: string;
  name: string;
  dose?: string;
  schedule?: string;
  prescriber?: string;
  notes?: string;
  active: boolean;
  startedOn?: string;
  position: number;
}
export interface Appointment {
  id: string;
  date: string;
  time?: string; // HH:mm
  kind: string;
  place?: string;
  notes?: string;
  returnOn?: string;
}
export interface HealthData {
  bio: BioEntry[];
  goals: Goal[];
  pilates: PilatesClass[];
  meds: Med[];
  appointments: Appointment[];
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;
export function formatMetric(k: BioMetric, v: number): string {
  const m = metricInfo(k);
  const s = v.toLocaleString("pt-BR", { minimumFractionDigits: m.decimals, maximumFractionDigits: m.decimals });
  return m.unit === "%" ? `${s}%` : m.unit ? `${s} ${m.unit}` : s;
}
export function formatDelta(k: BioMetric, d: number): string {
  const m = metricInfo(k);
  const abs = Math.abs(d).toLocaleString("pt-BR", { minimumFractionDigits: m.decimals, maximumFractionDigits: m.decimals });
  const unit = m.deltaUnit === "ponto" ? (Math.abs(d) === 1 ? " ponto" : " pontos") : m.deltaUnit ? ` ${m.deltaUnit}` : "";
  return d === 0 ? "igual" : `${d > 0 ? "+" : "−"}${abs}${unit}`;
}

export const sortBio = (list: BioEntry[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));

/** Situação em relação à meta: quanto falta (0 = atingida). */
export function goalGap(value: number, g: Goal): number {
  return Math.max(0, g.direction === "max" ? value - g.target : g.target - value);
}

export interface MetricCompare {
  metric: BioMetric;
  value: number;
  date: string;
  previous?: { value: number; date: string; delta: number };
  goal?: Goal & { gap: number };
}

/** Última medida de cada métrica comparada com a medição anterior que tem a mesma métrica e com a meta. */
export function compareLatest(d: HealthData): MetricCompare[] {
  const sorted = sortBio(d.bio);
  const out: MetricCompare[] = [];
  for (const m of BIO_METRICS) {
    const withV = sorted.filter((e) => e.values[m.key] !== undefined);
    if (!withV.length) continue;
    const [last, prev] = withV;
    const value = last.values[m.key]!;
    const goal = d.goals.find((g) => g.metric === m.key);
    out.push({
      metric: m.key,
      value,
      date: last.date,
      previous: prev ? { value: prev.values[m.key]!, date: prev.date, delta: round(value - prev.values[m.key]!, m.decimals) } : undefined,
      goal: goal ? { ...goal, gap: round(goalGap(value, goal), m.decimals) } : undefined,
    });
  }
  return out;
}

/** Série de uma métrica (mais antiga primeiro). */
export const series = (d: HealthData, k: BioMetric) =>
  sortBio(d.bio)
    .reverse()
    .filter((e) => e.values[k] !== undefined)
    .map((e) => ({ date: e.date, value: e.values[k]! }));

// ---------------- Pilates ----------------

/** Aulas por semana (segunda a domingo), das últimas `n` semanas até a atual (mais antiga primeiro). */
export function pilatesWeeks(list: PilatesClass[], today: string, n = 8): { start: string; count: number; minutes: number }[] {
  const current = startOfWeek(today);
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(current, -7 * (n - 1 - i));
    const end = addDays(start, 6);
    const inWeek = list.filter((c) => c.date >= start && c.date <= end);
    return { start, count: inWeek.length, minutes: inWeek.reduce((s, c) => s + (c.minutes ?? 0), 0) };
  });
}
export const pilatesInMonth = (list: PilatesClass[], today: string) => list.filter((c) => c.date.slice(0, 7) === today.slice(0, 7)).length;

/** Semanas seguidas (terminando na semana passada ou na atual) que bateram a meta. */
export function goalStreak(list: PilatesClass[], today: string, perWeek: number): number {
  if (perWeek <= 0) return 0;
  const weeks = pilatesWeeks(list, today, 104);
  let i = weeks.length - 1;
  if (weeks[i].count < perWeek) i--; // semana atual ainda em andamento não quebra a sequência
  let n = 0;
  for (; i >= 0 && weeks[i].count >= perWeek; i--) n++;
  return n;
}

// ---------------- Consultas ----------------

export interface Upcoming {
  date: string;
  time?: string;
  label: string;
  type: "consulta" | "retorno";
  appointment: Appointment;
  inDays: number;
}
/** Próximos compromissos (consultas marcadas e retornos), a partir de hoje. */
export function upcoming(list: Appointment[], today: string): Upcoming[] {
  const out: Upcoming[] = [];
  for (const a of list) {
    if (a.date >= today) out.push({ date: a.date, time: a.time, label: a.kind, type: "consulta", appointment: a, inDays: daysBetween(today, a.date) });
    // retorno só conta se ainda não houver consulta marcada do mesmo tipo depois desta
    if (a.returnOn && a.returnOn >= today && !list.some((b) => b !== a && b.kind.trim().toLowerCase() === a.kind.trim().toLowerCase() && b.date > a.date))
      out.push({ date: a.returnOn, label: `Retorno · ${a.kind}`, type: "retorno", appointment: a, inDays: daysBetween(today, a.returnOn) });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || (x.time ?? "").localeCompare(y.time ?? ""));
}
