"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { applyImport, formatBRL, monthLabel, parseLegacy, planImport, STARTING_DATA, summarize, type ImportPlan } from "@/lib/financas";
import { useVida } from "@/store/vida-store";
import { fieldClass, PrimaryButton, SecondaryButton } from "../../ui/form";
import { VidaCard } from "../vida-ui";

/** Importar da ferramenta antiga (ou de um backup): colar → conferir → confirmar. */
export function FinImportar() {
  const runImport = useVida((s) => s.runImport);
  const [text, setText] = useState(STARTING_DATA);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (done)
    return (
      <VidaCard>
        <p className="flex items-center gap-2 font-semibold">
          <Check className="size-5 sec-text" /> Dados importados
        </p>
        <Link href="/vida/financas" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-fg">
          Ver Meu mês livre
        </Link>
      </VidaCard>
    );

  const fin = useVida.getState().fin!;
  const preview = plan ? applyImport(fin, plan) : null;

  return (
    <div className="space-y-4">
      <VidaCard>
        <label htmlFor="import-json" className="font-semibold">
          Dados para importar
        </label>
        <p className="mt-1 text-sm text-muted">Já preenchido com os dados que você enviou da ferramenta antiga. Também aceita um backup copiado em Ajustes.</p>
        <textarea
          id="import-json"
          className={`${fieldClass} mt-3 h-40 py-2 font-mono text-xs`}
          value={text}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            setPlan(null);
            setError(null);
          }}
        />
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-[var(--vida-crise)]">
            {error}
          </p>
        )}
        {!plan && (
          <SecondaryButton
            className="mt-3"
            onClick={() => {
              try {
                setPlan(planImport(fin, parseLegacy(text), () => crypto.randomUUID()));
                setError(null);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Conferir antes de importar
          </SecondaryButton>
        )}
      </VidaCard>

      {plan && preview && (
        <VidaCard aria-labelledby="preview-title">
          <h2 id="preview-title" className="font-semibold">
            O que será importado
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            <li>
              Contas: <strong className="font-medium">{plan.accounts.filter((a) => !fin.accounts.some((x) => x.id === a.id)).length} novas</strong>
              {plan.reused > 0 && `, ${plan.reused} já existiam (mesmo nome, reaproveitadas)`}
            </li>
            <li>
              Reserva automática: <strong className="font-medium">{plan.settings.reservePct.toLocaleString("pt-BR")}% da renda</strong>
            </li>
            {plan.settings.savedBase !== undefined && (
              <li>
                Dinheiro guardado: <strong className="font-medium">{formatBRL(plan.settings.savedBase)}</strong>
                {plan.settings.savedSince && ` no início de ${monthLabel(plan.settings.savedSince)}`}
              </li>
            )}
          </ul>
          {plan.months.length > 0 && (
            <div className="relative mt-3 overflow-x-auto">
              <table className="w-full min-w-[22rem] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th scope="col" className="py-2 font-medium">Mês</th>
                    <th scope="col" className="py-2 text-right font-medium">Renda</th>
                    <th scope="col" className="py-2 text-right font-medium">Contas</th>
                    <th scope="col" className="py-2 text-right font-medium">Reserva</th>
                    <th scope="col" className="py-2 text-right font-medium">Livre</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {plan.months.map((m) => {
                    const s = summarize(preview, m.month);
                    return (
                      <tr key={m.month}>
                        <th scope="row" className="py-2 text-left font-medium capitalize">
                          {monthLabel(m.month, true)}
                        </th>
                        <td className="py-2 text-right tabular-nums">{formatBRL(s.income)}</td>
                        <td className="py-2 text-right tabular-nums">{formatBRL(s.bills)}</td>
                        <td className="py-2 text-right tabular-nums">{formatBRL(s.reserve)}</td>
                        <td className="py-2 text-right tabular-nums">{formatBRL(s.free)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {plan.overwrites.length > 0 && (
            <p className="mt-3 flex gap-2 rounded-2xl bg-[var(--vida-crise-soft)] px-3 py-2.5 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--vida-crise)]" aria-hidden />
              <span>
                Já existem dados em {plan.overwrites.map((m) => monthLabel(m)).join(", ")}. Renda, reserva, pago e saldo desses meses serão substituídos pelos importados.
              </span>
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <PrimaryButton
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await runImport(plan);
                setBusy(false);
                if (ok) setDone(true);
              }}
            >
              {busy ? "Importando…" : "Confirmar importação"}
            </PrimaryButton>
            <SecondaryButton onClick={() => setPlan(null)}>Voltar</SecondaryButton>
          </div>
        </VidaCard>
      )}
    </div>
  );
}
