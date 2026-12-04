/**
 * Vida · Emocional e Plano de crise.
 * Só cálculos determinísticos (médias e contagens). Nada de IA, diagnóstico ou sugestão de tratamento.
 */
import { addDays, startOfWeek, weekdayOf } from "./time";

export const EMOTIONS = {
  tranquila: "Tranquila",
  feliz: "Feliz",
  animada: "Animada",
  grata: "Grata",
  ansiosa: "Ansiosa",
  triste: "Triste",
  irritada: "Irritada",
  cansada: "Cansada",
  sobrecarregada: "Sobrecarregada",
  sozinha: "Sozinha",
  com_medo: "Com medo",
  culpada: "Culpada",
} as const;
export type Emotion = keyof typeof EMOTIONS;
export const EMOTION_KEYS = Object.keys(EMOTIONS) as Emotion[];

export const ENERGY_LABEL: Record<number, string> = { 1: "Muito baixa", 2: "Baixa", 3: "Média", 4: "Boa", 5: "Muito boa" };
export const SLEEP_QUALITY_LABEL: Record<number, string> = { 1: "Muito ruim", 2: "Ruim", 3: "Regular", 4: "Boa", 5: "Muito boa" };

export interface Checkin {
  id: string;
  date: string;
  time?: string;
  mood?: number;
  anxiety?: number;
  energy?: number;
  sleepHours?: number;
  sleepQuality?: number;
  emotions: Emotion[];
  influences?: string;
  notes?: string;
}

export interface PlanContact {
  name: string;
  phone?: string;
}
export interface CrisisPlan {
  warningSigns: string[];
  coping: string[];
  distractions: string[];
  contacts: PlanContact[];
  professionals: PlanContact[];
  safeSteps: string[];
  reasons: string[];
  /** ISO do último salvamento no servidor (undefined = nunca salvo). */
  updatedAt?: string;
}
export const EMPTY_PLAN: CrisisPlan = { warningSigns: [], coping: [], distractions: [], contacts: [], professionals: [], safeSteps: [], reasons: [] };

type TextKey = "warningSigns" | "coping" | "distractions" | "safeSteps" | "reasons";
type ContactKey = "contacts" | "professionals";
export type PlanSection = { title: string; hint: string } & ({ key: TextKey; kind: "text" } | { key: ContactKey; kind: "contact" });
export const PLAN_SECTIONS: PlanSection[] = [
  { key: "warningSigns", kind: "text", title: "1. Sinais de que uma crise pode estar chegando", hint: "Pensamentos, sentimentos, situações" },
  { key: "coping", kind: "text", title: "2. O que posso fazer sozinha para me acalmar", hint: "Respiração, banho, caminhar, música…" },
  { key: "distractions", kind: "text", title: "3. Pessoas e lugares que me distraem", hint: "Onde ir, com quem estar" },
  { key: "contacts", kind: "contact", title: "4. Pessoas para quem posso pedir ajuda", hint: "Nome e telefone" },
  { key: "professionals", kind: "contact", title: "5. Profissionais e serviços", hint: "Psicóloga, psiquiatra, CAPS…" },
  { key: "safeSteps", kind: "text", title: "6. Como deixar o ambiente mais seguro", hint: "O que afastar ou pedir para alguém guardar" },
  { key: "reasons", kind: "text", title: "7. Meus motivos para seguir", hint: "O que importa para mim" },
];

export const planIsEmpty = (p: CrisisPlan) => PLAN_SECTIONS.every((s) => p[s.key].length === 0);

/** Limpa listas digitadas (uma por linha) e contatos vazios, com os mesmos limites do banco. */
export function cleanPlan(p: CrisisPlan): CrisisPlan {
  const text = (l: string[]) => l.map((x) => x.trim().replace(/\s+/g, " ").slice(0, 500)).filter(Boolean).slice(0, 30);
  const people = (l: PlanContact[]) =>
    l
      .map((c) => ({ name: c.name.trim().slice(0, 120), phone: c.phone?.trim().slice(0, 40) || undefined }))
      .filter((c) => c.name || c.phone)
      .slice(0, 30);
  return { ...p, warningSigns: text(p.warningSigns), coping: text(p.coping), distractions: text(p.distractions), safeSteps: text(p.safeSteps), reasons: text(p.reasons), contacts: people(p.contacts), professionals: people(p.professionals) };
}

