"use client";

import { useState } from "react";
import clsx from "clsx";
import { Info } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { EMOTIONS, formatAvg, MIN_GROUP, moodByWeekday, sleepVsAnxiety, topEmotions, weeklyAverages, type Avg, type WeekAvg } from "@/lib/emocional";
import { MOOD_LABEL } from "@/lib/psicologia";
import { todayInTZ, WEEKDAY_NAMES } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { VidaCard } from "../vida-ui";

const dm = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
const regs = (n: number) => `${n} ${n === 1 ? "registro" : "registros"}`;

export function Padroes() {
  const data = useVida((s) => s.emo)!;
  const weeks = weeklyAverages(data, todayInTZ(), 8);
  return (
    <div className="space-y-4" style={sectionVar("emocional")}>
      <p className="flex items-start gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
        <Info className="mt-0.5 size-4 shrink-0" />
        <span>
          Aqui são só médias e contagens dos seus registros. Um padrão não quer dizer que uma coisa causa a outra. Cada comparação só aparece com pelo menos {MIN_GROUP} registros em cada grupo.
        </span>
      </p>

      {data.length === 0 ? (
        <VidaCard>
          <p className="text-muted">Ainda não há registros. Os padrões aparecem conforme você registra.</p>
        </VidaCard>
      ) : (
        <>
          <VidaCard>
            <h2 className="font-semibold">Médias por semana</h2>
            <p className="text-sm text-muted">Últimas 8 semanas (segunda a domingo).</p>
            <div className="mt-4 grid gap-6 md:grid-cols-3">
              <WeekBars title="Humor" sub="1 muito mal · 5 muito bem" weeks={weeks} pick={(w) => w.mood} min={1} max={5} />
              <WeekBars title="Ansiedade" sub="0 nenhuma · 10 muito forte" weeks={weeks} pick={(w) => w.anxiety} min={0} max={10} />
              <WeekBars title="Sono" sub="horas por noite" weeks={weeks} pick={(w) => w.sleep} min={0} max={Math.max(10, ...weeks.map((w) => Math.ceil(w.sleep.avg ?? 0)))} unit=" h" />
            </div>
            <WeekTable weeks={weeks} />
          </VidaCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <SleepAnxiety />
            <Weekdays />
          </div>
          <Emotions />
        </>
      )}
    </div>
  );
}

/** Barras verticais de uma série (sem legenda: o título nomeia). Escala fixa da medida. */
function WeekBars({ title, sub, weeks, pick, min, max, unit = "" }: { title: string; sub: string; weeks: WeekAvg[]; pick: (w: WeekAvg) => Avg; min: number; max: number; unit?: string }) {
  const H = 100;
  return (
    <figure>
      <figcaption>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted">{sub}</span>
      </figcaption>
      <ul className="mt-3 flex items-end gap-1 border-b border-line" style={{ height: H + 18 }} aria-label={`${title}: média por semana`}>
        {weeks.map((w, i) => {
          const a = pick(w);
          const text = a.avg === undefined ? "sem registros" : `${formatAvg(a.avg)}${unit} (${regs(a.n)})`;
          return (
            <li key={w.start} className="flex h-full flex-1 flex-col items-center justify-end" aria-label={`Semana de ${dm(w.start)}: ${text}`} title={`Semana de ${dm(w.start)}: ${text}`}>
              {a.avg !== undefined && <span className="mb-0.5 text-[0.65rem] font-medium tabular-nums">{formatAvg(a.avg)}</span>}
              <span
                className={clsx("w-[75%] max-w-8 rounded-t-[4px]", i === weeks.length - 1 ? "bg-[var(--sec)]" : "bg-[color-mix(in_oklab,var(--sec)_60%,var(--surface))]")}
                style={{ height: a.avg === undefined ? 0 : Math.max(3, ((a.avg - min) / (max - min)) * H) }}
              />
            </li>
          );
        })}
      </ul>
      <div className="mt-1 flex gap-1" aria-hidden>
        {weeks.map((w, i) => (
          <span key={w.start} className={clsx("flex-1 text-center text-[0.6rem]", i === weeks.length - 1 ? "font-semibold" : "text-muted")}>
            {i === weeks.length - 1 ? "esta" : dm(w.start)}
          </span>
        ))}
      </div>
    </figure>
  );
}

