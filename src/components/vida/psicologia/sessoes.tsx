"use client";

import { useState } from "react";
import { ArchiveRestore, Archive, CalendarPlus, Pencil } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { MOOD_LABEL, sortSessions, type PsySession } from "@/lib/psicologia";
import { formatShortDate } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { fieldBase, PrimaryButton } from "../../ui/form";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";
import { SessionForm } from "./session-form";

export function PsySessoes() {
  const data = useVida((s) => s.psy)!;
  const [editing, setEditing] = useState<PsySession | "new" | null>(null);
  const sessions = sortSessions(data.sessions);
  const themeName = new Map(data.themes.map((t) => [t.id, t.name]));
  const year = (d: string) => d.slice(0, 4);

  return (
    <div className="space-y-4" style={sectionVar("psicologia")}>
      <PrimaryButton onClick={() => setEditing("new")} className="inline-flex items-center gap-2">
        <CalendarPlus className="size-5" /> Registrar sessão
      </PrimaryButton>

      {sessions.length === 0 ? (
        <VidaCard className="border-dashed">
          <p className="font-medium">Nenhuma sessão ainda</p>
          <p className="text-sm text-muted">Registre data, temas e suas anotações. Só você vê.</p>
        </VidaCard>
      ) : (
        <ul className="space-y-3">
          {sessions.map((s, i) => (
            <li key={s.id}>
              {(i === 0 || year(sessions[i - 1].date) !== year(s.date)) && <h2 className="mt-2 mb-2 px-1 text-sm font-semibold text-muted">{year(s.date)}</h2>}
              <SessionCard s={s} themeName={themeName} onEdit={() => setEditing(s)} />
            </li>
          ))}
        </ul>
      )}

      <ThemeManager />

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Registrar sessão" : "Editar sessão"}>
        {editing !== null && <SessionForm initial={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function SessionCard({ s, themeName, onEdit }: { s: PsySession; themeName: Map<string, string>; onEdit: () => void }) {
  const [open, setOpen] = useState(false);
  const long = (s.notes?.length ?? 0) > 220;
  return (
    <VidaCard className="p-4 md:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {formatShortDate(s.date)}
            {s.therapist && <span className="font-normal text-muted"> · {s.therapist}</span>}
          </p>
          {(s.moodBefore !== undefined || s.moodAfter !== undefined) && (
            <p className="text-sm text-muted">
              Cheguei: {s.moodBefore !== undefined ? `${s.moodBefore} (${MOOD_LABEL[s.moodBefore].toLowerCase()})` : "—"} · Saí:{" "}
              {s.moodAfter !== undefined ? `${s.moodAfter} (${MOOD_LABEL[s.moodAfter].toLowerCase()})` : "—"}
            </p>
          )}
        </div>
        <button type="button" onClick={onEdit} aria-label={`Editar sessão de ${formatShortDate(s.date)}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
          <Pencil className="size-4" />
        </button>
      </div>
      {s.themeIds.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Temas">
          {s.themeIds.map((id) => (
            <li key={id} className="rounded-full bg-[var(--sec-soft)] px-2.5 py-0.5 text-xs font-medium sec-text">
              {themeName.get(id) ?? "tema"}
            </li>
          ))}
        </ul>
      )}
      {s.notes && (
        <div className="mt-2">
          <p className={`text-sm whitespace-pre-wrap ${!open && long ? "line-clamp-3" : ""}`}>{s.notes}</p>
          {long && (
            <button type="button" onClick={() => setOpen(!open)} className="mt-1 min-h-9 text-sm font-medium sec-text" aria-expanded={open}>
              {open ? "Mostrar menos" : "Ler tudo"}
            </button>
          )}
        </div>
      )}
    </VidaCard>
  );
}

function ThemeManager() {
  const themes = useVida((s) => s.psy!.themes);
  const update = useVida((s) => s.updateTheme);
  const [names, setNames] = useState<Record<string, string>>({});
  if (themes.length === 0) return null;
  const sorted = [...themes].sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name, "pt-BR"));
  return (
    <VidaCard>
      <h2 className="font-semibold">Temas</h2>
      <p className="text-sm text-muted">Renomeie ou guarde um tema que não usa mais (ele continua nas sessões antigas).</p>
      <ul className="mt-3 divide-y divide-line">
        {sorted.map((t) => (
          <li key={t.id} className="flex min-h-12 items-center gap-2 py-1.5">
            <input
              aria-label={`Nome do tema ${t.name}`}
              className={`${fieldBase} flex-1 ${t.archived ? "text-muted" : ""}`}
              maxLength={60}
              value={names[t.id] ?? t.name}
              onChange={(e) => setNames({ ...names, [t.id]: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={() => {
                const v = names[t.id];
                if (v !== undefined && v.trim() && v.trim() !== t.name) {
                  if (themes.some((x) => x.id !== t.id && x.name.toLocaleLowerCase("pt-BR") === v.trim().toLocaleLowerCase("pt-BR"))) alert("Já existe um tema com esse nome.");
                  else update(t.id, { name: v });
                }
                setNames((cur) => {
                  const next = { ...cur };
                  delete next[t.id];
                  return next;
                });
              }}
            />
            <button
              type="button"
              onClick={() => update(t.id, { archived: !t.archived })}
              aria-label={t.archived ? `Voltar a usar ${t.name}` : `Guardar ${t.name}`}
              title={t.archived ? "Voltar a usar" : "Guardar (não aparece mais para escolher)"}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
            >
              {t.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
            </button>
          </li>
        ))}
      </ul>
    </VidaCard>
  );
}
