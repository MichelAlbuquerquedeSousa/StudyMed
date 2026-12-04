"use client";

import { useEffect } from "react";
import Link from "next/link";
import clsx from "clsx";
import { HeartHandshake, Loader2, Phone } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { useVida } from "@/store/vida-store";
import { FinError } from "../financas/fin-ui";
import { VidaCard } from "../vida-ui";
import { VidaTabs } from "../vida-tabs";

const EMO_TABS = [
  { key: "registrar", href: "/vida/emocional", label: "Registrar" },
  { key: "historico", href: "/vida/emocional/historico", label: "Histórico" },
  { key: "padroes", href: "/vida/emocional/padroes", label: "Padrões" },
];
export const EmoTabs = ({ current }: { current: string }) => <VidaTabs label="Emocional" tabs={EMO_TABS} current={current} />;

/** Carrega os registros (sempre do servidor; nada fica no aparelho) e trata os estados. */
export function EmoGate({ children }: { children: React.ReactNode }) {
  const load = useVida((s) => s.loadEmo);
  const status = useVida((s) => s.emoStatus);
  const data = useVida((s) => s.emo);
  const error = useVida((s) => s.finError);
  useEffect(() => {
    void load();
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);
  if (status === "missing") return <MissingTables />;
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

export function MissingTables() {
  return (
    <VidaCard>
      <p className="font-semibold">Falta criar as tabelas do Emocional e do Plano de crise</p>
      <p className="mt-1 text-sm text-muted">
        No Supabase, abra o SQL Editor, cole o arquivo <code>supabase/migrations/0008_emocional.sql</code> e clique em Run. Depois volte aqui.
      </p>
    </VidaCard>
  );
}

/** Atalho tranquilo para o plano de crise e o CVV (sem alarme, sem diagnóstico). */
export function SupportNote() {
  return (
    <div className="rounded-2xl bg-[var(--sec-soft)] p-4" style={sectionVar("crise")} role="note">
      <p className="flex items-start gap-2 font-medium">
        <HeartHandshake className="mt-0.5 size-5 shrink-0 sec-text" />
        Parece que hoje está pesado. Se ajudar, seu plano está aqui — e o CVV escuta a qualquer hora.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/vida/crise" className="inline-flex min-h-11 items-center rounded-full bg-surface px-4 text-sm font-semibold">
          Abrir meu Plano de crise
        </Link>
        <a href="tel:188" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-semibold">
          <Phone className="size-4" /> Ligar para o CVV (188)
        </a>
      </div>
    </div>
  );
}

/** Escala de toque único (rádio); tocar de novo no valor marcado desmarca. */
export function Scale({
  label,
  value,
  onChange,
  options,
  compact,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  options: { value: number; label: string }[];
  compact?: boolean;
}) {
  return (
    <div className={clsx(compact ? "grid gap-1" : "flex flex-wrap gap-1.5")} style={compact ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={compact ? `${label}: ${o.label}` : undefined}
          onClick={() => onChange(value === o.value ? undefined : o.value)}
          className={clsx(
            "min-h-11 rounded-full border text-sm font-medium tabular-nums",
            compact ? "px-0" : "px-3.5",
            value === o.value ? "border-transparent bg-[var(--sec)] text-[var(--surface)]" : "border-line hover:bg-surface-2",
          )}
        >
          {compact ? o.value : o.label}
        </button>
      ))}
    </div>
  );
}
