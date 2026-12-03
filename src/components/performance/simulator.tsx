"use client";

import { useState } from "react";
import clsx from "clsx";
import { FlaskConical, RotateCcw } from "lucide-react";
import { parseGrade, simulate, STATUS_LABEL } from "@/lib/grades";
import { toComponents, toRules } from "@/lib/performance";
import type { Assessment, Discipline } from "@/lib/types";
import { Card } from "../ui/card";
import { fieldBase, SecondaryButton } from "../ui/form";
import { catVar } from "../ui/icons";
import { fmt, StatusChip } from "./shared";

/**
 * Simulador: testa notas hipotéticas nas avaliações ainda sem nota.
 * Nada é gravado — as notas oficiais ficam como estão.
 */
export function Simulator({ discipline, list }: { discipline: Discipline; list: Assessment[] }) {
  const pending = list.filter((a) => a.grade === undefined);
  const [values, setValues] = useState<Record<string, string>>({});
  if (pending.length === 0) return null;

  const hypothetical: Record<string, number | null> = {};
  const invalid: string[] = [];
  for (const a of pending) {
    const raw = values[a.id] ?? "";
    if (!raw.trim()) continue;
    const n = parseGrade(raw);
    if (n === null || n < 0 || n > a.maxGrade) invalid.push(a.name);
    else hypothetical[a.id] = n;
  }
  const filled = Object.keys(hypothetical).length;
  const rules = toRules(discipline);
  const r = simulate(toComponents(list), rules, hypothetical);
  const regularPending = pending.filter((a) => !a.isRecovery);
  const allRegularFilled = regularPending.every((a) => hypothetical[a.id] !== undefined);
  const fillAll = (v: string) => setValues(Object.fromEntries(regularPending.map((a) => [a.id, v])));

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <FlaskConical className="size-4 text-muted" /> Simulador
        </h2>
        <span className="tint-soft rounded-full px-2.5 py-0.5 text-xs font-medium" style={catVar("tutoria")}>
          não altera suas notas
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Preencher as que faltam com:</span>
        {["5", "6", "7", "8", "9", "10"].map((v) => (
          <button key={v} type="button" onClick={() => fillAll(v)} className="min-h-9 min-w-9 rounded-full border border-line px-2.5 font-semibold tabular-nums hover:bg-surface-2">
            {v}
          </button>
        ))}
        <SecondaryButton onClick={() => setValues({})} disabled={!Object.keys(values).length} aria-label="Limpar simulação">
          <RotateCcw className="size-4" />
        </SecondaryButton>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {pending.map((a) => (
          <li key={a.id} className={clsx("flex items-center gap-3 rounded-xl border border-line px-3 py-2", a.isRecovery && "bg-surface-2/60")}>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{a.name}</p>
              <p className="text-xs text-muted">{a.isRecovery ? "recuperação" : a.weight !== undefined ? `vale ${fmt(a.weight)}` : "valor não informado"}</p>
            </div>
            <input
              value={values[a.id] ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, [a.id]: e.target.value }))}
              inputMode="decimal"
              placeholder="?"
              aria-label={`Nota simulada de ${a.name}`}
              className={clsx(fieldBase, "w-20 text-center font-semibold tabular-nums", invalid.includes(a.name) && "border-accent")}
            />
          </li>
        ))}
      </ul>

      <div className="tint-soft rounded-2xl p-4" style={catVar("tutoria")} aria-live="polite">
        {invalid.length > 0 ? (
          <p className="text-sm font-medium">Nota fora da escala em: {invalid.join(", ")}.</p>
        ) : filled === 0 ? (
          <p className="text-sm">Digite notas hipotéticas nas avaliações que faltam para ver o resultado.</p>
        ) : r.issues.some((i) => /Valor não informado|Média de aprovação/.test(i)) ? (
          <p className="text-sm">A simulação depende de informações ainda não cadastradas: {r.issues.filter((i) => /Valor não informado|Média de aprovação/.test(i)).join("; ")}.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div>
              <p className="text-xs font-medium opacity-75">{allRegularFilled ? "Média final simulada" : "Média com o que foi simulado"}</p>
              <p className="text-3xl font-semibold tabular-nums">{fmt(r.finalAverage ?? r.guaranteedAverage)}</p>
            </div>
            <div className="space-y-1 text-sm">
              <StatusChip status={r.status} />
              {!allRegularFilled && <p className="opacity-80">Faltam notas em {regularPending.filter((a) => hypothetical[a.id] === undefined).map((a) => a.name).join(", ")}.</p>}
              {r.neededOnRecovery !== null && r.status === "recuperacao" && <p className="opacity-80">Precisaria de {fmt(r.neededOnRecovery)} na recuperação.</p>}
            </div>
          </div>
        )}
        <p className="sr-only">{STATUS_LABEL[r.status]}</p>
      </div>
    </Card>
  );
}
