"use client";

import { useState } from "react";
import clsx from "clsx";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { STATUS_LABEL, STATUSES, type GuidanceStatus, type PsyGuidance } from "@/lib/psicologia";
import { formatShortDate, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { Field, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../../ui/form";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";

export function PsyOrientacoes() {
  const list = useVida((s) => s.psy!.guidance);
  const [editing, setEditing] = useState<PsyGuidance | "new" | null>(null);
  return (
    <div className="space-y-4" style={sectionVar("psicologia")}>
      <PrimaryButton onClick={() => setEditing("new")} className="inline-flex items-center gap-2">
        <Plus className="size-5" /> Nova orientação
      </PrimaryButton>
      <p className="px-1 text-sm text-muted">Combinados e sugestões que vieram da terapia. Atualize o andamento quando quiser.</p>

      {list.length === 0 ? (
        <VidaCard className="border-dashed">
          <p className="font-medium">Nenhuma orientação anotada</p>
        </VidaCard>
      ) : (
        STATUSES.map((st) => {
          const items = list.filter((g) => g.status === st).sort((a, b) => b.statusOn.localeCompare(a.statusOn));
          if (!items.length) return null;
          return (
            <section key={st} aria-labelledby={`st-${st}`}>
              <h2 id={`st-${st}`} className="mb-2 px-1 text-sm font-semibold text-muted">
                {STATUS_LABEL[st]} <span className="tabular-nums">· {items.length}</span>
              </h2>
              <ul className="space-y-3">
                {items.map((g) => (
                  <li key={g.id}>
                    <GuidanceCard g={g} onEdit={() => setEditing(g)} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova orientação" : "Editar orientação"}>
        {editing !== null && <GuidanceForm initial={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function StatusButtons({ value, onChange, label }: { value: GuidanceStatus; onChange: (s: GuidanceStatus) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {STATUSES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          onClick={() => onChange(s)}
          className={clsx("min-h-9 rounded-full border px-3 text-xs font-medium transition-colors", value === s ? "border-transparent bg-[var(--sec)] text-[var(--surface)]" : "border-line hover:bg-surface-2")}
        >
          {STATUS_LABEL[s]}
        </button>
      ))}
    </div>
  );
}

function GuidanceCard({ g, onEdit }: { g: PsyGuidance; onEdit: () => void }) {
  const setStatus = useVida((s) => s.setGuidanceStatus);
  return (
    <VidaCard className="p-4 md:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium whitespace-pre-wrap">{g.body}</p>
          <p className="text-xs text-muted">
            Desde {formatShortDate(g.givenOn)}
            {g.statusOn !== g.givenOn && ` · ${STATUS_LABEL[g.status].toLowerCase()} desde ${formatShortDate(g.statusOn)}`}
          </p>
          {g.notes && <p className="mt-1 text-sm whitespace-pre-wrap text-muted">{g.notes}</p>}
        </div>
        <button type="button" onClick={onEdit} aria-label={`Editar: ${g.body}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
          <Pencil className="size-4" />
        </button>
      </div>
      <div className="mt-3">
        <StatusButtons value={g.status} onChange={(s) => setStatus(g.id, s)} label={`Andamento de: ${g.body}`} />
      </div>
    </VidaCard>
  );
}

function GuidanceForm({ initial, onDone }: { initial?: PsyGuidance; onDone: () => void }) {
  const save = useVida((s) => s.saveGuidance);
  const remove = useVida((s) => s.deleteGuidance);
  const [body, setBody] = useState(initial?.body ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [status, setStatus] = useState<GuidanceStatus>(initial?.status ?? "a_fazer");
  const [givenOn, setGivenOn] = useState(initial?.givenOn ?? todayInTZ());
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      style={sectionVar("psicologia")}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!body.trim()) return setError("Escreva a orientação.");
        save({ id: initial?.id, body, status, notes: notes.trim().slice(0, 2000) || undefined, givenOn: /^\d{4}-\d{2}-\d{2}$/.test(givenOn) ? givenOn : undefined });
        onDone();
      }}
    >
      <Field label="Orientação ou combinado">
        <textarea className={`${fieldClass} min-h-20 py-2`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} autoFocus={!initial} />
      </Field>
      <Field label="Recebida em">
        <input type="date" className={fieldClass} value={givenOn} onChange={(e) => setGivenOn(e.target.value)} />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">Andamento</p>
        <StatusButtons value={status} onChange={setStatus} label="Andamento" />
      </div>
      <Field label="Minhas anotações (opcional)">
        <textarea className={`${fieldClass} min-h-20 py-2`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
      </Field>
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit">Salvar</PrimaryButton>
        {initial && (
          <SecondaryButton
            onClick={() => {
              if (!confirm("Apagar esta orientação?")) return;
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
