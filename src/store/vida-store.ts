"use client";

import { create } from "zustand";
import { applyImport, copyFromPrevious, type AccountKind, type FinAccount, type FinData, type FinMonth, type FinSettings, type FinValue, type ImportPlan } from "@/lib/financas";
import type { Purchase } from "@/lib/compras";
import { supabase } from "@/lib/supabase/client";
import * as fin from "@/lib/supabase/fin-repo";

/**
 * Estado da área VIDA (finanças, psicologia, saúde, emocional).
 *
 * SEGURANÇA: ao contrário da área Estudos, este estado NÃO usa `persist`:
 * nada é gravado no localStorage/IndexedDB nem no cache offline. Os dados vêm sempre do
 * Supabase (protegidos por RLS) e somem ao fechar o app ou sair da conta.
 * Única exceção, aprovada pela usuária: o Plano de crise (ver crisisCache) para abrir sem internet.
 *
 * As seções acrescentam seus dados aqui nas etapas seguintes.
 */
export type FinStatus = "idle" | "loading" | "ready" | "missing" | "error";
type MonthField = Exclude<keyof FinMonth, "month">;

export interface VidaState {
  /** Usuária dona dos dados carregados (para descartar se trocar de conta). */
  userId: string | null;
  reset: () => void;

  // ---------- Finanças ----------
  fin: FinData | null;
  finStatus: FinStatus;
  finError: string | null;
  finPending: number;
  loadFin: () => Promise<void>;
  clearFinError: () => void;
  setMonthField: (month: string, field: MonthField, value: number | undefined) => void;
  setAmount: (accountId: string, month: string, amount: number | undefined) => void;
  togglePaid: (accountId: string, month: string) => void;
  copyPrevious: (month: string) => void;
  saveFinSettings: (patch: Partial<FinSettings>) => void;
  addAccount: (name: string, kind: AccountKind) => void;
  updateAccount: (id: string, patch: Partial<Pick<FinAccount, "name" | "kind" | "archived">>) => void;
  moveAccount: (id: string, dir: -1 | 1) => void;
  /** Remove: se a conta tem valores lançados, só arquiva (o histórico continua); senão apaga. */
  removeAccount: (id: string) => void;
  runImport: (plan: ImportPlan) => Promise<boolean>;

  // ---------- Planejamento de compras ----------
  /** null = migração 0005 ainda não rodada. */
  purchases: Purchase[] | null;
  savePurchase: (p: Omit<Purchase, "id" | "position"> & { id?: string }) => void;
  deletePurchase: (id: string) => void;
}

const initial = { userId: null, fin: null, finStatus: "idle" as FinStatus, finError: null, finPending: 0, purchases: null as Purchase[] | null };

function finErrorText(message: string): string {
  if (/fetch|network|Failed to fetch|NetworkError|Load failed/i.test(message)) return "Sem conexão. A alteração não foi salva.";
  if (/JWT|token|session|not authenticated/i.test(message)) return "Sua sessão expirou. Entre novamente.";
  if (/row-level security|permission denied/i.test(message)) return "Sem permissão para salvar esta alteração.";
  if (/check constraint|violates/i.test(message)) return "Valor não aceito. Confira o que foi digitado.";
  return `Não foi possível salvar: ${message}`;
}

let reloadQueued = false;

