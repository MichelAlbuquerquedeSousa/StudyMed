"use client";

import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { formatGrade, parseGrade, STATUS_LABEL, type Status } from "@/lib/grades";
import { catVar } from "../ui/icons";
import { fieldBase } from "../ui/form";

/** Abas no topo da área de Provas: "Provas" (calendário) e "Notas" (desempenho). */
export function ProvasTabs({ active }: { active: "provas" | "notas" }) {
  const tab = (href: string, key: "provas" | "notas", label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={clsx("min-h-9 rounded-full px-4 text-sm font-medium leading-9 transition-all", active === key ? "bg-surface text-fg shadow-soft" : "text-muted hover:text-fg")}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Provas e notas" className="mb-4 inline-flex rounded-full border border-line bg-surface-2 p-1">
      {tab("/provas", "provas", "Provas")}
      {tab("/provas/notas", "notas", "Notas")}
    </nav>
  );
}

const STATUS_CAT: Record<Status, Parameters<typeof catVar>[0]> = {
  "sem-regras": "pessoal",
  "em-andamento": "aula",
  aprovada: "estudo",
  recuperacao: "pratica",
  reprovada: "prova",
};

export function StatusChip({ status, className }: { status: Status; className?: string }) {
  return (
    <span className={clsx("tint inline-flex min-h-7 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap", className)} style={catVar(STATUS_CAT[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Campo de nota: aceita vírgula, salva ao sair do campo ou com Enter; avisa se passar da escala. */
export function GradeInput({
  value,
  max,
  onSave,
  label,
  className,
}: {
  value: number | undefined;
  max: number;
  onSave: (v: number | undefined) => void;
  label: string;
  className?: string;
}) {
  const [text, setText] = useState(value === undefined ? "" : formatGrade(value));
  const [error, setError] = useState<string | null>(null);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    // Valor mudou fora deste campo (sincronização): atualiza o texto.
    setPrev(value);
    setText(value === undefined ? "" : formatGrade(value));
  }
  const commit = () => {
    const n = parseGrade(text);
    if (text.trim() && n === null) return setError("Número inválido");
    if (n !== null && (n < 0 || n > max)) return setError(`Entre 0 e ${formatGrade(max)}`);
    setError(null);
    if (n !== (value ?? null)) onSave(n ?? undefined);
  };
  return (
    <span className={clsx("inline-flex flex-col", className)}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        inputMode="decimal"
        placeholder="—"
        aria-label={label}
        aria-invalid={Boolean(error)}
        className={clsx(fieldBase, "w-20 text-center font-semibold tabular-nums", error && "border-accent")}
      />
      {error && <span className="mt-0.5 text-[0.7rem] font-medium text-accent">{error}</span>}
    </span>
  );
}

export const fmt = (n: number | null | undefined) => formatGrade(n ?? null);
