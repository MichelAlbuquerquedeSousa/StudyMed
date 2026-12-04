"use client";

import { useState } from "react";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { lastTherapist, MOOD_LABEL, pendingPoints, type PsySession } from "@/lib/psicologia";
import { todayInTZ } from "@/lib/time";
import { sectionVar } from "@/lib/areas";
import { useVida } from "@/store/vida-store";
import { Field, fieldBase, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../../ui/form";

/** Registrar ou editar uma sessão. */
export function SessionForm({ initial, onDone }: { initial?: PsySession; onDone: () => void }) {
  const data = useVida((s) => s.psy)!;
  const save = useVida((s) => s.saveSession);
  const remove = useVida((s) => s.deleteSession);
  const ensureTheme = useVida((s) => s.ensureTheme);
  const [date, setDate] = useState(initial?.date ?? todayInTZ());
  const [therapist, setTherapist] = useState(initial?.therapist ?? (initial ? "" : (lastTherapist(data) ?? "")));
  const [themeIds, setThemeIds] = useState<string[]>(initial?.themeIds ?? []);
  const [newTheme, setNewTheme] = useState("");
  const [before, setBefore] = useState<number | undefined>(initial?.moodBefore);
  const [after, setAfter] = useState<number | undefined>(initial?.moodAfter);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const pending = initial ? [] : pendingPoints(data);
  const [brought, setBrought] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const themes = data.themes.filter((t) => !t.archived || themeIds.includes(t.id)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const toggle = (id: string) => setThemeIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const addTheme = () => {
    const id = ensureTheme(newTheme);
    if (id && !themeIds.includes(id)) setThemeIds([...themeIds, id]);
    setNewTheme("");
  };

  return (
    <form
      style={sectionVar("psicologia")}
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Escolha a data da sessão.");
        save(
          { id: initial?.id, date, therapist: therapist.trim().slice(0, 120) || undefined, notes: notes.trim().slice(0, 20000) || undefined, moodBefore: before, moodAfter: after, themeIds },
          brought,
        );
        onDone();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data">
          <input type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Profissional (opcional)">
          <input className={fieldClass} value={therapist} onChange={(e) => setTherapist(e.target.value)} maxLength={120} />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Temas conversados</legend>
        {themes.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {themes.map((t) => {
              const on = themeIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t.id)}
                  className={clsx("min-h-10 rounded-full border px-3.5 text-sm font-medium transition-colors", on ? "border-transparent bg-[var(--sec)] text-[var(--surface)]" : "border-line hover:bg-surface-2")}
                >
                  {t.name}
                </button>
              );
            })}
          </div>
        )}
        <div className="flex gap-2">
          <input
            aria-label="Novo tema"
            placeholder={themes.length ? "Outro tema" : "Ex.: ansiedade, faculdade, família"}
            className={`${fieldBase} flex-1`}
            value={newTheme}
            maxLength={60}
            onChange={(e) => setNewTheme(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTheme();
              }
            }}
          />
          <SecondaryButton onClick={addTheme} disabled={!newTheme.trim()} aria-label="Adicionar tema">
            <Plus className="size-4" />
          </SecondaryButton>
        </div>
      </fieldset>

      <MoodPicker label="Como cheguei (opcional)" value={before} onChange={setBefore} />
      <MoodPicker label="Como saí (opcional)" value={after} onChange={setAfter} />

      <Field label="Anotações (só você vê)">
        <textarea className={`${fieldClass} min-h-32 py-2`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={20000} />
      </Field>

      {pending.length > 0 && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-muted">Pontos que levei nesta sessão</legend>
          <ul className="space-y-1">
            {pending.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-surface-2">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-[var(--sec)]"
                    checked={brought.includes(p.id)}
                    onChange={() => setBrought((cur) => (cur.includes(p.id) ? cur.filter((x) => x !== p.id) : [...cur, p.id]))}
                  />
                  <span className="text-sm">{p.body}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit">Salvar sessão</PrimaryButton>
        {initial && (
          <SecondaryButton
            onClick={() => {
              if (!confirm("Apagar esta sessão e as anotações dela?")) return;
              remove(initial.id);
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

function MoodPicker({ label, value, onChange }: { label: string; value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-muted">{label}</legend>
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => {
          const on = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(on ? undefined : n)}
              className={clsx("flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 text-center transition-colors", on ? "border-transparent bg-[var(--sec)] text-[var(--surface)]" : "border-line hover:bg-surface-2")}
            >
              <span className="text-base font-semibold">{n}</span>
              <span className="text-[0.65rem] leading-tight">{MOOD_LABEL[n]}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
