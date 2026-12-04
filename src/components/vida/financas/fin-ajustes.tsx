"use client";

import Link from "next/link";
import { useState } from "react";
import { ArchiveRestore, ArrowDown, ArrowUp, Download, Plus, Trash2, Upload } from "lucide-react";
import { exportLegacy, KIND_LABEL, monthLabel, type AccountKind, type FinAccount } from "@/lib/financas";
import { useVida } from "@/store/vida-store";
import { fieldBase, fieldClass, SecondaryButton } from "../../ui/form";
import { VidaCard } from "../vida-ui";
import { MoneyInput } from "./fin-ui";

const KINDS = Object.entries(KIND_LABEL) as [AccountKind, string][];

export function FinAjustes() {
  const fin = useVida((s) => s.fin)!;
  const save = useVida((s) => s.saveFinSettings);
  const [pctText, setPctText] = useState<string | null>(null);
  const [pctError, setPctError] = useState<string | null>(null);
  const active = fin.accounts.filter((a) => !a.archived).sort((a, b) => a.position - b.position);
  const archived = fin.accounts.filter((a) => a.archived);

  return (
    <div className="space-y-4">
      <VidaCard>
        <h2 className="font-semibold">Reserva automática</h2>
        <p className="mt-1 text-sm text-muted">Quanto da renda guardar por mês. Nunca passa do que sobra depois das contas.</p>
        <label className="mt-3 flex items-center gap-2">
          <span className="sr-only">Porcentagem da renda</span>
          <input
            inputMode="decimal"
            className={`${fieldBase} w-24 text-right tabular-nums`}
            value={pctText ?? fin.settings.reservePct.toLocaleString("pt-BR")}
            onFocus={() => setPctText(fin.settings.reservePct.toLocaleString("pt-BR"))}
            onChange={(e) => setPctText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            onBlur={() => {
              if (pctText === null) return;
              const n = Number(pctText.replace("%", "").replace(",", ".").trim());
              setPctText(null);
              if (!Number.isFinite(n) || n < 0 || n > 100) return setPctError("Use um número de 0 a 100.");
              setPctError(null);
              if (n !== fin.settings.reservePct) save({ reservePct: Math.round(n * 100) / 100 });
            }}
            aria-invalid={Boolean(pctError)}
          />
          <span className="font-medium">% da renda</span>
        </label>
        {pctError && (
          <p role="alert" className="mt-1 text-xs font-medium text-[var(--vida-crise)]">
            {pctError}
          </p>
        )}
      </VidaCard>

      <VidaCard id="guardado" className="scroll-mt-20">
        <h2 className="font-semibold">Dinheiro já guardado</h2>
        <p className="mt-1 text-sm text-muted">O total guardado soma este valor com a reserva de cada mês, a partir do mês escolhido.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <MoneyInput label="Valor guardado" value={fin.settings.savedBase} placeholder="0,00" onCommit={(v) => save({ savedBase: v })} />
          <label className="block min-w-0 text-sm font-medium text-muted">
            No início de
            <input
              type="month"
              className={`${fieldClass} mt-1`}
              value={fin.settings.savedSince ?? ""}
              onChange={(e) => save({ savedSince: /^\d{4}-\d{2}$/.test(e.target.value) ? e.target.value : undefined })}
            />
          </label>
        </div>
        {fin.settings.savedBase !== undefined && !fin.settings.savedSince && <p className="mt-2 text-xs text-muted">Escolha o mês para o total aparecer.</p>}
        {fin.settings.savedSince && <p className="mt-2 text-xs text-muted">Contando desde {monthLabel(fin.settings.savedSince)}.</p>}
      </VidaCard>

      <VidaCard id="contas" className="scroll-mt-20">
        <h2 className="font-semibold">Contas</h2>
        <p className="mt-1 text-sm text-muted">Valem para todos os meses; o valor você preenche em cada mês.</p>
        {active.length > 0 && (
          <ul className="mt-3 divide-y divide-line">
            {active.map((a, i) => (
              <AccountRow key={a.id} a={a} first={i === 0} last={i === active.length - 1} />
            ))}
          </ul>
        )}
        <NewAccount />
        {archived.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-muted">Removidas (continuam no histórico)</h3>
            <ul className="mt-1 divide-y divide-line">
              {archived.map((a) => (
                <li key={a.id} className="flex min-h-12 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm">{a.name}</span>
                  <SecondaryButton onClick={() => useVida.getState().updateAccount(a.id, { archived: false })}>
                    <ArchiveRestore className="size-4" /> Restaurar
                  </SecondaryButton>
                </li>
              ))}
            </ul>
          </div>
        )}
      </VidaCard>

      <VidaCard>
        <h2 className="font-semibold">Importar e backup</h2>
        <p className="mt-1 text-sm text-muted">Traga dados da ferramenta antiga “Meu mês livre” ou de um backup.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/vida/financas/importar" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
            <Upload className="size-4" /> Importar dados
          </Link>
          <Backup />
        </div>
      </VidaCard>
    </div>
  );
}

