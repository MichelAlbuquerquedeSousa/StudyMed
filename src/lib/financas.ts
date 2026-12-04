/**
 * Finanças · Meu mês livre — cálculos puros (testes em tests/financas.test.ts).
 * Contas valem para todos os meses; os valores são de cada mês. Meses no formato "AAAA-MM".
 */

export type AccountKind = "cartao" | "fixa" | "outra";
export const KIND_LABEL: Record<AccountKind, string> = { cartao: "Fatura de cartão", fixa: "Conta fixa", outra: "Outra conta" };

export interface FinAccount {
  id: string;
  name: string;
  kind: AccountKind;
  position: number;
  archived: boolean;
}
export interface FinMonth {
  month: string;
  income?: number;
  /** "Guardar este mês" digitado; vazio = automático. */
  reserveManual?: number;
  /** "Quanto já paguei" digitado; vazio = soma das contas marcadas ✓. */
  paidManual?: number;
  bankBalance?: number;
}
export interface FinValue {
  accountId: string;
  month: string;
  amount?: number;
  paid: boolean;
}
export interface FinSettings {
  reservePct: number;
  savedBase?: number;
  savedSince?: string;
}
export interface FinData {
  settings: FinSettings;
  accounts: FinAccount[];
  months: FinMonth[];
  values: FinValue[];
}

export const DEFAULT_SETTINGS: FinSettings = { reservePct: 10 };

// ---------------- Dinheiro ----------------

const cents = (n: number) => Math.round(n * 100) / 100;

/** "1.234,56" · "291,06" · "R$ 70" · "291.06" → número; vazio → undefined; inválido → NaN. */
export function parseMoney(text: string): number | undefined {
  let s = text.replace(/R\$|\s/gi, "").trim();
  if (!s) return undefined;
  const neg = s.startsWith("-");
  s = s.replace(/^[-+]/, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // 1.234 = mil duzentos…
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  const n = cents(Number(s));
  return neg ? -n : n;
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatBRL = (n: number) => BRL.format(cents(n) === 0 ? 0 : n).replace(/ /g, " ");
/** Para campos de texto: "291,06" (sem R$). */
export const formatInput = (n: number | undefined) => (n === undefined ? "" : cents(n).toFixed(2).replace(".", ","));

// ---------------- Meses ----------------

export const monthOf = (isoDate: string) => isoDate.slice(0, 7);
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function monthLabel(month: string, short = false): string {
  const [y, m] = month.split("-").map(Number);
  return short ? `${MONTHS[m - 1].slice(0, 3)}/${String(y).slice(2)}` : `${MONTHS[m - 1]} de ${y}`;
}

/** Dias que restam no mês, contando hoje. Mês futuro: todos; passado: 0. */
export function daysLeft(month: string, today: string): number {
  const current = monthOf(today);
  if (month < current) return 0;
  if (month > current) return daysInMonth(month);
  return daysInMonth(month) - Number(today.slice(8, 10)) + 1;
}

// ---------------- Contas do mês ----------------

/** Contas exibidas no mês: as ativas + as removidas que têm valor naquele mês (histórico). */
export function accountsForMonth(data: FinData, month: string): FinAccount[] {
  const withValue = new Set(data.values.filter((v) => v.month === month && v.amount !== undefined).map((v) => v.accountId));
  return data.accounts
    .filter((a) => !a.archived || withValue.has(a.id))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "pt-BR"));
}

export const valueOf = (data: FinData, accountId: string, month: string) => data.values.find((v) => v.accountId === accountId && v.month === month);

/** Último valor lançado ANTES deste mês (para o placeholder do campo). */
export function previousAmount(data: FinData, accountId: string, month: string): number | undefined {
  return data.values
    .filter((v) => v.accountId === accountId && v.month < month && v.amount !== undefined)
    .sort((a, b) => b.month.localeCompare(a.month))[0]?.amount;
}

export function hasData(data: FinData, month: string): boolean {
  const m = data.months.find((x) => x.month === month);
  return Boolean(
    (m && (m.income !== undefined || m.reserveManual !== undefined || m.paidManual !== undefined || m.bankBalance !== undefined)) ||
      data.values.some((v) => v.month === month && (v.amount !== undefined || v.paid)),
  );
}

