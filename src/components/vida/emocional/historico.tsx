"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { EMOTIONS, ENERGY_LABEL, formatAvg, SLEEP_QUALITY_LABEL, sortCheckins, type Checkin } from "@/lib/emocional";
import { MOOD_LABEL } from "@/lib/psicologia";
import { capitalize, formatLongDate, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";
import { CheckinForm } from "./checkin-form";

/** Resumo de um registro em pedaços curtos ("Humor: bem", "Ansiedade 4/10", …). */
export function summaryParts(c: Checkin): string[] {
  const out: string[] = [];
  if (c.mood) out.push(`Humor: ${MOOD_LABEL[c.mood].toLowerCase()}`);
  if (c.anxiety !== undefined) out.push(`Ansiedade ${c.anxiety}/10`);
  if (c.energy) out.push(`Energia: ${ENERGY_LABEL[c.energy].toLowerCase()}`);
  if (c.sleepHours !== undefined || c.sleepQuality) {
    const h = c.sleepHours !== undefined ? `${formatAvg(c.sleepHours, c.sleepHours % 1 ? 1 : 0)} h` : "";
    out.push(`Sono ${[h, c.sleepQuality ? SLEEP_QUALITY_LABEL[c.sleepQuality].toLowerCase() : ""].filter(Boolean).join(", ")}`);
  }
  return out;
}

export function CheckinItem({ c, onEdit }: { c: Checkin; onEdit: () => void }) {
  const parts = summaryParts(c);
  return (
    <li className="flex gap-2 py-3">
      <span className="w-12 shrink-0 pt-0.5 text-sm text-muted tabular-nums">{c.time ?? "—"}</span>
      <span className="min-w-0 flex-1 space-y-1">
        {parts.length > 0 && <span className="block font-medium">{parts.join(" · ")}</span>}
        {c.emotions.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {c.emotions.map((e) => (
              <span key={e} className="rounded-full bg-[var(--sec-soft)] px-2 py-0.5 text-xs font-medium">
                {EMOTIONS[e]}
              </span>
            ))}
          </span>
        )}
        {c.influences && <span className="block text-sm text-muted">Influências: {c.influences}</span>}
        {c.notes && <span className="block text-sm whitespace-pre-line text-muted line-clamp-4">{c.notes}</span>}
      </span>
      <button type="button" onClick={onEdit} aria-label={`Editar registro de ${formatLongDate(c.date)}${c.time ? ` às ${c.time}` : ""}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
        <Pencil className="size-4" />
      </button>
    </li>
  );
}

export function EditCheckinSheet({ editing, onClose }: { editing: Checkin | null; onClose: () => void }) {
  return (
    <Sheet open={editing !== null} onClose={onClose} title="Editar registro">
      {editing && <CheckinForm initial={editing} onDone={onClose} />}
    </Sheet>
  );
}

export function Historico() {
  const data = useVida((s) => s.emo)!;
  const [editing, setEditing] = useState<Checkin | null>(null);
  const [days, setDays] = useState(30);
  const byDay = new Map<string, Checkin[]>();
  for (const c of sortCheckins(data)) byDay.set(c.date, [...(byDay.get(c.date) ?? []), c]);
  const all = [...byDay.entries()];
  const shown = all.slice(0, days);
  return (
    <div className="space-y-4" style={sectionVar("emocional")}>
      {all.length === 0 ? (
        <VidaCard>
          <p className="text-muted">
            Nenhum registro ainda.{" "}
            <Link href="/vida/emocional" className="font-medium text-fg underline">
              Fazer o primeiro
            </Link>
          </p>
        </VidaCard>
      ) : (
        shown.map(([day, list]) => (
          <VidaCard key={day} className="!py-3">
            <h2 className="pt-2 font-semibold">
              {day === todayInTZ() ? "Hoje · " : ""}
              {capitalize(formatLongDate(day))}
            </h2>
            <ul className="divide-y divide-line">
              {list.map((c) => (
                <CheckinItem key={c.id} c={c} onEdit={() => setEditing(c)} />
              ))}
            </ul>
          </VidaCard>
        ))
      )}
      {all.length > days && (
        <button type="button" onClick={() => setDays(days + 30)} className="min-h-11 w-full rounded-full border border-line text-sm font-medium hover:bg-surface-2">
          Mostrar dias anteriores
        </button>
      )}
      <EditCheckinSheet editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
