/**
 * Finanças · Planejamento de compras e raio-x das contas — cálculos puros, sem IA
 * (testes em tests/compras.test.ts).
 */
import { accountsForMonth, addMonths, hasData, monthOf, summarize, valueOf, type FinAccount, type FinData } from "./financas";

export type Priority = "alta" | "media" | "baixa";
export const PRIORITY_LABEL: Record<Priority, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };
const PRIORITY_RANK: Record<Priority, number> = { alta: 0, media: 1, baixa: 2 };

export interface Purchase {
  id: string;
  name: string;
  price: number;
  priority: Priority;
  link?: string;
  /** Quanto já juntei. */
  saved: number;
  /** Quanto separo por mês; vazio = usa a sugestão. */
  monthly?: number;
  notes?: string;
  /** "AAAA-MM-DD" quando já foi comprado. */
  boughtOn?: string;
  position: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** Aceita só links http(s) (o banco também confere). */
export function cleanLink(text: string): string | undefined | null {
  const t = text.trim();
  if (!t) return undefined;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") && withScheme.length <= 2000 ? withScheme : null;
  } catch {
    return null;
  }
}

export function sortPurchases(list: Purchase[]): Purchase[] {
  return [...list].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.position - b.position || a.name.localeCompare(b.name, "pt-BR"));
}

/** Sugestão de quanto separar por mês: média do "livre" (o que sobrou) dos últimos 3 meses com dados. */
export function suggestedBudget(fin: FinData, today: string): { value: number; months: string[] } | null {
  const months: string[] = [];
  for (let m = monthOf(today), i = 0; i < 24 && months.length < 3; m = addMonths(m, -1), i++) if (hasData(fin, m)) months.push(m);
  if (!months.length) return null;
  const avg = months.reduce((s, m) => s + Math.max(0, summarize(fin, m).free), 0) / months.length;
  return { value: cents(avg), months: months.reverse() };
}

export interface PurchasePlan {
  purchase: Purchase;
  remaining: number;
  progress: number;
  /** Valor por mês usado na conta (da compra ou parte da sugestão). */
  monthly?: number;
  monthlySource: "seu" | "sugestao" | "nenhum";
  /** Meses de economia que faltam (0 = já dá para comprar; undefined = sem valor por mês). */
  monthsLeft?: number;
  /** Mês previsto, contando a economia a partir do mês atual. */
  expected?: string;
}

/** Quantos meses de economia faltam, começando a guardar neste mês. */
export function monthsTo(remaining: number, monthly: number | undefined): number | undefined {
  if (remaining <= 0) return 0;
  if (!monthly || monthly <= 0) return undefined;
  return Math.ceil(cents(remaining / monthly) - 1e-9);
}

/**
 * Plano de cada compra pendente. Itens sem valor por mês próprio dividem igualmente a sugestão
 * (o que sobra da média do livre depois dos valores que você já escolheu).
 */
export function planPurchases(list: Purchase[], fin: FinData | null, today: string): PurchasePlan[] {
  const pending = sortPurchases(list.filter((p) => !p.boughtOn));
  const current = monthOf(today);
  const suggestion = fin ? suggestedBudget(fin, today) : null;
  const ownTotal = pending.filter((p) => p.monthly && p.price - p.saved > 0).reduce((s, p) => s + p.monthly!, 0);
  const needing = pending.filter((p) => !p.monthly && p.price - p.saved > 0);
  const share = suggestion && needing.length ? cents(Math.max(0, suggestion.value - ownTotal) / needing.length) : 0;
  return pending.map((p) => {
    const remaining = cents(Math.max(0, p.price - p.saved));
    const monthly = p.monthly ?? (share > 0 ? share : undefined);
    const monthsLeft = monthsTo(remaining, monthly);
    return {
      purchase: p,
      remaining,
      progress: Math.min(1, p.saved / p.price),
      monthly,
      monthlySource: p.monthly ? "seu" : monthly ? "sugestao" : "nenhum",
      monthsLeft,
      expected: monthsLeft === undefined ? undefined : addMonths(current, Math.max(0, monthsLeft - 1)),
    };
  });
}

// ---------------- Raio-x das contas ----------------

export const CUTS = [0.1, 0.2, 0.5] as const;

export interface XRayRow {
  account: FinAccount;
  amount: number;
  /** Parte do total das contas (0–1). */
  share: number;
  /** Quanto sobraria por mês reduzindo 10%, 20% e 50%. */
  savings: number[];
}
export interface XRay {
  month: string;
  bills: number;
  income: number;
  rows: XRayRow[];
  /** Reduzindo TODAS as contas em 10%, 20% e 50%. */
  totalSavings: number[];
}

/** Raio-x do mês (ou do último mês anterior com contas lançadas). */
export function xray(fin: FinData, month: string): XRay | null {
  let m = month;
  for (let i = 0; i < 24 && summarize(fin, m).bills <= 0; i++) m = addMonths(m, -1);
  const s = summarize(fin, m);
  if (s.bills <= 0) return null;
  const rows = accountsForMonth(fin, m)
    .map((account) => ({ account, amount: valueOf(fin, account.id, m)?.amount ?? 0 }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((r) => ({ ...r, share: r.amount / s.bills, savings: CUTS.map((c) => cents(r.amount * c)) }));
  return { month: m, bills: s.bills, income: s.income, rows, totalSavings: CUTS.map((c) => cents(s.bills * c)) };
}

/** Quanto a economia adiantaria a compra mais prioritária que ainda falta juntar. */
export function speedUp(plans: PurchasePlan[], x: XRay | null): { plan: PurchasePlan; now: number; withCut: (number | undefined)[] } | null {
  if (!x) return null;
  const plan = plans.find((p) => p.remaining > 0 && p.monthsLeft !== undefined);
  if (!plan) return null;
  return { plan, now: plan.monthsLeft!, withCut: x.totalSavings.map((extra) => monthsTo(plan.remaining, (plan.monthly ?? 0) + extra)) };
}