// ---------------- Resumo do mês ----------------

export interface MonthSummary {
  month: string;
  income: number;
  bills: number;
  reserveIdeal: number;
  reserveAuto: number;
  reserve: number;
  reserveIsManual: boolean;
  /** Livre para gastar = renda − contas − reserva (negativo = faltam para cobrir as contas). */
  free: number;
  /** Parte da renda comprometida com contas + reserva (0–1, pode passar de 1). */
  committed: number;
  paidAuto: number;
  paid: number;
  paidIsManual: boolean;
  toPay: number;
  paidPct: number;
  bankBalance?: number;
  /** Saldo do banco − o que falta pagar (≥ 0 sobra; < 0 falta colocar). */
  bankAfterBills?: number;
}

export function summarize(data: FinData, month: string): MonthSummary {
  const m = data.months.find((x) => x.month === month) ?? { month };
  const accounts = accountsForMonth(data, month);
  const vals = accounts.map((a) => valueOf(data, a.id, month));
  const income = cents(m.income ?? 0);
  const bills = cents(vals.reduce((s, v) => s + (v?.amount ?? 0), 0));
  const reserveIdeal = cents((income * data.settings.reservePct) / 100);
  const reserveAuto = cents(Math.max(0, Math.min(reserveIdeal, income - bills)));
  const reserveIsManual = m.reserveManual !== undefined;
  const reserve = reserveIsManual ? cents(m.reserveManual!) : reserveAuto;
  const free = cents(income - bills - reserve);
  const paidAuto = cents(vals.reduce((s, v) => s + (v?.paid ? (v.amount ?? 0) : 0), 0));
  const paidIsManual = m.paidManual !== undefined;
  const paid = paidIsManual ? cents(m.paidManual!) : paidAuto;
  const toPay = cents(Math.max(0, bills - paid));
  return {
    month,
    income,
    bills,
    reserveIdeal,
    reserveAuto,
    reserve,
    reserveIsManual,
    free,
    committed: income > 0 ? (bills + reserve) / income : bills + reserve > 0 ? 1 : 0,
    paidAuto,
    paid,
    paidIsManual,
    toPay,
    paidPct: bills > 0 ? Math.min(1, paid / bills) : 0,
    bankBalance: m.bankBalance,
    bankAfterBills: m.bankBalance === undefined ? undefined : cents(m.bankBalance - toPay),
  };
}

/** "≈ R$ X por dia": livre ÷ dias restantes (só quando há livre e dias). */
export function perDay(s: MonthSummary, today: string): { days: number; value: number } | null {
  const days = daysLeft(s.month, today);
  if (days <= 0 || s.free <= 0) return null;
  return { days, value: cents(s.free / days) };
}

/** Dinheiro guardado: valor de referência + reservas de cada mês do mês de referência até este (inclusive). */
export function savedUntil(data: FinData, month: string): { total: number; base: number; reserves: number; months: number } | null {
  const { savedBase, savedSince } = data.settings;
  if (savedBase === undefined || !savedSince || month < savedSince) return null;
  let reserves = 0;
  let n = 0;
  for (let m = savedSince; m <= month; m = addMonths(m, 1)) {
    reserves += summarize(data, m).reserve;
    n++;
  }
  return { total: cents(savedBase + reserves), base: savedBase, reserves: cents(reserves), months: n };
}

/** Últimos 12 meses até `month` que têm dados (mais antigo primeiro). */
export function history(data: FinData, month: string, count = 12): MonthSummary[] {
  const out: MonthSummary[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const m = addMonths(month, -i);
    if (hasData(data, m)) out.push(summarize(data, m));
  }
  return out;
}

/** O que "Copiar valores do mês anterior" grava: renda e valor de cada conta (sem ✓, sem saldo). */
export function copyFromPrevious(data: FinData, month: string): { income?: number; values: FinValue[] } | null {
  const prev = addMonths(month, -1);
  if (!hasData(data, prev)) return null;
  const pm = data.months.find((x) => x.month === prev);
  const values = accountsForMonth(data, prev)
    .filter((a) => !a.archived)
    .map((a) => valueOf(data, a.id, prev))
    .filter((v): v is FinValue => v?.amount !== undefined)
    .map((v) => ({ accountId: v.accountId, month, amount: v.amount, paid: false }));
  return { income: pm?.income, values };
}