/** Link tel: para o telefone digitado ("(85) 99999-0000" → "tel:85999990000"). null se não parece telefone. */
export function telHref(phone: string | undefined): string | null {
  if (!phone) return null;
  const t = phone.trim();
  const digits = t.replace(/\D/g, "");
  if (digits.length < 3 || digits.length > 15) return null;
  return `tel:${t.startsWith("+") ? "+" : ""}${digits}`;
}

/** Registro pesado: mostra (com calma) o atalho do plano de crise e do CVV. Não é diagnóstico. */
export const needsSupport = (c: Pick<Checkin, "mood" | "anxiety">) => c.mood === 1 || (c.anxiety !== undefined && c.anxiety >= 8);

export const hasContent = (c: Omit<Checkin, "id" | "date">) =>
  [c.mood, c.anxiety, c.energy, c.sleepHours, c.sleepQuality, c.notes].some((v) => v !== undefined) || c.emotions.length > 0;

export const sortCheckins = (list: Checkin[]) => [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? "").localeCompare(a.time ?? ""));

// ---------------- Padrões (só estatística descritiva) ----------------

/** Mínimo de registros em cada grupo para mostrar uma comparação. */
export const MIN_GROUP = 5;

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : undefined);
const values = (list: Checkin[], f: (c: Checkin) => number | undefined) => list.map(f).filter((v): v is number => v !== undefined);

export interface Avg {
  avg?: number;
  n: number;
}
const avgOf = (list: Checkin[], f: (c: Checkin) => number | undefined): Avg => {
  const v = values(list, f);
  return { avg: avg(v), n: v.length };
};

export interface WeekAvg {
  start: string;
  mood: Avg;
  anxiety: Avg;
  sleep: Avg;
}
/** Médias por semana (segunda a domingo), das últimas n semanas, terminando na atual. */
export function weeklyAverages(list: Checkin[], today: string, n = 8): WeekAvg[] {
  const current = startOfWeek(today);
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(current, -7 * (n - 1 - i));
    const end = addDays(start, 6);
    const w = list.filter((c) => c.date >= start && c.date <= end);
    return { start, mood: avgOf(w, (c) => c.mood), anxiety: avgOf(w, (c) => c.anxiety), sleep: avgOf(w, (c) => c.sleepHours) };
  });
}

/** Ansiedade média nos registros com menos de 6h de sono × com 7h ou mais. */
export function sleepVsAnxiety(list: Checkin[]): { short: Avg; long: Avg; enough: boolean } {
  const both = list.filter((c) => c.sleepHours !== undefined && c.anxiety !== undefined);
  const short = avgOf(both.filter((c) => c.sleepHours! < 6), (c) => c.anxiety);
  const long = avgOf(both.filter((c) => c.sleepHours! >= 7), (c) => c.anxiety);
  return { short, long, enough: short.n >= MIN_GROUP && long.n >= MIN_GROUP };
}

/** Humor médio por dia da semana (segunda primeiro). `enough` só com MIN_GROUP registros no dia. */
export function moodByWeekday(list: Checkin[]): { weekday: number; avg?: number; n: number; enough: boolean }[] {
  return [1, 2, 3, 4, 5, 6, 0].map((wd) => {
    const a = avgOf(
      list.filter((c) => weekdayOf(c.date) === wd),
      (c) => c.mood,
    );
    return { weekday: wd, ...a, enough: a.n >= MIN_GROUP };
  });
}

/** Emoções mais marcadas (contagem de registros em que aparecem). */
export function topEmotions(list: Checkin[], k = 6): { emotion: Emotion; count: number }[] {
  const counts = new Map<Emotion, number>();
  for (const c of list) for (const e of new Set(c.emotions)) counts.set(e, (counts.get(e) ?? 0) + 1);
  return [...counts.entries()]
    .map(([emotion, count]) => ({ emotion, count }))
    .sort((a, b) => b.count - a.count || EMOTION_KEYS.indexOf(a.emotion) - EMOTION_KEYS.indexOf(b.emotion))
    .slice(0, k);
}

export const formatAvg = (v: number | undefined, digits = 1) => (v === undefined ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits }));