export const useVida = create<VidaState>()((set, get) => {
  const uid = () => get().userId!;
  /** Mostra a mudança na hora e grava; se falhar, desfaz, avisa e recarrega do servidor. */
  const run = (optimistic: Partial<VidaState>, remote: () => Promise<unknown>) => {
    const { fin: before, purchases: beforeP } = get();
    if (!before || !get().userId) return;
    set((s) => ({ ...optimistic, finPending: s.finPending + 1, finError: null }));
    remote()
      .catch((e: Error) => {
        set({ fin: before, purchases: beforeP, finError: finErrorText(e.message) });
        reloadQueued = true;
      })
      .finally(() => {
        set((s) => ({ finPending: s.finPending - 1 }));
        if (get().finPending === 0 && reloadQueued) {
          reloadQueued = false;
          void get().loadFin();
        }
      });
  };
  const mutate = (next: (d: FinData) => FinData, remote: () => Promise<unknown>) => {
    const d = get().fin;
    if (d) run({ fin: next(d) }, remote);
  };
  const monthOf = (d: FinData, month: string): FinMonth => d.months.find((m) => m.month === month) ?? { month };
  const withMonth = (d: FinData, m: FinMonth): FinData => ({ ...d, months: [...d.months.filter((x) => x.month !== m.month), m] });
  const valueOf = (d: FinData, accountId: string, month: string): FinValue => d.values.find((v) => v.accountId === accountId && v.month === month) ?? { accountId, month, paid: false };
  const withValues = (d: FinData, list: FinValue[]): FinData => {
    const keys = new Set(list.map((v) => `${v.accountId}|${v.month}`));
    return { ...d, values: [...d.values.filter((v) => !keys.has(`${v.accountId}|${v.month}`)), ...list] };
  };
  const withAccounts = (d: FinData, list: FinAccount[]): FinData => {
    const ids = new Set(list.map((a) => a.id));
    return { ...d, accounts: [...d.accounts.filter((a) => !ids.has(a.id)), ...list] };
  };

  return {
    ...initial,
    reset: () => set(initial),

    loadFin: async () => {
      const sb = supabase();
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return set({ ...initial });
      if (get().userId !== user.id) set({ ...initial, userId: user.id });
      if (get().finPending > 0) {
        reloadQueued = true;
        return;
      }
      if (!get().fin) set({ finStatus: "loading" });
      try {
        const res = await fin.fetchFin(sb);
        if (get().finPending > 0) {
          reloadQueued = true;
          return;
        }
        set(res.ready ? { fin: res.data, purchases: res.purchases, finStatus: "ready" } : { fin: null, purchases: null, finStatus: "missing" });
      } catch (e) {
        set({ finStatus: get().fin ? "ready" : "error", finError: finErrorText((e as Error).message) });
      }
    },
    clearFinError: () => set({ finError: null }),

    setMonthField: (month, field, value) => {
      const m = { ...monthOf(get().fin!, month), [field]: value };
      mutate((d) => withMonth(d, m), () => fin.saveMonths(supabase(), uid(), [m]));
    },
    setAmount: (accountId, month, amount) => {
      const v = { ...valueOf(get().fin!, accountId, month), amount };
      mutate((d) => withValues(d, [v]), () => fin.saveValues(supabase(), uid(), [v]));
    },
    togglePaid: (accountId, month) => {
      const cur = valueOf(get().fin!, accountId, month);
      const v = { ...cur, paid: !cur.paid };
      mutate((d) => withValues(d, [v]), () => fin.saveValues(supabase(), uid(), [v]));
    },
    copyPrevious: (month) => {
      const d0 = get().fin!;
      const c = copyFromPrevious(d0, month);
      if (!c) return;
      const m = { ...monthOf(d0, month), income: c.income };
      mutate(
        (d) => withValues(withMonth(d, m), c.values),
        async () => {
          await fin.saveMonths(supabase(), uid(), [m]);
          await fin.saveValues(supabase(), uid(), c.values);
        },
      );
    },
    saveFinSettings: (patch) => {
      const s = { ...get().fin!.settings, ...patch };
      mutate((d) => ({ ...d, settings: s }), () => fin.saveSettings(supabase(), uid(), s));
    },
    addAccount: (name, kind) => {
      const d0 = get().fin!;
      const a: FinAccount = { id: crypto.randomUUID(), name: name.trim().slice(0, 80), kind, position: d0.accounts.reduce((m, x) => Math.max(m, x.position + 1), 0), archived: false };
      mutate((d) => withAccounts(d, [a]), () => fin.saveAccounts(supabase(), uid(), [a]));
    },
    updateAccount: (id, patch) => {
      const a = get().fin!.accounts.find((x) => x.id === id);
      if (!a) return;
      const next = { ...a, ...patch, name: (patch.name ?? a.name).trim().slice(0, 80) || a.name };
      mutate((d) => withAccounts(d, [next]), () => fin.saveAccounts(supabase(), uid(), [next]));
    },
    moveAccount: (id, dir) => {
      const list = get()
        .fin!.accounts.filter((a) => !a.archived)
        .sort((a, b) => a.position - b.position);
      const i = list.findIndex((a) => a.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return;
      const swapped = [...list];
      [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
      const changed = swapped.map((a, k) => ({ ...a, position: k }));
      mutate((d) => withAccounts(d, changed), () => fin.saveAccounts(supabase(), uid(), changed));
    },
    removeAccount: (id) => {
      const d0 = get().fin!;
      const a = d0.accounts.find((x) => x.id === id);
      if (!a) return;
      if (d0.values.some((v) => v.accountId === id && (v.amount !== undefined || v.paid))) {
        const next = { ...a, archived: true };
        mutate((d) => withAccounts(d, [next]), () => fin.saveAccounts(supabase(), uid(), [next]));
      } else {
        mutate(
          (d) => ({ ...d, accounts: d.accounts.filter((x) => x.id !== id), values: d.values.filter((v) => v.accountId !== id) }),
          () => fin.deleteAccount(supabase(), id),
        );
      }
    },
    runImport: async (plan) => {
      const before = get().fin;
      if (!before || !get().userId) return false;
      set((s) => ({ fin: applyImport(before, plan), finPending: s.finPending + 1, finError: null }));
      const sb = supabase();
      try {
        await fin.saveAccounts(sb, uid(), plan.accounts);
        await fin.saveMonths(sb, uid(), plan.months);
        await fin.saveValues(sb, uid(), plan.values);
        await fin.saveSettings(sb, uid(), plan.settings);
        return true;
      } catch (e) {
        set({ finError: finErrorText((e as Error).message) });
        return false;
      } finally {
        set((s) => ({ finPending: s.finPending - 1 }));
        void get().loadFin(); // confere com o servidor (inclusive se parte já tiver sido gravada)
      }
    },

    savePurchase: (data) => {
      const list = get().purchases;
      if (!list) return;
      const old = data.id ? list.find((p) => p.id === data.id) : undefined;
      const p: Purchase = { ...data, id: old?.id ?? crypto.randomUUID(), position: old?.position ?? list.reduce((m, x) => Math.max(m, x.position + 1), 0) };
      run({ purchases: [...list.filter((x) => x.id !== p.id), p] }, () => fin.savePurchase(supabase(), uid(), p));
    },
    deletePurchase: (id) => {
      const list = get().purchases;
      if (!list) return;
      run({ purchases: list.filter((x) => x.id !== id) }, () => fin.deletePurchase(supabase(), id));
    },
  };
});

/** Cópia local SOMENTE do Plano de crise (abre sem internet). Apagada ao sair da conta. */
export const CRISIS_KEY = "studymed-plano-crise-v1";
export const crisisCache = {
  read<T>(): T | null {
    try {
      return JSON.parse(localStorage.getItem(CRISIS_KEY) ?? "null") as T | null;
    } catch {
      return null;
    }
  },
  write(value: unknown) {
    try {
      localStorage.setItem(CRISIS_KEY, JSON.stringify(value));
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(CRISIS_KEY);
    } catch {}
  },
};

/** Ao sair da conta: limpa tudo da Vida que estiver na memória e a cópia do plano de crise. */
export function clearVida() {
  useVida.getState().reset();
  crisisCache.clear();
}
