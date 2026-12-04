"use client";

import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { compareLatest, formatDelta, formatMetric, metricInfo, pilatesInMonth, pilatesWeeks, goalStreak, upcoming } from "@/lib/saude";
import { formatShortDate, todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { VidaCard } from "../vida-ui";
import { inDaysText } from "./cuidados";

function CardHead({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      <Link href={href} className="inline-flex min-h-9 items-center text-sm text-muted underline-offset-2 hover:underline">
        {link} <ChevronRight className="size-4" />
      </Link>
    </div>
  );
}

export function SaudeResumo() {
  const data = useVida((s) => s.health)!;
  const today = todayInTZ();
  const compare = compareLatest(data);
  const lastDate = compare.reduce((m, c) => (c.date > m ? c.date : m), "");
  const goal = data.goals.find((g) => g.metric === "pilates_week");
  const week = pilatesWeeks(data.pilates, today, 1)[0];
  const streak = goal ? goalStreak(data.pilates, today, goal.target) : 0;
  const next = upcoming(data.appointments, today).slice(0, 3);
  const meds = data.meds.filter((m) => m.active).sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-4" style={sectionVar("saude")}>
      <VidaCard>
        <CardHead title="Bioimpedância" href="/vida/saude/bioimpedancia" link={compare.length ? "Histórico" : "Registrar"} />
        {compare.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nenhuma medição ainda. Digite os valores do relatório para acompanhar a evolução.</p>
        ) : (
          <>
            <p className="text-sm text-muted">Comparação com a medição anterior e com as suas metas · última medição em {formatShortDate(lastDate)}</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {compare.map((c) => {
                const m = metricInfo(c.metric);
                return (
                  <li key={c.metric} className="rounded-2xl bg-surface-2 px-4 py-3">
                    <p className="text-xs text-muted">{m.label}</p>
                    <p className="text-xl font-semibold tabular-nums">{formatMetric(c.metric, c.value)}</p>
                    <p className="text-sm text-muted">
                      {c.previous ? `${formatDelta(c.metric, c.previous.delta)} desde ${formatShortDate(c.previous.date)}` : "Primeira medição"}
                      {c.date !== lastDate && ` · medido em ${formatShortDate(c.date)}`}
                    </p>
                    {c.goal && (
                      <p className="mt-0.5 flex items-center gap-1 text-sm">
                        {c.goal.gap === 0 ? (
                          <>
                            <Check className="size-4 sec-text" aria-hidden /> Meta atingida ({c.goal.direction === "max" ? "até" : "pelo menos"} {formatMetric(c.metric, c.goal.target)})
                          </>
                        ) : (
                          <>
                            Meta {c.goal.direction === "max" ? "até" : "pelo menos"} {formatMetric(c.metric, c.goal.target)}: faltam {formatDelta(c.metric, c.goal.gap).replace("+", "")}
                          </>
                        )}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </VidaCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <VidaCard>
          <CardHead title="Pilates" href="/vida/saude/pilates" link="Registrar aula" />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-surface-2 px-3 py-2.5">
              <span className="block text-xs text-muted">Esta semana</span>
              <span className="block text-xl font-semibold tabular-nums">
                {week.count}
                {goal && <span className="text-base font-normal text-muted"> de {goal.target}</span>}
              </span>
            </div>
            <div className="rounded-2xl bg-surface-2 px-3 py-2.5">
              <span className="block text-xs text-muted">No mês</span>
              <span className="block text-xl font-semibold tabular-nums">{pilatesInMonth(data.pilates, today)}</span>
            </div>
          </div>
          {goal ? (
            <>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--sec-soft)]" role="progressbar" aria-label="Aulas da semana em relação à meta" aria-valuemin={0} aria-valuemax={goal.target} aria-valuenow={week.count}>
                <div className="h-full rounded-full bg-[var(--sec)]" style={{ width: `${Math.min(1, week.count / goal.target) * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted">{streak > 0 ? `${streak} ${streak === 1 ? "semana" : "semanas"} seguidas na meta.` : `Meta: ${goal.target} por semana.`}</p>
            </>
          ) : (
            <p className="mt-2 text-xs text-muted">Defina uma meta semanal na aba Pilates, se quiser.</p>
          )}
        </VidaCard>

        <VidaCard>
          <CardHead title="Próximas consultas" href="/vida/saude/cuidados" link="Ver todas" />
          {next.length === 0 ? (
            <p className="mt-1 text-sm text-muted">Nada marcado.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {next.map((u) => (
                <li key={u.type + u.appointment.id} className="py-2">
                  <span className="block font-medium">{u.label}</span>
                  <span className="block text-sm text-muted">
                    {formatShortDate(u.date)}
                    {u.time ? ` às ${u.time}` : ""} · {inDaysText(u.inDays)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </VidaCard>
      </div>

      <VidaCard>
        <CardHead title="Remédios em uso" href="/vida/saude/cuidados" link="Editar" />
        {meds.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nenhum remédio anotado.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {meds.map((m) => (
              <li key={m.id} className="py-2">
                <span className="block font-medium">{m.name}</span>
                <span className="block text-sm text-muted">{[m.dose, m.schedule].filter(Boolean).join(" · ") || "—"}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted">Como você anotou. O app não sugere nem altera remédio ou dose.</p>
      </VidaCard>

      <p className="px-1 text-xs text-muted">Aqui só há contas com os seus registros (diferenças, contagens). Nenhuma recomendação ou diagnóstico.</p>
    </div>
  );
}
