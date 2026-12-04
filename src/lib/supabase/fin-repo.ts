/**
 * Finanças no Supabase (tabelas da migração 0004, protegidas por RLS: só a dona lê e grava).
 * Valores numeric chegam como texto: convertidos aqui.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Priority, Purchase } from "../compras";
import { DEFAULT_SETTINGS, type AccountKind, type FinAccount, type FinData, type FinMonth, type FinSettings, type FinValue } from "../financas";

type SB = SupabaseClient;
const num = (v: unknown): number | undefined => (v === null || v === undefined || v === "" ? undefined : Number(v));
const nul = (v: number | undefined) => (v === undefined ? null : v);

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return res.data;
}
const missingTable = (e: { code?: string; message?: string } | null) => Boolean(e && (e.code === "PGRST205" || /schema cache|does not exist/i.test(e.message ?? "")));

/** purchases = null enquanto a migração 0005 (compras) não tiver sido rodada. */
export type FinFetch = { ready: false } | { ready: true; data: FinData; purchases: Purchase[] | null };

export async function fetchFin(sb: SB): Promise<FinFetch> {
  const [settings, accounts, months, values, purchases] = await Promise.all([
    sb.from("fin_settings").select("reserve_pct,saved_base,saved_since").maybeSingle(),
    sb.from("fin_accounts").select("id,name,kind,position,archived"),
    sb.from("fin_months").select("month,income,reserve_manual,paid_manual,bank_balance"),
    sb.from("fin_month_values").select("account_id,month,amount,paid"),
    sb.from("fin_purchases").select("id,name,price,priority,link,saved,monthly,notes,bought_on,position"),
  ]);
  if ([settings, accounts, months, values].some((r) => missingTable(r.error))) return { ready: false };
  const s = check(settings) as { reserve_pct: unknown; saved_base: unknown; saved_since: string | null } | null;
  return {
    ready: true,
    data: {
      settings: s ? { reservePct: num(s.reserve_pct) ?? DEFAULT_SETTINGS.reservePct, savedBase: num(s.saved_base), savedSince: s.saved_since ?? undefined } : { ...DEFAULT_SETTINGS },
      accounts: (check(accounts) as { id: string; name: string; kind: AccountKind; position: number; archived: boolean }[]).map((a) => ({ ...a })),
      months: (check(months) as Record<string, unknown>[]).map((m) => ({
        month: m.month as string,
        income: num(m.income),
        reserveManual: num(m.reserve_manual),
        paidManual: num(m.paid_manual),
        bankBalance: num(m.bank_balance),
      })),
      values: (check(values) as Record<string, unknown>[]).map((v) => ({ accountId: v.account_id as string, month: v.month as string, amount: num(v.amount), paid: Boolean(v.paid) })),
    },
    purchases: missingTable(purchases.error) ? null : (check(purchases) as Record<string, unknown>[]).map(purchaseFromRow),
  };
}

const settingsRow = (userId: string, s: FinSettings) => ({ user_id: userId, reserve_pct: s.reservePct, saved_base: nul(s.savedBase), saved_since: s.savedSince ?? null });
const accountRow = (userId: string, a: FinAccount) => ({ id: a.id, user_id: userId, name: a.name, kind: a.kind, position: a.position, archived: a.archived });
const monthRow = (userId: string, m: FinMonth) => ({
  user_id: userId,
  month: m.month,
  income: nul(m.income),
  reserve_manual: nul(m.reserveManual),
  paid_manual: nul(m.paidManual),
  bank_balance: nul(m.bankBalance),
});
const valueRow = (userId: string, v: FinValue) => ({ user_id: userId, account_id: v.accountId, month: v.month, amount: nul(v.amount), paid: v.paid });

export async function saveSettings(sb: SB, userId: string, s: FinSettings) {
  check(await sb.from("fin_settings").upsert(settingsRow(userId, s)));
}
export async function saveAccounts(sb: SB, userId: string, list: FinAccount[]) {
  if (list.length) check(await sb.from("fin_accounts").upsert(list.map((a) => accountRow(userId, a))));
}
export async function deleteAccount(sb: SB, id: string) {
  check(await sb.from("fin_accounts").delete().eq("id", id));
}
export async function saveMonths(sb: SB, userId: string, list: FinMonth[]) {
  if (list.length) check(await sb.from("fin_months").upsert(list.map((m) => monthRow(userId, m)), { onConflict: "user_id,month" }));
}
export async function saveValues(sb: SB, userId: string, list: FinValue[]) {
  if (list.length) check(await sb.from("fin_month_values").upsert(list.map((v) => valueRow(userId, v)), { onConflict: "account_id,month" }));
}

// ---------------- Planejamento de compras ----------------

const purchaseFromRow = (r: Record<string, unknown>): Purchase => ({
  id: r.id as string,
  name: r.name as string,
  price: num(r.price) ?? 0,
  priority: r.priority as Priority,
  link: (r.link as string | null) ?? undefined,
  saved: num(r.saved) ?? 0,
  monthly: num(r.monthly),
  notes: (r.notes as string | null) ?? undefined,
  boughtOn: (r.bought_on as string | null) ?? undefined,
  position: Number(r.position ?? 0),
});
const purchaseRow = (userId: string, p: Purchase) => ({
  id: p.id,
  user_id: userId,
  name: p.name,
  price: p.price,
  priority: p.priority,
  link: p.link ?? null,
  saved: p.saved,
  monthly: nul(p.monthly),
  notes: p.notes ?? null,
  bought_on: p.boughtOn ?? null,
  position: p.position,
});

export async function savePurchase(sb: SB, userId: string, p: Purchase) {
  check(await sb.from("fin_purchases").upsert(purchaseRow(userId, p)));
}
export async function deletePurchase(sb: SB, id: string) {
  check(await sb.from("fin_purchases").delete().eq("id", id));
}
