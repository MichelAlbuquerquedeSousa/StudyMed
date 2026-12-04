"use client";

import { create } from "zustand";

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
export interface VidaState {
  /** Usuária dona dos dados carregados (para descartar se trocar de conta). */
  userId: string | null;
  reset: () => void;
}

const initial = { userId: null };

export const useVida = create<VidaState>()((set) => ({
  ...initial,
  reset: () => set(initial),
}));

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