function AccountRow({ a, first, last }: { a: FinAccount; first: boolean; last: boolean }) {
  const update = useVida((s) => s.updateAccount);
  const move = useVida((s) => s.moveAccount);
  const remove = useVida((s) => s.removeAccount);
  const hasValues = useVida((s) => s.fin!.values.some((v) => v.accountId === a.id && (v.amount !== undefined || v.paid)));
  const [name, setName] = useState<string | null>(null);
  return (
    <li className="flex flex-wrap items-center gap-2 py-2.5">
      <input
        aria-label="Nome da conta"
        className={`${fieldBase} min-w-40 flex-1`}
        maxLength={80}
        value={name ?? a.name}
        onFocus={() => setName(a.name)}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={() => {
          if (name !== null && name.trim() && name.trim() !== a.name) update(a.id, { name });
          setName(null);
        }}
      />
      <select aria-label={`Tipo de ${a.name}`} className={`${fieldBase} w-44`} value={a.kind} onChange={(e) => update(a.id, { kind: e.target.value as AccountKind })}>
        {KINDS.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
      <span className="flex">
        <IconBtn label={`Subir ${a.name}`} disabled={first} onClick={() => move(a.id, -1)}>
          <ArrowUp className="size-4" />
        </IconBtn>
        <IconBtn label={`Descer ${a.name}`} disabled={last} onClick={() => move(a.id, 1)}>
          <ArrowDown className="size-4" />
        </IconBtn>
        <IconBtn
          label={`Remover ${a.name}`}
          onClick={() => {
            const msg = hasValues
              ? `Remover “${a.name}”? Ela some dos próximos meses, mas os meses em que já tem valor continuam iguais.`
              : `Apagar “${a.name}”?`;
            if (confirm(msg)) remove(a.id);
          }}
        >
          <Trash2 className="size-4" />
        </IconBtn>
      </span>
    </li>
  );
}

function IconBtn({ label, children, ...rest }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} title={label} className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30" {...rest}>
      {children}
    </button>
  );
}

function NewAccount() {
  const add = useVida((s) => s.addAccount);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AccountKind>("fixa");
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        add(name, kind);
        setName("");
      }}
    >
      <input aria-label="Nome da nova conta" placeholder="Nova conta (ex.: Aluguel)" maxLength={80} className={`${fieldBase} min-w-40 flex-1`} value={name} onChange={(e) => setName(e.target.value)} />
      <select aria-label="Tipo da nova conta" className={`${fieldBase} w-44`} value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
        {KINDS.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
      <button type="submit" disabled={!name.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-accent-fg disabled:opacity-50">
        <Plus className="size-4" /> Adicionar
      </button>
    </form>
  );
}

/** Backup no formato da ferramenta antiga. Mostrado na tela para copiar (nada é gravado no aparelho). */
function Backup() {
  const [text, setText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <SecondaryButton onClick={() => setText(text ? null : exportLegacy(useVida.getState().fin!))} aria-expanded={text !== null}>
        <Download className="size-4" /> {text ? "Esconder backup" : "Ver backup"}
      </SecondaryButton>
      {text && (
        <div className="w-full">
          <textarea readOnly aria-label="Backup das finanças" className={`${fieldClass} h-48 py-2 font-mono text-xs`} value={text} onFocus={(e) => e.currentTarget.select()} />
          <div className="mt-2 flex items-center gap-3">
            <SecondaryButton
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              Copiar
            </SecondaryButton>
            {copied && (
              <span role="status" className="text-sm text-muted">
                Copiado.
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted">Guarde em um lugar seguro. Para restaurar, cole em “Importar dados”.</p>
        </div>
      )}
    </>
  );
}