// ---------------- Importar da ferramenta antiga ----------------

export interface LegacyImport {
  accounts: { legacyId: string; name: string; kind: AccountKind }[];
  months: (FinMonth & { values: Record<string, number>; paidIds: string[] })[];
  settings: FinSettings;
}

const isMonth = (s: unknown): s is string => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() ? parseMoney(v) : undefined);

/** Lê o JSON do "Meu mês livre" antigo. Lança erro com mensagem em português se algo estiver errado. */
export function parseLegacy(text: string): LegacyImport {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("O texto não é um JSON válido.");
  }
  if (!raw || typeof raw !== "object") throw new Error("Formato não reconhecido.");
  const contas = Array.isArray(raw.contas) ? raw.contas : [];
  const accounts = contas.map((c: Record<string, unknown>, i: number) => {
    if (!c || typeof c.id !== "string" || typeof c.nome !== "string" || !c.nome.trim()) throw new Error(`Conta ${i + 1} sem id ou nome.`);
    const kind: AccountKind = c.tipo === "cartao" ? "cartao" : c.tipo === "fixa" ? "fixa" : "outra";
    return { legacyId: c.id, name: c.nome.trim().slice(0, 80), kind };
  });
  const ids = new Set(accounts.map((a) => a.legacyId));
  const meses = raw.meses && typeof raw.meses === "object" ? (raw.meses as Record<string, Record<string, unknown>>) : {};
  const months = Object.entries(meses).map(([month, m]) => {
    if (!isMonth(month)) throw new Error(`Mês inválido: ${month}`);
    const values: Record<string, number> = {};
    for (const [id, v] of Object.entries((m?.valores as Record<string, unknown>) ?? {})) {
      const n = num(v);
      if (!ids.has(id)) throw new Error(`O mês ${month} tem valor para uma conta que não existe (${id}).`);
      if (n !== undefined && (Number.isNaN(n) || n < 0)) throw new Error(`Valor inválido em ${month}.`);
      if (n !== undefined) values[id] = n;
    }
    const paidIds = (Array.isArray(m?.pagas) ? m.pagas : []).filter((id: unknown): id is string => typeof id === "string" && ids.has(id));
    const reserve = num(m?.guardar ?? m?.reserva);
    return { month, income: num(m?.renda), reserveManual: reserve, paidManual: num(m?.pagoManual), bankBalance: num(m?.saldoBanco), values, paidIds };
  });
  for (const m of months)
    for (const k of ["income", "reserveManual", "paidManual", "bankBalance"] as const)
      if (m[k] !== undefined && Number.isNaN(m[k])) throw new Error(`Valor inválido em ${m.month}.`);
  const g = raw.guardado as Record<string, unknown> | undefined;
  const pct = num(raw.pct);
  if (pct !== undefined && (Number.isNaN(pct) || pct < 0 || pct > 100)) throw new Error("Porcentagem da reserva deve estar entre 0 e 100.");
  const savedBase = num(g?.valor);
  const savedSince = isMonth(g?.desde) ? g.desde : undefined;
  return {
    accounts,
    months: months.sort((a, b) => a.month.localeCompare(b.month)),
    settings: { reservePct: pct ?? DEFAULT_SETTINGS.reservePct, savedBase: savedBase !== undefined && !Number.isNaN(savedBase) ? savedBase : undefined, savedSince },
  };
}

/** Dados enviados pela usuária para o ponto de partida (ferramenta "Meu mês livre" antiga). */
export const STARTING_DATA = `{"contas":[{"id":"c1","nome":"Cartão 1","tipo":"cartao"},{"id":"c2","nome":"Cartão 2","tipo":"cartao"},{"id":"f3","nome":"Internet e celular","tipo":"fixa"}],"meses":{"2026-11":{"renda":400,"valores":{"c1":291.06,"f3":70}},"2026-12":{"renda":750,"valores":{"c1":291.06},"pagoManual":200,"saldoBanco":982}},"guardado":{"valor":982,"desde":"2026-12"},"pct":25}`;

