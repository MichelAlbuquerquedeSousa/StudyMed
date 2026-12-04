/**
 * Vida · Psicologia — tipos e contagens do painel (sem IA: só conta e mostra os seus registros;
 * não interpreta, não sugere tratamento e não dá diagnóstico). Testes em tests/psicologia.test.ts.
 */

export interface PsyTheme {
  id: string;
  name: string;
  archived: boolean;
}
export interface PsySession {
  id: string;
  date: string; // AAAA-MM-DD
  therapist?: string;
  notes?: string;
  moodBefore?: number;
  moodAfter?: number;
  themeIds: string[];
}
export interface PsyPoint {
  id: string;
  body: string;
  createdOn: string;
  broughtOn?: string;
}
export type GuidanceStatus = "a_fazer" | "tentando" | "feito" | "nao_serviu";
export const STATUS_LABEL: Record<GuidanceStatus, string> = { a_fazer: "A fazer", tentando: "Tentando", feito: "Feito", nao_serviu: "Não serviu" };
export const STATUSES = Object.keys(STATUS_LABEL) as GuidanceStatus[];
export interface PsyGuidance {
  id: string;
  body: string;
  status: GuidanceStatus;
  givenOn: string;
  statusOn: string;
  notes?: string;
}
export interface PsyData {
  themes: PsyTheme[];
  sessions: PsySession[];
  points: PsyPoint[];
  guidance: PsyGuidance[];
}

export const MOOD_LABEL: Record<number, string> = { 1: "Muito mal", 2: "Mal", 3: "Mais ou menos", 4: "Bem", 5: "Muito bem" };

export const sortSessions = (list: PsySession[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));

/** Quantas sessões tiveram cada tema (desde `since`, se informado), do mais frequente ao menos. */
export function themeCounts(d: PsyData, since?: string): { theme: PsyTheme; count: number }[] {
  const counts = new Map<string, number>();
  for (const s of d.sessions) if (!since || s.date >= since) for (const t of new Set(s.themeIds)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return d.themes
    .filter((t) => counts.has(t.id))
    .map((theme) => ({ theme, count: counts.get(theme.id)! }))
    .sort((a, b) => b.count - a.count || a.theme.name.localeCompare(b.theme.name, "pt-BR"));
}

export function guidanceCounts(d: PsyData): Record<GuidanceStatus, number> {
  const out = { a_fazer: 0, tentando: 0, feito: 0, nao_serviu: 0 };
  for (const g of d.guidance) out[g.status]++;
  return out;
}

export const pendingPoints = (d: PsyData) => d.points.filter((p) => !p.broughtOn).sort((a, b) => a.createdOn.localeCompare(b.createdOn));

/** Média de "como cheguei" e "como saí" nas últimas `n` sessões que têm o registro. */
export function moodAverages(d: PsyData, n = 5): { before?: number; after?: number; sessions: number } {
  const recent = sortSessions(d.sessions).filter((s) => s.moodBefore !== undefined || s.moodAfter !== undefined).slice(0, n);
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : undefined);
  return {
    before: avg(recent.flatMap((s) => (s.moodBefore !== undefined ? [s.moodBefore] : []))),
    after: avg(recent.flatMap((s) => (s.moodAfter !== undefined ? [s.moodAfter] : []))),
    sessions: recent.length,
  };
}

/** Terapeuta da sessão mais recente (para já vir preenchido). */
export const lastTherapist = (d: PsyData) => sortSessions(d.sessions).find((s) => s.therapist)?.therapist;

export const normName = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
