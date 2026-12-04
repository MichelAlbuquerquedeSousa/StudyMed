"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarPlus, Check, Trash2 } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { guidanceCounts, moodAverages, pendingPoints, sortSessions, STATUS_LABEL, STATUSES, themeCounts } from "@/lib/psicologia";
import { addDays, formatShortDate, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { fieldBase, PrimaryButton, SecondaryButton } from "../../ui/form";
import { Segmented } from "../../ui/segmented";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";
import { SessionForm } from "./session-form";

type Period = "30" | "90" | "tudo";

export function PsyPainel() {
  const data = useVida((s) => s.psy)!;
  const [registering, setRegistering] = useState(false);
  const last = sortSessions(data.sessions)[0];
  return (
    <div className="space-y-4" style={sectionVar("psicologia")}>
      <VidaCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{data.sessions.length ? `${data.sessions.length} ${data.sessions.length === 1 ? "sessão registrada" : "sessões registradas"}` : "Nenhuma sessão registrada"}</p>
          <p className="text-sm text-muted">{last ? `Última: ${formatShortDate(last.date)}${last.therapist ? ` · ${last.therapist}` : ""}` : "Registre a sessão do dia em poucos toques."}</p>
        </div>
        <PrimaryButton onClick={() => setRegistering(true)} className="inline-flex items-center gap-2">
          <CalendarPlus className="size-5" /> Registrar sessão
        </PrimaryButton>
      </VidaCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <NextSession />
        <div className="space-y-4">
          <Guidance />
          <Mood />
        </div>
      </div>
      <Themes />

      <p className="px-1 text-xs text-muted">O painel só conta e mostra os seus registros. Não interpreta, não sugere tratamento e não dá diagnóstico.</p>

      <Sheet open={registering} onClose={() => setRegistering(false)} title="Registrar sessão">
        {registering && <SessionForm onDone={() => setRegistering(false)} />}
      </Sheet>
    </div>
  );
}

function NextSession() {
  const data = useVida((s) => s.psy)!;
  const add = useVida((s) => s.addPoint);
  const setBrought = useVida((s) => s.setPointBrought);
  const remove = useVida((s) => s.deletePoint);
  const [text, setText] = useState("");
  const pending = pendingPoints(data);
  return (
    <VidaCard>
      <h2 className="font-semibold">Para a próxima sessão</h2>
      <p className="text-sm text-muted">Anote durante a semana o que quer levar.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add(text);
          setText("");
        }}
      >
        <input aria-label="Novo ponto para a próxima sessão" placeholder="O que quero falar…" maxLength={1000} className={`${fieldBase} flex-1`} value={text} onChange={(e) => setText(e.target.value)} />
        <SecondaryButton type="submit" disabled={!text.trim()}>
          Anotar
        </SecondaryButton>
      </form>
      {pending.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nada pendente.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {pending.map((p) => (
            <li key={p.id} className="flex min-h-12 items-center gap-2 py-1.5">
              <button
                type="button"
                onClick={() => setBrought(p.id, todayInTZ())}
                aria-label={`Marcar como levado: ${p.body}`}
                title="Já levei para a sessão"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-transparent hover:text-muted"
              >
                <Check className="size-5" />
              </button>
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{p.body}</span>
                <span className="block text-xs text-muted">anotado {formatShortDate(p.createdOn)}</span>
              </span>
              <button type="button" onClick={() => confirm("Apagar este ponto?") && remove(p.id)} aria-label={`Apagar ${p.body}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </VidaCard>
  );
}

function Guidance() {
  const counts = guidanceCounts(useVida((s) => s.psy)!);
  return (
    <VidaCard>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Orientações</h2>
        <Link href="/vida/psicologia/orientacoes" className="text-sm text-muted underline-offset-2 hover:underline">
          Ver todas
        </Link>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATUSES.map((s) => (
          <li key={s} className="rounded-2xl bg-surface-2 px-3 py-2.5">
            <span className="block text-xs text-muted">{STATUS_LABEL[s]}</span>
            <span className="block text-xl font-semibold tabular-nums">{counts[s]}</span>
          </li>
        ))}
      </ul>
    </VidaCard>
  );
}

function Mood() {
  const m = moodAverages(useVida((s) => s.psy)!);
  const fmt = (n?: number) => (n === undefined ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }));
  return (
    <VidaCard>
      <h2 className="font-semibold">Como cheguei e como saí</h2>
      {m.sessions === 0 ? (
        <p className="mt-1 text-sm text-muted">Aparece quando você marcar isso nas sessões (é opcional).</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-surface-2 px-3 py-2.5">
              <span className="block text-xs text-muted">Cheguei (média)</span>
              <span className="block text-xl font-semibold tabular-nums">{fmt(m.before)}</span>
            </div>
            <div className="rounded-2xl bg-surface-2 px-3 py-2.5">
              <span className="block text-xs text-muted">Saí (média)</span>
              <span className="block text-xl font-semibold tabular-nums">{fmt(m.after)}</span>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            Escala de 1 (muito mal) a 5 (muito bem), nas últimas {m.sessions} {m.sessions === 1 ? "sessão" : "sessões"} com registro.
          </p>
        </>
      )}
    </VidaCard>
  );
}

function Themes() {
  const data = useVida((s) => s.psy)!;
  const [period, setPeriod] = useState<Period>("90");
  const since = period === "tudo" ? undefined : addDays(todayInTZ(), -Number(period));
  const rows = themeCounts(data, since);
  const sessions = data.sessions.filter((s) => !since || s.date >= since).length;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <VidaCard>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Temas que mais aparecem</h2>
          <p className="text-sm text-muted">
            Em quantas sessões cada tema apareceu ({sessions} {sessions === 1 ? "sessão" : "sessões"} no período).
          </p>
        </div>
        <Segmented
          value={period}
          onChange={setPeriod}
          label="Período"
          options={[
            { value: "30", label: "30 dias" },
            { value: "90", label: "3 meses" },
            { value: "tudo", label: "Tudo" },
          ]}
        />
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nenhum tema marcado no período.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.theme.id}>
              <p className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium">{r.theme.name}</span>
                <span className="shrink-0 tabular-nums">
                  {r.count} {r.count === 1 ? "sessão" : "sessões"}
                </span>
              </p>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden>
                <div className="h-full rounded-full bg-[var(--sec)]" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </VidaCard>
  );
}
