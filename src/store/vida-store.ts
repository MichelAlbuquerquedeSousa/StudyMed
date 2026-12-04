"use client";

import { create } from "zustand";
import { applyImport, copyFromPrevious, type AccountKind, type FinAccount, type FinData, type FinMonth, type FinSettings, type FinValue, type ImportPlan } from "@/lib/financas";
import type { Purchase } from "@/lib/compras";
import type { GuidanceStatus, PsyData, PsyGuidance, PsyPoint, PsySession, PsyTheme } from "@/lib/psicologia";
import { supabase } from "@/lib/supabase/client";
import * as psy from "@/lib/supabase/psy-repo";
import * as health from "@/lib/supabase/health-repo";
import type { Goal, GoalMetric, HealthData } from "@/lib/saude";
import { todayInTZ } from "@/lib/time";
import * as fin from "@/lib/supabase/fin-repo";
import * as emoRepo from "@/lib/supabase/emo-repo";
import type { Checkin, CrisisPlan } from "@/lib/emocional";

/**
 * Estado da área VIDA (finanças, psicologia, saúde, emocional).
 *
 * SEGURANÇA: ao contrário da área Estudos, este estado NÃO usa `persist`:
 * nada é gravado no localStorage/IndexedDB nem no cache offline. Os dados vêm sempre do
 * Supabase (protegidos por RLS) e somem ao fechar o app ou sair da conta.
 * Única exceção, aprovada pela usuária: o Plano de crise (ver crisisCache) para abrir sem internet.
 *
 * Registros emocionais seguem a mesma regra: nunca vão para o aparelho.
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

  // ---------- Psicologia ----------
  psy: PsyData | null;
  psyStatus: FinStatus;
  loadPsy: () => Promise<void>;
  /** Cria o tema (ou devolve o existente com o mesmo nome) e retorna o id. */
  ensureTheme: (name: string) => string | null;
  updateTheme: (id: string, patch: Partial<Pick<PsyTheme, "name" | "archived">>) => void;
  saveSession: (s: Omit<PsySession, "id"> & { id?: string }, broughtPointIds?: string[]) => void;
  deleteSession: (id: string) => void;
  addPoint: (body: string) => void;
  setPointBrought: (id: string, broughtOn: string | undefined) => void;
  deletePoint: (id: string) => void;
  saveGuidance: (g: Omit<PsyGuidance, "id" | "statusOn" | "givenOn"> & { id?: string; givenOn?: string }) => void;
  setGuidanceStatus: (id: string, status: GuidanceStatus) => void;
  deleteGuidance: (id: string) => void;

  // ---------- Saúde ----------
  health: HealthData | null;
  healthStatus: FinStatus;
  loadHealth: () => Promise<void>;
  /** Cria (sem id) ou atualiza um registro de bioimpedância, pilates, remédio ou consulta. */
  saveHealth: <K extends health.HealthKind>(kind: K, item: Omit<HealthData[K][number], "id"> & { id?: string }) => void;
  deleteHealth: (kind: health.HealthKind, id: string) => void;
  setGoal: (metric: GoalMetric, goal: Omit<Goal, "metric"> | null) => void;

  // ---------- Emocional ----------
  emo: Checkin[] | null;
  emoStatus: FinStatus;
  loadEmo: () => Promise<void>;
  /** Cria (sem id) ou atualiza um registro; devolve o registro salvo. */
  saveCheckin: (c: Omit<Checkin, "id"> & { id?: string }) => Checkin | null;
  deleteCheckin: (id: string) => void;

  // ---------- Plano de crise ----------
  crisis: CrisisPlan | null;
  crisisStatus: FinStatus;
  loadCrisis: () => Promise<void>;
  savePlan: (p: CrisisPlan) => void;
}

