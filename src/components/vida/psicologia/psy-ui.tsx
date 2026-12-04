"use client";

import Link from "next/link";
import { useEffect } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { useVida } from "@/store/vida-store";
import { FinError } from "../financas/fin-ui";
import { VidaCard } from "../vida-ui";

const TABS = [
  { key: "painel", href: "/vida/psicologia", label: "Painel" },
  { key: "sessoes", href: "/vida/psicologia/sessoes", label: "Sessões" },
  { key: "orientacoes", href: "/vida/psicologia/orientacoes", label: "Orientações" },
] as const;

export function PsyTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Psicologia" className="mb-5 inline-flex rounded-full border border-line bg-surface-2 p-1">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className={clsx("inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-all sm:px-4", t.key === current ? "bg-surface text-fg shadow-soft" : "text-muted hover:text-fg")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Carrega a Psicologia (sempre do servidor; nada fica no aparelho) e trata os estados. */
export function PsyGate({ children }: { children: React.ReactNode }) {
  const load = useVida((s) => s.loadPsy);
  const status = useVida((s) => s.psyStatus);
  const data = useVida((s) => s.psy);
  const error = useVida((s) => s.finError);
  useEffect(() => {
    void load();
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  if (status === "missing")
    return (
      <VidaCard>
        <p className="font-semibold">Falta criar as tabelas de Psicologia</p>
        <p className="mt-1 text-sm text-muted">
          No Supabase, abra o SQL Editor, cole o arquivo <code>supabase/migrations/0006_psicologia.sql</code> e clique em Run. Depois volte aqui.
        </p>
      </VidaCard>
    );
  if (!data)
    return status === "error" ? (
      <VidaCard role="alert">
        <p className="font-semibold">Não foi possível carregar</p>
        <p className="mt-1 text-sm text-muted">{error}</p>
        <button type="button" onClick={() => void load()} className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
          Tentar de novo
        </button>
      </VidaCard>
    ) : (
      <p className="flex items-center gap-2 py-10 text-muted" role="status">
        <Loader2 className="size-4 animate-spin" /> Carregando…
      </p>
    );
  return (
    <>
      <FinError />
      {children}
    </>
  );
}
