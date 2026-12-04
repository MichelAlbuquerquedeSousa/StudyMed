"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { BIO_METRICS, formatMetric, metricInfo, series, sortBio, type BioEntry, type BioMetric, type GoalDirection } from "@/lib/saude";
import { formatShortDate, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { Field, fieldBase, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../../ui/form";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";
import { decimalText, LineChart, parseDecimal } from "./saude-ui";

const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}`;

export function Bioimpedancia() {
  const data = useVida((s) => s.health)!;
  const [editing, setEditing] = useState<BioEntry | "new" | null>(null);
  const list = sortBio(data.bio);
  const used = BIO_METRICS.filter((m) => data.bio.some((e) => e.values[m.key] !== undefined));

  return (
    <div className="space-y-4" style={sectionVar("saude")}>
      <div className="flex flex-wrap items-center gap-3">
        <PrimaryButton onClick={() => setEditing("new")} className="inline-flex items-center gap-2">
          <Plus className="size-5" /> Nova medição
        </PrimaryButton>
        <p className="text-sm text-muted">Digite os valores do relatório da bioimpedância.</p>
      </div>

      {list.length === 0 ? (
        <VidaCard className="border-dashed">
          <p className="font-medium">Nenhuma medição ainda</p>
          <p className="text-sm text-muted">Com duas ou mais medições aparecem a comparação e o gráfico.</p>
        </VidaCard>
      ) : (
        <>
          <Chart metrics={used.map((m) => m.key)} />
          <VidaCard>
            <h2 className="font-semibold">Histórico</h2>
            <div className="relative mt-3 -mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[34rem] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th scope="col" className="py-2 font-medium">Data</th>
                    {used.map((m) => (
                      <th key={m.key} scope="col" className="py-2 text-right font-medium">
                        {m.label}
                      </th>
                    ))}
                    <th scope="col" className="w-10">
                      <span className="sr-only">Editar</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((e) => (
                    <tr key={e.id}>
                      <th scope="row" className="py-2 text-left font-medium whitespace-nowrap">
                        {shortDate(e.date)}
                      </th>
                      {used.map((m) => (
                        <td key={m.key} className="py-2 text-right whitespace-nowrap tabular-nums">
                          {e.values[m.key] !== undefined ? formatMetric(m.key, e.values[m.key]!) : "—"}
                        </td>
                      ))}
                      <td className="text-right">
                        <button type="button" onClick={() => setEditing(e)} aria-label={`Editar medição de ${formatShortDate(e.date)}`} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
                          <Pencil className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </VidaCard>
        </>
      )}

      <Goals />

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova medição" : "Editar medição"}>
        {editing !== null && <BioForm initial={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function Chart({ metrics }: { metrics: BioMetric[] }) {
  const data = useVida((s) => s.health)!;
  const [metric, setMetric] = useState<BioMetric>(metrics.includes("body_fat_pct") ? "body_fat_pct" : metrics[0]);
  const m = metricInfo(metric);
  const pts = series(data, metric);
  const goal = data.goals.find((g) => g.metric === metric);
  return (
    <VidaCard>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Evolução: {m.label.toLowerCase()}</h2>
        <label className="text-sm">
          <span className="sr-only">Medida do gráfico</span>
          <select className={`${fieldBase} w-56`} value={metric} onChange={(e) => setMetric(e.target.value as BioMetric)}>
            {metrics.map((k) => (
              <option key={k} value={k}>
                {metricInfo(k).label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4">
        {pts.length < 2 ? (
          <p className="text-sm text-muted">O gráfico aparece a partir da segunda medição com {m.label.toLowerCase()}.</p>
        ) : (
          <LineChart
            points={pts}
            label={`${m.label} ao longo do tempo`}
            format={(v) => formatMetric(metric, v)}
            formatDate={shortDate}
            goal={goal ? { value: goal.target, label: `meta: ${goal.direction === "max" ? "até" : "pelo menos"} ${formatMetric(metric, goal.target)}` } : undefined}
          />
        )}
      </div>
    </VidaCard>
  );
}

function BioForm({ initial, onDone }: { initial?: BioEntry; onDone: () => void }) {
  const save = useVida((s) => s.saveHealth);
  const remove = useVida((s) => s.deleteHealth);
  const [date, setDate] = useState(initial?.date ?? todayInTZ());
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(BIO_METRICS.map((m) => [m.key, decimalText(initial?.values[m.key])])));
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      style={sectionVar("saude")}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const values: BioEntry["values"] = {};
        for (const m of BIO_METRICS) {
          const n = parseDecimal(vals[m.key]);
          if (n === undefined) continue;
          if (Number.isNaN(n) || n < m.min || n > m.max) return setError(`${m.label}: use um valor entre ${m.min} e ${m.max}.`);
          values[m.key] = m.decimals === 0 ? Math.round(n) : Math.round(n * 100) / 100;
        }
        if (!Object.keys(values).length) return setError("Preencha pelo menos uma medida.");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Escolha a data.");
        save("bio", { id: initial?.id, date, values, notes: notes.trim().slice(0, 1000) || undefined });
        onDone();
      }}
    >
      <Field label="Data da medição">
        <input type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {BIO_METRICS.map((m) => (
          <Field key={m.key} label={`${m.label}${m.unit ? ` (${m.unit})` : ""}`}>
            <input className={`${fieldClass} text-right tabular-nums`} inputMode="decimal" value={vals[m.key]} placeholder="—" onChange={(e) => setVals({ ...vals, [m.key]: e.target.value })} />
          </Field>
        ))}
      </div>
      <Field label="Observação (opcional)">
        <textarea className={`${fieldClass} min-h-16 py-2`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
      </Field>
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit">Salvar</PrimaryButton>
        {initial && (
          <SecondaryButton
            onClick={() => {
              if (!confirm("Apagar esta medição?")) return;
              remove("bio", initial.id);
              onDone();
            }}
          >
            <Trash2 className="size-4" /> Apagar
          </SecondaryButton>
        )}
      </div>
    </form>
  );
}

/** Metas: uma por medida, opcional ("até" um valor ou "pelo menos" um valor). */
function Goals() {
  const goals = useVida((s) => s.health!.goals);
  const setGoal = useVida((s) => s.setGoal);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  return (
    <VidaCard>
      <h2 className="font-semibold">Metas</h2>
      <p className="text-sm text-muted">Opcional. Deixe vazio as medidas sem meta.</p>
      <ul className="mt-3 divide-y divide-line">
        {BIO_METRICS.map((m) => {
          const g = goals.find((x) => x.metric === m.key);
          const dir: GoalDirection = g?.direction ?? (m.key === "muscle_kg" || m.key === "water_pct" ? "min" : "max");
          return (
            <li key={m.key} className="flex flex-wrap items-center gap-2 py-2">
              <span className="min-w-36 flex-1 text-sm font-medium">{m.label}</span>
              <select
                aria-label={`Tipo de meta para ${m.label}`}
                className={`${fieldBase} w-40`}
                value={dir}
                onChange={(e) => g && setGoal(m.key, { target: g.target, direction: e.target.value as GoalDirection })}
                disabled={!g}
              >
                <option value="max">até</option>
                <option value="min">pelo menos</option>
              </select>
              <input
                aria-label={`Meta de ${m.label}`}
                inputMode="decimal"
                className={`${fieldBase} w-24 text-right tabular-nums`}
                placeholder="—"
                value={draft[m.key] ?? decimalText(g?.target)}
                onChange={(e) => setDraft({ ...draft, [m.key]: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                onBlur={() => {
                  const text = draft[m.key];
                  if (text === undefined) return;
                  setDraft((cur) => {
                    const next = { ...cur };
                    delete next[m.key];
                    return next;
                  });
                  const n = parseDecimal(text);
                  if (n === undefined) return g && setGoal(m.key, null);
                  if (Number.isNaN(n) || n < m.min || n > m.max) return setError(`${m.label}: meta entre ${m.min} e ${m.max}.`);
                  setError(null);
                  if (n !== g?.target) setGoal(m.key, { target: n, direction: dir });
                }}
              />
              <span className="w-10 text-sm text-muted">{m.unit}</span>
            </li>
          );
        })}
      </ul>
      <FormError message={error} />
    </VidaCard>
  );
}
