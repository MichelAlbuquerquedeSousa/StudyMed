"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useVida } from "@/store/vida-store";
import { FinError } from "../financas/fin-ui";
import { VidaCard } from "../vida-ui";
import { VidaTabs } from "../vida-tabs";

export const SAUDE_TABS = [
  { key: "resumo", href: "/vida/saude", label: "Resumo" },
  { key: "bio", href: "/vida/saude/bioimpedancia", label: "Bioimpedância" },
  { key: "pilates", href: "/vida/saude/pilates", label: "Pilates" },
  { key: "cuidados", href: "/vida/saude/cuidados", label: "Remédios e consultas" },
];
export const SaudeTabs = ({ current }: { current: string }) => <VidaTabs label="Saúde" tabs={SAUDE_TABS} current={current} />;

/** Carrega a Saúde (sempre do servidor; nada fica no aparelho) e trata os estados. */
export function HealthGate({ children }: { children: React.ReactNode }) {
  const load = useVida((s) => s.loadHealth);
  const status = useVida((s) => s.healthStatus);
  const data = useVida((s) => s.health);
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
        <p className="font-semibold">Falta criar as tabelas de Saúde</p>
        <p className="mt-1 text-sm text-muted">
          No Supabase, abra o SQL Editor, cole o arquivo <code>supabase/migrations/0007_saude.sql</code> e clique em Run. Depois volte aqui.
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

/** Número decimal digitado com vírgula ("62,4"). Vazio → undefined; inválido → NaN. */
export function parseDecimal(text: string): number | undefined {
  const t = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!t) return undefined;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
export const decimalText = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/**
 * Gráfico de linha simples de uma série (traço de 2px, pontos de 8px), com linha de meta tracejada
 * opcional e dica ao passar o mouse/tocar/focar em cada ponto. Sem legenda (série única: o título nomeia).
 */
export function LineChart({
  points,
  format,
  formatDate,
  goal,
  label,
}: {
  points: { date: string; value: number }[];
  format: (v: number) => string;
  formatDate: (d: string) => string;
  goal?: { value: number; label: string };
  label: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const H = 200;
  const pad = { l: 8, r: 8, t: 16, b: 28 };
  const vals = [...points.map((p) => p.value), ...(goal ? [goal.value] : [])];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (lo === hi) [lo, hi] = [lo - 1, hi + 1];
  const span = hi - lo;
  lo -= span * 0.12;
  hi += span * 0.12;
  const iw = Math.max(1, width - pad.l - pad.r);
  const x = (i: number) => pad.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const a = active !== null ? points[active] : null;
  const labelIdx = new Set(points.length <= 6 ? points.map((_, i) => i) : [0, Math.floor((points.length - 1) / 2), points.length - 1]);

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label={label} className="block overflow-visible">
          {goal && (
            <g>
              <line x1={pad.l} x2={width - pad.r} y1={y(goal.value)} y2={y(goal.value)} stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="5 5" />
              <text x={width - pad.r} y={y(goal.value) - 6} textAnchor="end" fontSize={12} fill="var(--muted)">
                {goal.label}
              </text>
            </g>
          )}
          <line x1={pad.l} x2={width - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--border)" />
          {points.length > 1 && <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--sec)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
          {points.map((p, i) => (
            <g key={p.date + i}>
              <circle cx={x(i)} cy={y(p.value)} r={active === i ? 6 : 4} fill="var(--sec)" stroke="var(--surface)" strokeWidth={2} />
              <circle
                cx={x(i)}
                cy={y(p.value)}
                r={16}
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={`${formatDate(p.date)}: ${format(p.value)}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
                className="cursor-pointer outline-none"
              />
              {labelIdx.has(i) && (
                <text x={x(i)} y={H - 8} textAnchor={i === 0 && points.length > 1 ? "start" : i === points.length - 1 && points.length > 1 ? "end" : "middle"} fontSize={12} fill="var(--muted)">
                  {formatDate(p.date)}
                </text>
              )}
            </g>
          ))}
        </svg>
      )}
      {a && active !== null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs whitespace-nowrap shadow-[var(--shadow)]"
          style={{ left: Math.min(Math.max(x(active), 60), width - 60), top: y(a.value) - 10 }}
          role="status"
        >
          <span className="block text-muted">{formatDate(a.date)}</span>
          <span className="block font-semibold tabular-nums">{format(a.value)}</span>
        </div>
      )}
    </div>
  );
}