const initial = { userId: null, fin: null, finStatus: "idle" as FinStatus, finError: null, finPending: 0, purchases: null as Purchase[] | null, psy: null as PsyData | null, psyStatus: "idle" as FinStatus, health: null as HealthData | null, healthStatus: "idle" as FinStatus, emo: null as Checkin[] | null, emoStatus: "idle" as FinStatus, crisis: null as CrisisPlan | null, crisisStatus: "idle" as FinStatus };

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
    const { fin: before, purchases: beforeP, psy: beforePsy, health: beforeH, emo: beforeE, crisis: beforeC } = get();
    if (!get().userId) return;
    set((s) => ({ ...optimistic, finPending: s.finPending + 1, finError: null }));
    remote()
      .catch((e: Error) => {
        set({ fin: before, purchases: beforeP, psy: beforePsy, health: beforeH, emo: beforeE, crisis: beforeC, finError: finErrorText(e.message) });
        reloadQueued = true;
      })
      .finally(() => {
        set((s) => ({ finPending: s.finPending - 1 }));
        if (get().finPending === 0 && reloadQueued) {
          reloadQueued = false;
          if (get().fin) void get().loadFin();
          if (get().psy) void get().loadPsy();
          if (get().health) void get().loadHealth();
          if (get().emo) void get().loadEmo();
          if (get().crisis) void get().loadCrisis();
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

  const psyMut = (next: (d: PsyData) => PsyData, remote: () => Promise<unknown>) => {
    const d = get().psy;
    if (d) run({ psy: next(d) }, remote);
  };
  const upsertIn = <T extends { id: string }>(list: T[], items: T[]) => [...list.filter((x) => !items.some((i) => i.id === x.id)), ...items];

  return {
    ...initial,
    reset: () => set(initial),

    loadHealth: async () => {
      const sb = supabase();
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return set({ ...initial });
      if (get().userId !== user.id) set({ ...initial, userId: user.id });
      if (get().finPending > 0) {
        reloadQueued = true;
        return;
      }
      if (!get().health) set({ healthStatus: "loading" });
      try {
        const res = await health.fetchHealth(sb);
        if (get().finPending > 0) {
          reloadQueued = true;
          return;
        }
        set(res ? { health: res, healthStatus: "ready" } : { health: null, healthStatus: "missing" });
      } catch (e) {
        set({ healthStatus: get().health ? "ready" : "error", finError: finErrorText((e as Error).message) });
      }
    },
    saveHealth: (kind, data) => {
      const d = get().health;
      if (!d) return;
      const list = d[kind] as { id: string; position?: number }[];
      const old = data.id ? list.find((x) => x.id === data.id) : undefined;
      const item = { ...data, id: old?.id ?? crypto.randomUUID() } as HealthData[typeof kind][number];
      if (kind === "meds" && !old) (item as { position: number }).position = list.reduce((m, x) => Math.max(m, (x.position ?? 0) + 1), 0);
      run({ health: { ...d, [kind]: upsertIn(list as { id: string }[], [item as { id: string }]) } }, () => health.saveItem(supabase(), uid(), kind, item));
    },
    deleteHealth: (kind, id) => {
      const d = get().health;
      if (!d) return;
      run({ health: { ...d, [kind]: (d[kind] as { id: string }[]).filter((x) => x.id !== id) } }, () => health.deleteItem(supabase(), kind, id));
    },
    setGoal: (metric, goal) => {
      const d = get().health;
      if (!d) return;
      const others = d.goals.filter((g) => g.metric !== metric);
      if (!goal) return run({ health: { ...d, goals: others } }, () => health.deleteGoal(supabase(), metric));
      const g = { ...goal, metric };
      run({ health: { ...d, goals: [...others, g] } }, () => health.saveGoal(supabase(), uid(), g));
    },

    loadEmo: async () => {
      const sb = supabase();
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return set({ ...initial });
      if (get().userId !== user.id) set({ ...initial, userId: user.id });
      if (get().finPending > 0) {
        reloadQueued = true;
        return;
      }
      if (!get().emo) set({ emoStatus: "loading" });
      try {
        const res = await emoRepo.fetchCheckins(sb);
        if (get().finPending > 0) {
          reloadQueued = true;
          return;
        }
        set(res ? { emo: res, emoStatus: "ready" } : { emo: null, emoStatus: "missing" });
      } catch (e) {
        set({ emoStatus: get().emo ? "ready" : "error", finError: finErrorText((e as Error).message) });
      }
    },
    saveCheckin: (data) => {
      const list = get().emo;
      if (!list) return null;
      const old = data.id ? list.find((x) => x.id === data.id) : undefined;
      const c: Checkin = { ...data, id: old?.id ?? crypto.randomUUID(), emotions: [...new Set(data.emotions)] };
      run({ emo: upsertIn(list, [c]) }, () => emoRepo.saveCheckin(supabase(), uid(), c));
      return c;
    },
    deleteCheckin: (id) => {
      const list = get().emo;
      if (list) run({ emo: list.filter((x) => x.id !== id) }, () => emoRepo.deleteCheckin(supabase(), id));
    },

    loadCrisis: async () => {
      const sb = supabase();
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return set({ ...initial });
      if (get().userId !== user.id) set({ ...initial, userId: user.id });
      if (get().finPending > 0) {
        reloadQueued = true;
        return;
      }
      if (!get().crisis) set({ crisisStatus: "loading" });
      try {
        const res = await emoRepo.fetchPlan(sb);
        if (get().finPending > 0) {
          reloadQueued = true;
          return;
        }
        if (res) crisisCache.write({ userId: user.id, plan: res } satisfies CrisisCopy);
        set(res ? { crisis: res, crisisStatus: "ready" } : { crisis: null, crisisStatus: "missing" });
      } catch {
        // sem internet: a tela usa a cópia do aparelho (crisisCache), sem mostrar erro de gravação
        set({ crisisStatus: get().crisis ? "ready" : "error" });
      }
    },
    savePlan: (plan) => {
      if (!get().crisis) return;
      const userId = uid();
      run({ crisis: plan }, async () => {
        const updatedAt = (await emoRepo.savePlan(supabase(), userId, plan)) ?? new Date().toISOString();
        const saved = { ...plan, updatedAt };
        if (get().userId === userId) {
          set({ crisis: saved });
          crisisCache.write({ userId, plan: saved } satisfies CrisisCopy);
        }
      });
    },

    loadPsy: async () => {
      const sb = supabase();
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return set({ ...initial });
      if (get().userId !== user.id) set({ ...initial, userId: user.id });
      if (get().finPending > 0) {
        reloadQueued = true;
        return;
      }
      if (!get().psy) set({ psyStatus: "loading" });
      try {
        const res = await psy.fetchPsy(sb);
        if (get().finPending > 0) {
          reloadQueued = true;
          return;
        }
        set(res ? { psy: res, psyStatus: "ready" } : { psy: null, psyStatus: "missing" });
      } catch (e) {
        set({ psyStatus: get().psy ? "ready" : "error", finError: finErrorText((e as Error).message) });
      }
    },
    ensureTheme: (name) => {
      const d = get().psy;
      const clean = name.trim().replace(/\s+/g, " ").slice(0, 60);
      if (!d || !clean) return null;
      const found = d.themes.find((t) => t.name.toLocaleLowerCase("pt-BR") === clean.toLocaleLowerCase("pt-BR"));
      if (found) {
        if (found.archived) get().updateTheme(found.id, { archived: false });
        return found.id;
      }
      const t: PsyTheme = { id: crypto.randomUUID(), name: clean, archived: false };
      psyMut((x) => ({ ...x, themes: [...x.themes, t] }), () => psy.saveThemes(supabase(), uid(), [t]));
      return t.id;
    },
    updateTheme: (id, patch) => {
      const t = get().psy?.themes.find((x) => x.id === id);
      if (!t) return;
      const next = { ...t, ...patch, name: (patch.name ?? t.name).trim().replace(/\s+/g, " ").slice(0, 60) || t.name };
      psyMut((x) => ({ ...x, themes: upsertIn(x.themes, [next]) }), () => psy.saveThemes(supabase(), uid(), [next]));
    },
    saveSession: (data, broughtPointIds = []) => {
      const d = get().psy;
      if (!d) return;
      const old = data.id ? d.sessions.find((s) => s.id === data.id) : undefined;
      const s: PsySession = { ...data, id: old?.id ?? crypto.randomUUID(), themeIds: [...new Set(data.themeIds)] };
      const points = d.points.filter((p) => broughtPointIds.includes(p.id)).map((p) => ({ ...p, broughtOn: s.date }));
      psyMut(
        (x) => ({ ...x, sessions: upsertIn(x.sessions, [s]), points: upsertIn(x.points, points) }),
        async () => {
          await psy.saveSession(supabase(), uid(), s, old?.themeIds ?? []);
          await psy.savePoints(supabase(), uid(), points);
        },
      );
    },
    deleteSession: (id) => psyMut((x) => ({ ...x, sessions: x.sessions.filter((s) => s.id !== id) }), () => psy.deleteSession(supabase(), id)),
    addPoint: (body) => {
      const text = body.trim().slice(0, 1000);
      if (!text) return;
      const p: PsyPoint = { id: crypto.randomUUID(), body: text, createdOn: todayInTZ() };
      psyMut((x) => ({ ...x, points: [...x.points, p] }), () => psy.savePoints(supabase(), uid(), [p]));
    },
    setPointBrought: (id, broughtOn) => {
      const p = get().psy?.points.find((x) => x.id === id);
      if (!p) return;
      const next = { ...p, broughtOn };
      psyMut((x) => ({ ...x, points: upsertIn(x.points, [next]) }), () => psy.savePoints(supabase(), uid(), [next]));
    },
    deletePoint: (id) => psyMut((x) => ({ ...x, points: x.points.filter((p) => p.id !== id) }), () => psy.deletePoint(supabase(), id)),
    saveGuidance: (data) => {
      const d = get().psy;
      if (!d) return;
      const old = data.id ? d.guidance.find((g) => g.id === data.id) : undefined;
      const today = todayInTZ();
      const g: PsyGuidance = {
        ...data,
        id: old?.id ?? crypto.randomUUID(),
        body: data.body.trim().slice(0, 1000),
        givenOn: data.givenOn ?? old?.givenOn ?? today,
        statusOn: old && old.status === data.status ? old.statusOn : today,
      };
      psyMut((x) => ({ ...x, guidance: upsertIn(x.guidance, [g]) }), () => psy.saveGuidance(supabase(), uid(), g));
    },
    setGuidanceStatus: (id, status) => {
      const g = get().psy?.guidance.find((x) => x.id === id);
      if (g && g.status !== status) get().saveGuidance({ ...g, status });
    },
    deleteGuidance: (id) => psyMut((x) => ({ ...x, guidance: x.guidance.filter((g) => g.id !== id) }), () => psy.deleteGuidance(supabase(), id)),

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
export interface CrisisCopy {
  userId: string;
  plan: CrisisPlan;
}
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