function WeekTable({ weeks }: { weeks: WeekAvg[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-10 text-sm font-medium text-muted underline underline-offset-2 hover:text-fg">
        {open ? "Esconder tabela" : "Ver em tabela"}
      </button>
      {open && (
        <div className="relative mt-2 overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-1.5 font-medium">Semana de</th>
                <th className="py-1.5 text-right font-medium">Humor</th>
                <th className="py-1.5 text-right font-medium">Ansiedade</th>
                <th className="py-1.5 text-right font-medium">Sono</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...weeks].reverse().map((w) => (
                <tr key={w.start}>
                  <td className="py-1.5">{dm(w.start)}</td>
                  <td className="py-1.5 text-right">{formatAvg(w.mood.avg)}</td>
                  <td className="py-1.5 text-right">{formatAvg(w.anxiety.avg)}</td>
                  <td className="py-1.5 text-right">{w.sleep.avg === undefined ? "—" : `${formatAvg(w.sleep.avg)} h`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SleepAnxiety() {
  const data = useVida((s) => s.emo)!;
  const r = sleepVsAnxiety(data);
  return (
    <VidaCard>
      <h2 className="font-semibold">Ansiedade × horas de sono</h2>
      <p className="text-sm text-muted">Ansiedade média (0 a 10) nos registros com o sono anotado.</p>
      {r.enough ? (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {[
            { label: "Menos de 6 h", a: r.short },
            { label: "7 h ou mais", a: r.long },
          ].map((g) => (
            <div key={g.label} className="rounded-2xl bg-surface-2 p-4">
              <dt className="text-sm text-muted">{g.label}</dt>
              <dd className="mt-1 text-3xl font-semibold tabular-nums">{formatAvg(g.a.avg)}</dd>
              <dd className="text-xs text-muted">{regs(g.a.n)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-3 text-sm">
          Ainda poucos registros para comparar: {regs(r.short.n)} com menos de 6 h e {regs(r.long.n)} com 7 h ou mais (precisa de {MIN_GROUP} em cada).
        </p>
      )}
    </VidaCard>
  );
}

function HBar({ label, value, max, text, muted }: { label: string; value: number; max: number; text: string; muted?: boolean }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-2 text-sm">
      <span className={clsx("truncate", muted && "text-muted")}>{label}</span>
      <span className="h-3 rounded-full bg-surface-2" aria-hidden>
        <span className="block h-full rounded-[4px] bg-[var(--sec)]" style={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%` }} />
      </span>
      <span className={clsx("text-right tabular-nums", muted ? "text-xs text-muted" : "font-medium")}>{text}</span>
    </li>
  );
}

function Weekdays() {
  const data = useVida((s) => s.emo)!;
  const rows = moodByWeekday(data);
  const any = rows.some((r) => r.enough);
  return (
    <VidaCard>
      <h2 className="font-semibold">Humor por dia da semana</h2>
      <p className="text-sm text-muted">Média de 1 (muito mal) a 5 (muito bem).</p>
      {!any && <p className="mt-3 text-sm">Ainda nenhum dia com {MIN_GROUP} registros de humor.</p>}
      <ul className="mt-3 space-y-2">
        {rows.map((r) =>
          r.enough ? (
            <HBar key={r.weekday} label={WEEKDAY_NAMES[r.weekday]} value={r.avg! - 1} max={4} text={`${formatAvg(r.avg)} · ${MOOD_LABEL[Math.round(r.avg!)].toLowerCase()}`} />
          ) : (
            <HBar key={r.weekday} label={WEEKDAY_NAMES[r.weekday]} value={0} max={1} text={r.n ? `poucos (${r.n})` : "sem registros"} muted />
          ),
        )}
      </ul>
    </VidaCard>
  );
}

function Emotions() {
  const data = useVida((s) => s.emo)!;
  const top = topEmotions(data);
  const withEmotions = data.filter((c) => c.emotions.length > 0).length;
  return (
    <VidaCard>
      <h2 className="font-semibold">Emoções mais marcadas</h2>
      <p className="text-sm text-muted">Em quantos registros cada uma aparece{withEmotions ? ` (de ${regs(withEmotions)} com emoções)` : ""}.</p>
      {top.length === 0 ? (
        <p className="mt-3 text-sm">Nenhuma emoção marcada ainda.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {top.map((t) => (
            <HBar key={t.emotion} label={EMOTIONS[t.emotion]} value={t.count} max={top[0].count} text={String(t.count)} />
          ))}
        </ul>
      )}
    </VidaCard>
  );
}
