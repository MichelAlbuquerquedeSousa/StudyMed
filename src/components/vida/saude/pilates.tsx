"use client";

import { useState } from "react";
import clsx from "clsx";
import { Pencil, Trash2 } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { goalStreak, PILATES_KIND, pilatesInMonth, pilatesWeeks, type PilatesClass, type PilatesKind } from "@/lib/saude";
import { MOOD_LABEL } from "@/lib/psicologia";
import { formatShortDate, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { Field, fieldBase, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../../ui/form";
import { Segmented } from "../../ui/segmented";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";

const dm = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;

export function Pilates() {
  const data = useVida((s) => s.health)!;
  const [editing, setEditing] = useState<PilatesClass | null>(null);
  const list = [...data.pilates].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="space-y-4" style={sectionVar("saude")}>
      <div className="grid gap-4 lg:grid-cols-2">
        <VidaCard>
          <h2 className="font-semibold">Registrar aula</h2>
          <div className="mt-3">
            <PilatesForm onDone={() => {}} />
          </div>
        </VidaCard>
        <div className="space-y-4">
          <Weekly />
        </div>
      </div>

      <VidaCard>
        <h2 className="font-semibold">Aulas</h2>
        {list.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nenhuma aula registrada.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {list.slice(0, 40).map((c) => (
              <li key={c.id} className="flex min-h-12 items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {formatShortDate(c.date)} · {PILATES_KIND[c.kind]}
                    {c.minutes ? ` · ${c.minutes} min` : ""}
                  </span>
                  {(c.feeling || c.notes) && (
                    <span className="block truncate text-xs text-muted">{[c.feeling ? `Senti: ${MOOD_LABEL[c.feeling].toLowerCase()}` : "", c.notes ?? ""].filter(Boolean).join(" · ")}</span>
                  )}
                </span>
                <button type="button" onClick={() => setEditing(c)} aria-label={`Editar aula de ${formatShortDate(c.date)}`} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
                  <Pencil className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </VidaCard>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Editar aula">
        {editing && <PilatesForm initial={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function Weekly() {
  const data = useVida((s) => s.health)!;
  const setGoal = useVida((s) => s.setGoal);
  const today = todayInTZ();
  const goal = data.goals.find((g) => g.metric === "pilates_week");
  const weeks = pilatesWeeks(data.pilates, today, 8);
  const [draft, setDraft] = useState<string | null>(null);
  const max = Math.max(1, goal?.target ?? 0, ...weeks.map((w) => w.count));
  const H = 120;
  const thisWeek = weeks[weeks.length - 1];
  const streak = goal ? goalStreak(data.pilates, today, goal.target) : 0;
  return (
    <VidaCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Por semana</h2>
          <p className="text-sm text-muted">
            Esta semana: <strong className="font-semibold text-fg tabular-nums">{thisWeek.count}</strong>
            {goal ? ` de ${goal.target}` : ""} · no mês: <strong className="font-semibold text-fg tabular-nums">{pilatesInMonth(data.pilates, today)}</strong>
            {goal && streak > 0 && ` · ${streak} ${streak === 1 ? "semana" : "semanas"} seguidas na meta`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          Meta
          <input
            aria-label="Meta de aulas por semana"
            inputMode="numeric"
            className={`${fieldBase} w-16 text-right tabular-nums`}
            placeholder="—"
            value={draft ?? (goal ? String(goal.target) : "")}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            onBlur={() => {
              if (draft === null) return;
              const n = Number(draft.trim());
              setDraft(null);
              if (!draft.trim()) return goal && setGoal("pilates_week", null);
              if (Number.isInteger(n) && n >= 1 && n <= 14) setGoal("pilates_week", { target: n, direction: "min" });
            }}
          />
          por semana
        </label>
      </div>
      <div className="relative mt-4" style={{ height: H + 22 }}>
        {goal && (
          <div className="absolute inset-x-0 border-t-[1.5px] border-dashed border-[var(--muted)]" style={{ top: H - (goal.target / max) * H }} aria-hidden>
            <span className="absolute -top-5 right-0 text-xs text-muted">meta {goal.target}</span>
          </div>
        )}
        <ul className="absolute inset-x-0 top-0 flex items-end gap-1.5 border-b border-line" style={{ height: H }} aria-label="Aulas nas últimas 8 semanas">
          {weeks.map((w, i) => (
            <li key={w.start} className="flex h-full flex-1 flex-col items-center justify-end" aria-label={`Semana de ${dm(w.start)}: ${w.count} ${w.count === 1 ? "aula" : "aulas"}`} title={`Semana de ${dm(w.start)}: ${w.count} ${w.count === 1 ? "aula" : "aulas"}${w.minutes ? `, ${w.minutes} min` : ""}`}>
              {w.count > 0 && <span className="mb-0.5 text-xs font-medium tabular-nums">{w.count}</span>}
              <span className={clsx("w-[70%] max-w-10 rounded-t-[4px]", i === weeks.length - 1 ? "bg-[var(--sec)]" : "bg-[color-mix(in_oklab,var(--sec)_65%,var(--surface))]")} style={{ height: (w.count / max) * (H - 18) }} />
            </li>
          ))}
        </ul>
        <div className="absolute inset-x-0 bottom-0 flex gap-1.5">
          {weeks.map((w, i) => (
            <span key={w.start} className={clsx("flex-1 text-center text-[0.7rem]", i === weeks.length - 1 ? "font-semibold" : "text-muted")}>
              {i === weeks.length - 1 ? "esta" : dm(w.start)}
            </span>
          ))}
        </div>
      </div>
    </VidaCard>
  );
}

export function PilatesForm({ initial, onDone }: { initial?: PilatesClass; onDone: () => void }) {
  const data = useVida((s) => s.health)!;
  const save = useVida((s) => s.saveHealth);
  const remove = useVida((s) => s.deleteHealth);
  const last = [...data.pilates].sort((a, b) => b.date.localeCompare(a.date))[0];
  const [date, setDate] = useState(initial?.date ?? todayInTZ());
  const [kind, setKind] = useState<PilatesKind>(initial?.kind ?? last?.kind ?? "solo");
  const [minutes, setMinutes] = useState(String(initial?.minutes ?? last?.minutes ?? ""));
  const [feeling, setFeeling] = useState<number | undefined>(initial?.feeling);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  return (
    <form
      style={sectionVar("saude")}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const m = minutes.trim() ? Number(minutes) : undefined;
        if (m !== undefined && (!Number.isInteger(m) || m < 1 || m > 600)) return setError("Duração em minutos (1 a 600).");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Escolha a data.");
        save("pilates", { id: initial?.id, date, kind, minutes: m, feeling, notes: notes.trim().slice(0, 1000) || undefined });
        setSaved(true);
        if (!initial) {
          setFeeling(undefined);
          setNotes("");
        }
        onDone();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data">
          <input type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Duração (min)">
          <input className={`${fieldClass} text-right tabular-nums`} inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="—" />
        </Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">Tipo</p>
        <Segmented value={kind} onChange={setKind} label="Tipo de aula" options={(Object.keys(PILATES_KIND) as PilatesKind[]).map((k) => ({ value: k, label: PILATES_KIND[k] }))} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Como me senti (opcional)</legend>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Como me senti">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={feeling === n}
              onClick={() => setFeeling(feeling === n ? undefined : n)}
              className={clsx("min-h-9 rounded-full border px-3 text-xs font-medium", feeling === n ? "border-transparent bg-[var(--sec)] text-[var(--surface)]" : "border-line hover:bg-surface-2")}
            >
              {n} · {MOOD_LABEL[n]}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="Observação (opcional)">
        <input className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
      </Field>
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <PrimaryButton type="submit">{initial ? "Salvar" : "Registrar aula"}</PrimaryButton>
        {initial && (
          <SecondaryButton
            onClick={() => {
              if (!confirm("Apagar esta aula?")) return;
              remove("pilates", initial.id);
              onDone();
            }}
          >
            <Trash2 className="size-4" /> Apagar
          </SecondaryButton>
        )}
        {saved && !initial && (
          <span role="status" className="text-sm text-muted">
            Aula registrada.
          </span>
        )}
      </div>
    </form>
  );
}
