"use client";

import { useEffect, useId, useState } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { formatInput, parseMoney } from "@/lib/financas";
import { useVida } from "@/store/vida-store";
import { fieldBase } from "../../ui/form";
import { VidaCard } from "../vida-ui";

/** Carrega as finanças ao abrir e de novo ao voltar para o app (nada fica guardado no aparelho). */
export function useFinLoad() {
  const load = useVida((s) => s.loadFin);
  useEffect(() => {
    void load();
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);
}

/** Mostra carregando / migração pendente / erro; senão renderiza os filhos. */
export function FinGate({ children }: { children: React.ReactNode }) {
  useFinLoad();
  const status = useVida((s) => s.finStatus);
  const fin = useVida((s) => s.fin);
  const error = useVida((s) => s.finError);
  if (status === "missing")
    return (
      <VidaCard>
        <p className="font-semibold">Falta criar as tabelas de Finanças</p>
        <p className="mt-1 text-sm text-muted">
          No Supabase, abra o SQL Editor, cole o arquivo <code>supabase/migrations/0004_financas.sql</code> e clique em Run. Depois volte aqui.
        </p>
      </VidaCard>
    );
  if (!fin)
    return status === "error" ? (
      <VidaCard role="alert">
        <p className="font-semibold">Não foi possível carregar</p>
        <p className="mt-1 text-sm text-muted">{error}</p>
        <button type="button" onClick={() => void useVida.getState().loadFin()} className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
          Tentar de novo
        </button>
      </VidaCard>
    ) : (
      <p className="flex items-center gap-2 py-10 text-muted" role="status">
        <Loader2 className="size-4 animate-spin" /> Carregando suas finanças…
      </p>
    );
  return (
    <>
      <FinError />
      {children}
    </>
  );
}

export function FinError() {
  const error = useVida((s) => s.finError);
  const clear = useVida((s) => s.clearFinError);
  if (!error) return null;
  return (
    <p role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[var(--vida-crise-soft)] px-4 py-3 text-sm font-medium">
      {error}
      <button type="button" onClick={clear} className="min-h-9 shrink-0 rounded-full px-3 underline">
        Fechar
      </button>
    </p>
  );
}

/**
 * Campo de valor em reais: aceita "1.234,56", "291,06", "70". Grava ao sair do campo ou com Enter.
 * Vazio = sem valor (onCommit(undefined)).
 */
export function MoneyInput({
  value,
  onCommit,
  label,
  placeholder,
  allowNegative = false,
  className,
  hideLabel = false,
  hint,
}: {
  value: number | undefined;
  onCommit: (v: number | undefined) => void;
  label: string;
  placeholder?: string;
  allowNegative?: boolean;
  className?: string;
  hideLabel?: boolean;
  hint?: React.ReactNode;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = parseMoney(draft);
    setDraft(null);
    if (Number.isNaN(n)) return setError("Valor não entendido. Use, por exemplo, 1.234,56");
    if (n !== undefined && n < 0 && !allowNegative) return setError("O valor não pode ser negativo.");
    if (n !== undefined && Math.abs(n) >= 1e10) return setError("Valor grande demais.");
    setError(null);
    if (n !== value) onCommit(n);
  };
  return (
    <div className={clsx("min-w-0", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1 block text-sm font-medium text-muted"}>
        {label}
      </label>
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">
          R$
        </span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          className={clsx(fieldBase, "w-full pl-9 text-right tabular-nums", error && "border-[var(--vida-crise)]")}
          value={draft ?? formatInput(value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-hint` : undefined}
          onFocus={(e) => {
            setDraft(formatInput(value));
            e.currentTarget.select();
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setDraft(null);
              setError(null);
              requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
            }
          }}
        />
      </div>
      {(error || hint) && (
        <p id={`${id}-hint`} className={clsx("mt-1 text-xs", error ? "font-medium text-[var(--vida-crise)]" : "text-muted")} role={error ? "alert" : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
