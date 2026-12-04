"use client";

import { useState } from "react";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { EMOTION_KEYS, EMOTIONS, ENERGY_LABEL, hasContent, needsSupport, SLEEP_QUALITY_LABEL, type Checkin, type Emotion } from "@/lib/emocional";
import { MOOD_LABEL } from "@/lib/psicologia";
import { minutesNowInTZ, minutesToTime, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { Field, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../../ui/form";
import { decimalText, parseDecimal } from "../saude/saude-ui";
import { Scale, SupportNote } from "./emo-ui";

const labels = (rec: Record<number, string>) => Object.entries(rec).map(([k, v]) => ({ value: Number(k), label: v }));

/** Registro rápido: tudo opcional menos a data. Usado na aba Registrar e para editar no Histórico. */
export function CheckinForm({ initial, onDone }: { initial?: Checkin; onDone?: () => void }) {
  const save = useVida((s) => s.saveCheckin);
  const remove = useVida((s) => s.deleteCheckin);
  const [date, setDate] = useState(initial?.date ?? todayInTZ());
  const [time, setTime] = useState(initial ? (initial.time ?? "") : minutesToTime(minutesNowInTZ()));
  const [mood, setMood] = useState(initial?.mood);
  const [anxiety, setAnxiety] = useState(initial?.anxiety);
  const [energy, setEnergy] = useState(initial?.energy);
  const [sleep, setSleep] = useState(decimalText(initial?.sleepHours));
  const [sleepQuality, setSleepQuality] = useState(initial?.sleepQuality);
  const [emotions, setEmotions] = useState<Emotion[]>(initial?.emotions ?? []);
  const [influences, setInfluences] = useState(initial?.influences ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Checkin | null>(null);

  const reset = () => {
    setTime(minutesToTime(minutesNowInTZ()));
    setMood(undefined);
    setAnxiety(undefined);
    setEnergy(undefined);
    setSleep("");
    setSleepQuality(undefined);
    setEmotions([]);
    setInfluences("");
    setNotes("");
  };

  return (
    <form
      style={sectionVar("emocional")}
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Escolha a data.");
        const h = parseDecimal(sleep);
        if (h !== undefined && (Number.isNaN(h) || h < 0 || h > 24)) return setError("Horas de sono: um número de 0 a 24 (ex.: 6,5).");
        const data = {
          id: initial?.id,
          date,
          time: /^\d{2}:\d{2}$/.test(time) ? time : undefined,
          mood,
          anxiety,
          energy,
          sleepHours: h === undefined ? undefined : Math.round(h * 10) / 10,
          sleepQuality,
          emotions,
          influences: influences.trim().slice(0, 1000) || undefined,
          notes: notes.trim().slice(0, 5000) || undefined,
        };
        if (!hasContent(data)) return setError("Preencha pelo menos um item (humor, ansiedade, sono, emoções…).");
        const c = save(data);
        if (!c) return;
        if (initial) return onDone?.();
        setSaved(c);
        reset();
        onDone?.();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data">
          <input type="date" className={fieldClass} value={date} max={todayInTZ()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Hora (opcional)">
          <input type="time" className={fieldClass} value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Humor</legend>
        <Scale label="Humor" value={mood} onChange={setMood} options={labels(MOOD_LABEL)} />
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Ansiedade (0 a 10)</legend>
        <Scale label="Ansiedade" compact value={anxiety} onChange={setAnxiety} options={Array.from({ length: 11 }, (_, i) => ({ value: i, label: String(i) }))} />
        <p className="mt-1 flex justify-between text-xs text-muted" aria-hidden>
          <span>nenhuma</span>
          <span>muito forte</span>
        </p>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Energia</legend>
        <Scale label="Energia" value={energy} onChange={setEnergy} options={labels(ENERGY_LABEL)} />
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium text-muted">Sono da última noite</legend>
        <label className="flex items-center gap-2 text-sm">
          <input inputMode="decimal" aria-label="Horas de sono" className={`${fieldClass} !w-20 text-right tabular-nums`} placeholder="—" value={sleep} onChange={(e) => setSleep(e.target.value)} />
          horas
        </label>
        <Scale label="Qualidade do sono" value={sleepQuality} onChange={setSleepQuality} options={labels(SLEEP_QUALITY_LABEL)} />
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Emoções (marque quantas quiser)</legend>
        <div className="flex flex-wrap gap-1.5">
          {EMOTION_KEYS.map((k) => {
            const on = emotions.includes(k);
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setEmotions(on ? emotions.filter((x) => x !== k) : [...emotions, k])}
                className={clsx("min-h-10 rounded-full border px-3 text-sm font-medium", on ? "border-transparent bg-[var(--sec)] text-[var(--surface)]" : "border-line hover:bg-surface-2")}
              >
                {EMOTIONS[k]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Field label="O que influenciou (opcional)" hint="Ex.: prova, discussão, dormi mal, pilates, saí com amigas">
        <input className={fieldClass} value={influences} onChange={(e) => setInfluences(e.target.value)} maxLength={1000} />
      </Field>
      <Field label="Notas (opcional)">
        <textarea className={`${fieldClass} min-h-24 py-2`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={5000} />
      </Field>

      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <PrimaryButton type="submit">{initial ? "Salvar" : "Registrar"}</PrimaryButton>
        {initial && (
          <SecondaryButton
            onClick={() => {
              if (!confirm("Apagar este registro?")) return;
              remove(initial.id);
              onDone?.();
            }}
          >
            <Trash2 className="size-4" /> Apagar
          </SecondaryButton>
        )}
        {saved && (
          <span role="status" className="text-sm text-muted">
            Registro salvo.
          </span>
        )}
      </div>
      {saved && needsSupport(saved) && <SupportNote />}
    </form>
  );
}
