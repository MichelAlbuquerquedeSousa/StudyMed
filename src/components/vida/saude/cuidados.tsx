"use client";

import { useState } from "react";
import { CalendarPlus, Pencil, Pill, Plus, Trash2 } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { upcoming, type Appointment, type Med } from "@/lib/saude";
import { formatShortDate, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { Field, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../../ui/form";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";

export const inDaysText = (n: number) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);

export function Cuidados() {
  const data = useVida((s) => s.health)!;
  const [med, setMed] = useState<Med | "new" | null>(null);
  const [appt, setAppt] = useState<Appointment | "new" | null>(null);
  const today = todayInTZ();
  const meds = [...data.meds].sort((a, b) => Number(b.active) - Number(a.active) || a.position - b.position);
  const next = upcoming(data.appointments, today);
  const past = data.appointments.filter((a) => a.date < today).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-4" style={sectionVar("saude")}>
      <VidaCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <Pill className="size-5 sec-text" aria-hidden /> Remédios
          </h2>
          <SecondaryButton onClick={() => setMed("new")}>
            <Plus className="size-4" /> Adicionar
          </SecondaryButton>
        </div>
        <p className="mt-1 text-sm text-muted">Anote exatamente como foi prescrito. O app só guarda o que você escreve: não sugere nem altera remédio ou dose.</p>
        {meds.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nenhum remédio anotado.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {meds.map((m) => (
              <li key={m.id} className="flex min-h-14 items-center gap-2 py-2">
                <span className={`min-w-0 flex-1 ${m.active ? "" : "opacity-60"}`}>
                  <span className="block font-medium">
                    {m.name}
                    {!m.active && <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-normal text-muted">parado</span>}
                  </span>
                  <span className="block text-sm text-muted">{[m.dose, m.schedule].filter(Boolean).join(" · ") || "Sem dose/horário anotados"}</span>
                  {(m.prescriber || m.startedOn) && (
                    <span className="block text-xs text-muted">{[m.prescriber && `Prescrito por ${m.prescriber}`, m.startedOn && `desde ${formatShortDate(m.startedOn)}`].filter(Boolean).join(" · ")}</span>
                  )}
                </span>
                <button type="button" onClick={() => setMed(m)} aria-label={`Editar ${m.name}`} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
                  <Pencil className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </VidaCard>

      <VidaCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <CalendarPlus className="size-5 sec-text" aria-hidden /> Consultas e exames
          </h2>
          <SecondaryButton onClick={() => setAppt("new")}>
            <Plus className="size-4" /> Adicionar
          </SecondaryButton>
        </div>
        <h3 className="mt-4 text-sm font-semibold text-muted">Próximos</h3>
        {next.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nada marcado.</p>
        ) : (
          <ul className="mt-1 divide-y divide-line">
            {next.map((u) => (
              <li key={u.type + u.appointment.id} className="flex min-h-12 items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{u.label}</span>
                  <span className="block text-sm text-muted">
                    {formatShortDate(u.date)}
                    {u.time ? ` às ${u.time}` : ""} · {inDaysText(u.inDays)}
                    {u.type === "consulta" && u.appointment.place ? ` · ${u.appointment.place}` : ""}
                  </span>
                </span>
                {u.type === "consulta" && (
                  <button type="button" onClick={() => setAppt(u.appointment)} aria-label={`Editar ${u.label}`} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
                    <Pencil className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {past.length > 0 && (
          <>
            <h3 className="mt-4 text-sm font-semibold text-muted">Anteriores</h3>
            <ul className="mt-1 divide-y divide-line">
              {past.map((a) => (
                <li key={a.id} className="flex min-h-12 items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{a.kind}</span>
                    <span className="block text-sm text-muted">
                      {formatShortDate(a.date)}
                      {a.returnOn ? ` · retorno ${formatShortDate(a.returnOn)}` : ""}
                    </span>
                    {a.notes && <span className="block truncate text-xs text-muted">{a.notes}</span>}
                  </span>
                  <button type="button" onClick={() => setAppt(a)} aria-label={`Editar ${a.kind} de ${formatShortDate(a.date)}`} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
                    <Pencil className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </VidaCard>

      <Sheet open={med !== null} onClose={() => setMed(null)} title={med === "new" ? "Novo remédio" : "Editar remédio"}>
        {med !== null && <MedForm initial={med === "new" ? undefined : med} onDone={() => setMed(null)} />}
      </Sheet>
      <Sheet open={appt !== null} onClose={() => setAppt(null)} title={appt === "new" ? "Nova consulta ou exame" : "Editar consulta ou exame"}>
        {appt !== null && <ApptForm initial={appt === "new" ? undefined : appt} onDone={() => setAppt(null)} />}
      </Sheet>
    </div>
  );
}

function Actions({ onDelete, label }: { onDelete?: () => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <PrimaryButton type="submit">Salvar</PrimaryButton>
      {onDelete && (
        <SecondaryButton onClick={() => confirm(`Apagar ${label}?`) && onDelete()}>
          <Trash2 className="size-4" /> Apagar
        </SecondaryButton>
      )}
    </div>
  );
}

function MedForm({ initial, onDone }: { initial?: Med; onDone: () => void }) {
  const save = useVida((s) => s.saveHealth);
  const remove = useVida((s) => s.deleteHealth);
  const [f, setF] = useState({ name: initial?.name ?? "", dose: initial?.dose ?? "", schedule: initial?.schedule ?? "", prescriber: initial?.prescriber ?? "", startedOn: initial?.startedOn ?? "", notes: initial?.notes ?? "" });
  const [active, setActive] = useState(initial?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const t = (s: string, n: number) => s.trim().slice(0, n) || undefined;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      style={sectionVar("saude")}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!f.name.trim()) return setError("Informe o nome do remédio.");
        save("meds", {
          id: initial?.id,
          name: f.name.trim().slice(0, 120),
          dose: t(f.dose, 120),
          schedule: t(f.schedule, 200),
          prescriber: t(f.prescriber, 120),
          startedOn: /^\d{4}-\d{2}-\d{2}$/.test(f.startedOn) ? f.startedOn : undefined,
          notes: t(f.notes, 1000),
          active,
          position: initial?.position ?? 0,
        });
        onDone();
      }}
    >
      <p className="rounded-2xl bg-surface-2 px-3 py-2 text-sm text-muted">Escreva como está na receita. Mudanças de remédio ou dose só com quem prescreveu.</p>
      <Field label="Nome">
        <input className={fieldClass} value={f.name} onChange={set("name")} maxLength={120} autoFocus={!initial} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dose (como prescrita)">
          <input className={fieldClass} value={f.dose} onChange={set("dose")} maxLength={120} />
        </Field>
        <Field label="Horários">
          <input className={fieldClass} value={f.schedule} onChange={set("schedule")} maxLength={200} />
        </Field>
        <Field label="Quem prescreveu">
          <input className={fieldClass} value={f.prescriber} onChange={set("prescriber")} maxLength={120} />
        </Field>
        <Field label="Desde">
          <input type="date" className={fieldClass} value={f.startedOn} onChange={set("startedOn")} />
        </Field>
      </div>
      <Field label="Observação (opcional)">
        <textarea className={`${fieldClass} min-h-16 py-2`} value={f.notes} onChange={set("notes")} maxLength={1000} />
      </Field>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-[var(--sec)]" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Estou tomando
      </label>
      <FormError message={error} />
      <Actions
        label="este remédio"
        onDelete={
          initial
            ? () => {
                remove("meds", initial.id);
                onDone();
              }
            : undefined
        }
      />
    </form>
  );
}

function ApptForm({ initial, onDone }: { initial?: Appointment; onDone: () => void }) {
  const save = useVida((s) => s.saveHealth);
  const remove = useVida((s) => s.deleteHealth);
  const [f, setF] = useState({ date: initial?.date ?? todayInTZ(), time: initial?.time ?? "", kind: initial?.kind ?? "", place: initial?.place ?? "", returnOn: initial?.returnOn ?? "", notes: initial?.notes ?? "" });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  return (
    <form
      style={sectionVar("saude")}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!f.kind.trim()) return setError("Informe a especialidade ou o exame.");
        if (!isDate(f.date)) return setError("Escolha a data.");
        if (f.returnOn && isDate(f.returnOn) && f.returnOn < f.date) return setError("O retorno deve ser depois da consulta.");
        save("appointments", {
          id: initial?.id,
          date: f.date,
          time: /^\d{2}:\d{2}$/.test(f.time) ? f.time : undefined,
          kind: f.kind.trim().slice(0, 120),
          place: f.place.trim().slice(0, 200) || undefined,
          returnOn: isDate(f.returnOn) ? f.returnOn : undefined,
          notes: f.notes.trim().slice(0, 5000) || undefined,
        });
        onDone();
      }}
    >
      <Field label="Especialidade ou exame">
        <input className={fieldClass} value={f.kind} onChange={set("kind")} maxLength={120} placeholder="Ex.: Endocrinologia, hemograma" autoFocus={!initial} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data">
          <input type="date" className={fieldClass} value={f.date} onChange={set("date")} />
        </Field>
        <Field label="Horário (opcional)">
          <input type="time" className={fieldClass} value={f.time} onChange={set("time")} />
        </Field>
      </div>
      <Field label="Local (opcional)">
        <input className={fieldClass} value={f.place} onChange={set("place")} maxLength={200} />
      </Field>
      <Field label="Retorno em (opcional)">
        <input type="date" className={fieldClass} value={f.returnOn} onChange={set("returnOn")} />
      </Field>
      <Field label="Anotações (opcional)">
        <textarea className={`${fieldClass} min-h-20 py-2`} value={f.notes} onChange={set("notes")} maxLength={5000} />
      </Field>
      <FormError message={error} />
      <Actions
        label="esta consulta"
        onDelete={
          initial
            ? () => {
                remove("appointments", initial.id);
                onDone();
              }
            : undefined
        }
      />
    </form>
  );
}