export interface ImportPlan {
  accounts: FinAccount[];
  /** Quantas contas já existiam com o mesmo nome (reaproveitadas). */
  reused: number;
  months: FinMonth[];
  values: FinValue[];
  settings: FinSettings;
  /** Meses que já tinham dados e serão substituídos. */
  overwrites: string[];
}

/**
 * Converte a importação para o formato do banco, reaproveitando contas com o mesmo nome
 * (assim dá para importar de novo, por exemplo um backup, sem duplicar contas).
 */
export function planImport(current: FinData, legacy: LegacyImport, newId: () => string): ImportPlan {
  const norm = (s: string) => s.trim().toLocaleLowerCase("pt-BR");
  const byName = new Map(current.accounts.map((a) => [norm(a.name), a]));
  let position = current.accounts.reduce((m, a) => Math.max(m, a.position + 1), 0);
  let reused = 0;
  const idMap = new Map<string, string>();
  const accounts: FinAccount[] = [];
  for (const a of legacy.accounts) {
    const existing = byName.get(norm(a.name));
    if (existing) {
      reused++;
      idMap.set(a.legacyId, existing.id);
      if (existing.archived) accounts.push({ ...existing, archived: false });
    } else {
      const acc: FinAccount = { id: newId(), name: a.name, kind: a.kind, position: position++, archived: false };
      byName.set(norm(a.name), acc);
      idMap.set(a.legacyId, acc.id);
      accounts.push(acc);
    }
  }
  const months = legacy.months.map((m): FinMonth => ({ month: m.month, income: m.income, reserveManual: m.reserveManual, paidManual: m.paidManual, bankBalance: m.bankBalance }));
  const values = legacy.months.flatMap((m) =>
    Object.entries(m.values).map(([legacyId, amount]) => ({ accountId: idMap.get(legacyId)!, month: m.month, amount, paid: m.paidIds.includes(legacyId) })),
  );
  return {
    accounts,
    reused,
    months,
    values,
    settings: legacy.settings,
    overwrites: legacy.months.map((m) => m.month).filter((m) => hasData(current, m)),
  };
}

/** Aplica um plano de importação aos dados (para a atualização otimista da tela). */
export function applyImport(data: FinData, plan: ImportPlan): FinData {
  const accIds = new Set(plan.accounts.map((a) => a.id));
  const monthSet = new Set(plan.months.map((m) => m.month));
  const valKey = (v: FinValue) => `${v.accountId}|${v.month}`;
  const valSet = new Set(plan.values.map(valKey));
  return {
    settings: plan.settings,
    accounts: [...data.accounts.filter((a) => !accIds.has(a.id)), ...plan.accounts],
    months: [...data.months.filter((m) => !monthSet.has(m.month)), ...plan.months],
    values: [...data.values.filter((v) => !valSet.has(valKey(v))), ...plan.values],
  };
}

/** Backup no mesmo formato da ferramenta antiga (pode ser importado de volta). */
export function exportLegacy(data: FinData): string {
  const meses: Record<string, Record<string, unknown>> = {};
  for (const m of [...data.months].sort((a, b) => a.month.localeCompare(b.month))) {
    meses[m.month] = { renda: m.income, guardar: m.reserveManual, pagoManual: m.paidManual, saldoBanco: m.bankBalance, valores: {}, pagas: [] };
  }
  for (const v of data.values) {
    const m = (meses[v.month] ??= { valores: {}, pagas: [] });
    if (v.amount !== undefined) (m.valores as Record<string, number>)[v.accountId] = v.amount;
    if (v.paid) (m.pagas as string[]).push(v.accountId);
  }
  return JSON.stringify(
    {
      contas: data.accounts.filter((a) => !a.archived || data.values.some((v) => v.accountId === a.id)).map((a) => ({ id: a.id, nome: a.name, tipo: a.kind })),
      meses,
      guardado: data.settings.savedBase !== undefined ? { valor: data.settings.savedBase, desde: data.settings.savedSince } : undefined,
      pct: data.settings.reservePct,
    },
    null,
    2,
  );
}
