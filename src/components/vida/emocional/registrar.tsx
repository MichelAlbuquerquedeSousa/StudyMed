"use client";

import { useState } from "react";
import { sectionVar } from "@/lib/areas";
import { sortCheckins, type Checkin } from "@/lib/emocional";
import { todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { VidaCard } from "../vida-ui";
import { CheckinForm } from "./checkin-form";
import { CheckinItem, EditCheckinSheet } from "./historico";

export function Registrar() {
  const data = useVida((s) => s.emo)!;
  const [editing, setEditing] = useState<Checkin | null>(null);
  const today = sortCheckins(data.filter((c) => c.date === todayInTZ()));
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]" style={sectionVar("emocional")}>
      <VidaCard>
        <h2 className="font-semibold">Como estou agora</h2>
        <p className="mb-4 text-sm text-muted">Tudo é opcional — marque só o que quiser.</p>
        <CheckinForm />
      </VidaCard>
      <VidaCard className="self-start">
        <h2 className="font-semibold">Hoje</h2>
        {today.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nenhum registro hoje.</p>
        ) : (
          <ul className="divide-y divide-line">
            {today.map((c) => (
              <CheckinItem key={c.id} c={c} onEdit={() => setEditing(c)} />
            ))}
          </ul>
        )}
      </VidaCard>
      <EditCheckinSheet editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
