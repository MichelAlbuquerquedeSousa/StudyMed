"use client";

import { useState } from "react";
import clsx from "clsx";
import { formatGrade } from "@/lib/grades";
import { formatShortDate } from "@/lib/time";

/**
 * Gráficos do Desempenho: uma série, uma cor de dado (--chart-data, validada nos dois temas),
 * escala fixa 0–10, linha de referência da média de aprovação, dica ao passar/focar.
 */

export interface BarDatum {
  key: string;
  label: string;
  value: number | null;
  /** Texto extra da dica (ex.: "média parcial · 4,7 de 10 pontos"). */
  detail?: string;
  href?: string;
}

/** Barras horizontais 0–10 (nome à esquerda, valor à direita). */
export function BarList({ data, reference, referenceLabel, label }: { data: BarDatum[]; reference?: number; referenceLabel?: string; label: string }) {
  const [hover, setHover] = useState<string | null>(null);
  return (
    <figure aria-label={label} className="space-y-2.5">
      {data.map((d) => {
        const pct = d.value === null ? 0 : Math.max(0, Math.min(100, d.value * 10));
        const active = hover === d.key;
        const Row = d.href ? "a" : "div";
        return (
          <Row
            key={d.key}
            {...(d.href ? { href: d.href } : {})}
            tabIndex={0}
            onMouseEnter={() => setHover(d.key)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(d.key)}
            onBlur={() => setHover(null)}
            aria-label={`${d.label}: ${d.value === null ? "sem nota" : formatGrade(d.value)}${d.detail ? `, ${d.detail}` : ""}`}
            className="relative grid grid-cols-[minmax(0,7.5rem)_1fr_2.75rem] items-center gap-3 rounded-lg py-1 outline-none sm:grid-cols-[minmax(0,11rem)_1fr_3rem]"
          >
            <span className="truncate text-sm">{d.label}</span>
            <span className="relative h-5">
              {/* grade 0, 5, 10 */}
              {[0, 50, 100].map((g) => (
                <span key={g} aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: `${g}%` }} />
              ))}
              <span aria-hidden className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-r-[4px] bg-chart transition-[width] duration-500" style={{ width: `${pct}%`, opacity: active || hover === null ? 1 : 0.55 }} />
              {reference !== undefined && <span aria-hidden className="absolute -inset-y-1 border-l-2 border-dashed border-fg/50" style={{ left: `${reference * 10}%` }} />}
            </span>
            <span className="text-right text-sm font-semibold tabular-nums">{d.value === null ? "—" : formatGrade(d.value)}</span>
            {active && d.detail && (
              <span role="tooltip" className="pointer-events-none absolute right-0 bottom-full z-10 mb-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-soft">
                <strong>{d.label}</strong> · {d.detail}
              </span>
            )}
          </Row>
        );
      })}
      <figcaption className="flex justify-between pl-[calc(7.5rem+0.75rem)] pr-[calc(2.75rem+0.75rem)] text-[0.7rem] text-muted sm:pl-[calc(11rem+0.75rem)] sm:pr-[calc(3rem+0.75rem)]">
        <span>0</span>
        <span>5</span>
        <span>10</span>
      </figcaption>
      {reference !== undefined && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <span aria-hidden className="h-3 border-l-2 border-dashed border-fg/50" /> {referenceLabel}
        </p>
      )}
    </figure>
  );
}

export interface LinePoint {
  x: string; // rótulo (data)
  y: number;
  detail: string;
}

/** Linha 0–10 com marcadores, referência tracejada e dica no ponto mais próximo. */
export function LineChart({ points, reference, label }: { points: LinePoint[]; reference?: number; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 320;
  const H = 140;
  const pad = { l: 26, r: 12, t: 12, b: 22 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = (v: number) => pad.t + ih - (v / 10) * ih;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const a = active !== null ? points[active] : null;

  return (
    <figure aria-label={label} className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none overflow-visible"
        role="img"
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          points.forEach((_, i) => Math.abs(x(i) - px) < Math.abs(x(best) - px) && (best = i));
          setActive(best);
        }}
        onPointerLeave={() => setActive(null)}
      >
        <title>{label}</title>
        {[0, 5, 10].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="stroke-line" strokeWidth={1} />
            <text x={pad.l - 6} y={y(g) + 3} textAnchor="end" className="fill-muted text-[9px]">
              {g}
            </text>
          </g>
        ))}
        {reference !== undefined && <line x1={pad.l} x2={W - pad.r} y1={y(reference)} y2={y(reference)} className="stroke-fg/50" strokeWidth={1.5} strokeDasharray="4 3" />}
        {a && <line x1={x(active!)} x2={x(active!)} y1={pad.t} y2={pad.t + ih} className="stroke-muted" strokeWidth={1} />}
        <path d={path} fill="none" className="stroke-chart" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(p.y)}
            r={active === i ? 5.5 : 4}
            className="fill-chart stroke-surface"
            strokeWidth={2}
            tabIndex={0}
            aria-label={`${p.x}: ${formatGrade(p.y)} — ${p.detail}`}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          />
        ))}
        {points.map((p, i) =>
          i === 0 || i === points.length - 1 ? (
            <text key={`l${i}`} x={x(i)} y={H - 6} textAnchor={i === 0 && points.length > 1 ? "start" : i === points.length - 1 && points.length > 1 ? "end" : "middle"} className="fill-muted text-[9px]">
              {p.x}
            </text>
          ) : null,
        )}
      </svg>
      {a && (
        <div role="tooltip" className={clsx("pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-soft", active! > points.length / 2 ? "left-2" : "right-2")}>
          <strong className="tabular-nums">{formatGrade(a.y)}</strong> · {a.x}
          <br />
          {a.detail}
        </div>
      )}
    </figure>
  );
}

export const shortDate = (d: string) => formatShortDate(d).replace(".", "");
