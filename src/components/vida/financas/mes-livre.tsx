"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Copy, PiggyBank, RotateCcw, Settings2, Upload } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import {
  accountsForMonth,
  addMonths,
  copyFromPrevious,
  daysLeft,
  formatBRL,
  hasData,
  history,
  KIND_LABEL,
  monthLabel,
  monthOf,
  perDay,
  previousAmount,
  savedUntil,
  summarize,
  valueOf,
  type FinData,
  type MonthSummary,
} from "@/lib/financas";
import { todayInTZ } from "@/lib/time";
import { useVida } from "@/store/vida-store";
import { VidaCard } from "../vida-ui";
import { MoneyInput } from "./fin-ui";

const pct = (x: number) => `${Math.round(x * 100)}%`;
/** "dezembro de 2026" → "Dezembro de 2026" (só a primeira letra). */
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function MesLivre() {
  const fin = useVida((s) => s.fin)!;
  const today = todayInTZ();
  const [month, setMonth] = useState(monthOf(today));
  const s = useMemo(() => summarize(fin, month), [fin, month]);
  const empty = !hasData(fin, month);
  const nothingAtAll = fin.accounts.length === 0 && fin.months.length === 0;

  return (
    <div className="space-y-4" style={sectionVar("financas")}>
      <MonthNav month={month} setMonth={setMonth} current={monthOf(today)} />

      {nothingAtAll && (
        <VidaCard>
          <p className="font-semibold">Comece por aqui</p>
          <p className="mt-1 text-sm text-muted">Traga os dados da ferramenta antiga “Meu mês livre” ou cadastre suas contas em Ajustes.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/vida/financas/importar" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-fg">
              <Upload className="size-4" /> Importar da ferramenta antiga
            </Link>
            <Link href="/vida/financas/ajustes" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
              <Settings2 className="size-4" /> Cadastrar contas
            </Link>
          </div>
        </VidaCard>
      )}

      {empty && !nothingAtAll && <EmptyMonth fin={fin} month={month} />}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-4">
          <FreeHero s={s} today={today} />
          <IncomeAndBills fin={fin} month={month} s={s} />
        </div>
        <div className="space-y-4">
          <Reserve fin={fin} month={month} s={s} />
          <PaidBlock fin={fin} month={month} s={s} />
          <Saved fin={fin} month={month} />
        </div>
      </div>

      <History fin={fin} month={month} onPick={setMonth} />
    </div>
  );
}

function MonthNav({ month, setMonth, current }: { month: string; setMonth: (m: string) => void; current: string }) {
  return (
    <nav aria-label="Mês" className="flex items-center gap-2">
      <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior" className="grid size-11 place-items-center rounded-full border border-line bg-surface hover:bg-surface-2">
        <ChevronLeft className="size-5" />
      </button>
      <h2 className="min-w-0 flex-1 text-center text-lg font-semibold sm:flex-none sm:px-3" aria-live="polite">
        {cap(monthLabel(month))}
      </h2>
      <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês" className="grid size-11 place-items-center rounded-full border border-line bg-surface hover:bg-surface-2">
        <ChevronRight className="size-5" />
      </button>
      {month !== current && (
        <button type="button" onClick={() => setMonth(current)} className="min-h-11 rounded-full px-3 text-sm font-medium sec-text hover:bg-[var(--sec-soft)]">
          Mês atual
        </button>
      )}
    </nav>
  );
}

function EmptyMonth({ fin, month }: { fin: FinData; month: string }) {
  const copy = useVida((s) => s.copyPrevious);
  const c = copyFromPrevious(fin, month);
  return (
    <VidaCard className="flex flex-wrap items-center justify-between gap-3 border-dashed">
      <p className="text-sm text-muted">
        <strong className="font-medium text-fg">Este mês ainda está vazio.</strong>{" "}
        {c ? `Dá para começar com os valores de ${monthLabel(addMonths(month, -1))}.` : "Preencha a renda e os valores das contas abaixo."}
      </p>
      {c && (
        <button type="button" onClick={() => copy(month)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-accent-fg">
          <Copy className="size-4" /> Copiar valores do mês anterior
        </button>
      )}
    </VidaCard>
  );
}

function FreeHero({ s, today }: { s: MonthSummary; today: string }) {
  const day = perDay(s, today);
  const left = daysLeft(s.month, today);
  const isCurrent = s.month === monthOf(today);
  const negative = s.free < 0;
  return (
    <VidaCard className={clsx(negative && "border-[var(--vida-crise)] bg-[var(--vida-crise-soft)]")}>
      {negative ? (
        <>
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--vida-crise)]">
            <AlertTriangle className="size-4" aria-hidden /> Faltam para cobrir as contas
          </p>
          <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums md:text-5xl">{formatBRL(-s.free)}</p>
          <p className="mt-2 text-sm text-muted">A renda não cobre as contas{s.reserve > 0 ? " e a reserva" : ""} deste mês.</p>
        </>
      ) : (
        <>
          <p className="text-sm font-semibold sec-text">Livre para gastar</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums md:text-5xl">{formatBRL(s.free)}</p>
          <p className="mt-2 text-sm text-muted">
            {day
              ? `≈ ${formatBRL(day.value)} por dia ${day.days === 1 ? "no último dia do mês" : isCurrent ? `nos ${day.days} dias que restam` : `nos ${day.days} dias do mês`}`
              : left === 0 && s.income > 0
                ? "Mês encerrado."
                : s.income === 0
                  ? "Informe a renda do mês para ver quanto sobra."
                  : "Nada sobra depois das contas e da reserva."}
          </p>
        </>
      )}
      <CompositionBar s={s} />
    </VidaCard>
  );
}

/** Para onde vai a renda: contas + reserva + livre (barra de 100%, com legenda e valores). */
function CompositionBar({ s }: { s: MonthSummary }) {
  if (s.income <= 0 && s.bills <= 0) return null;
  const base = Math.max(s.income, s.bills + s.reserve);
  const parts = [
    { key: "contas", label: "Contas", value: s.bills, color: "var(--sec)" },
    { key: "reserva", label: "Reserva", value: s.reserve, color: "color-mix(in oklab, var(--sec) 50%, var(--surface))" },
    { key: "livre", label: "Livre", value: Math.max(0, s.free), color: "var(--sec-soft)" },
  ];
  return (
    <div className="mt-5">
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`Contas e reserva usam ${pct(s.committed)} da renda`}>
        {parts.map((p) =>
          p.value > 0 ? <span key={p.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(p.value / base) * 100}%`, background: p.color }} /> : null,
        )}
      </div>
      <p className="mt-2 text-sm">
        <strong className="font-semibold tabular-nums">{pct(s.committed)}</strong> <span className="text-muted">da renda vai para contas e reserva</span>
      </p>
      <ul className="mt-2 grid grid-cols-3 gap-2 text-xs">
        {parts.map((p) => (
          <li key={p.key} className="flex min-w-0 items-start gap-1.5">
            <span aria-hidden className="mt-0.5 size-2.5 shrink-0 rounded-sm ring-1 ring-line" style={{ background: p.color }} />
            <span className="min-w-0">
              <span className="block text-muted">{p.label}</span>
              <span className="block font-medium tabular-nums">{formatBRL(p.value)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function IncomeAndBills({ fin, month, s }: { fin: FinData; month: string; s: MonthSummary }) {
  const setField = useVida((st) => st.setMonthField);
  const setAmount = useVida((st) => st.setAmount);
  const togglePaid = useVida((st) => st.togglePaid);
  const accounts = accountsForMonth(fin, month);
  const prevIncome = [...fin.months].filter((m) => m.month < month && m.income !== undefined).sort((a, b) => b.month.localeCompare(a.month))[0]?.income;
  const fmtPh = (n: number | undefined) => (n === undefined ? "0,00" : n.toFixed(2).replace(".", ","));

  return (
    <VidaCard>
      <MoneyInput label="Renda do mês" value={fin.months.find((m) => m.month === month)?.income} placeholder={fmtPh(prevIncome)} onCommit={(v) => setField(month, "income", v)} />

      <div className="mt-5 mb-2 flex items-baseline justify-between gap-2">
        <h3 className="font-semibold">Contas</h3>
        <Link href="/vida/financas/ajustes#contas" className="text-sm text-muted underline-offset-2 hover:underline">
          Editar contas
        </Link>
      </div>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted">
          Nenhuma conta cadastrada.{" "}
          <Link href="/vida/financas/ajustes#contas" className="font-medium underline">
            Cadastrar
          </Link>
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {accounts.map((a) => {
            const v = valueOf(fin, a.id, month);
            const prev = previousAmount(fin, a.id, month);
            return (
              <li key={a.id} className="flex items-center gap-2 py-2.5">
                <button
                  type="button"
                  onClick={() => togglePaid(a.id, month)}
                  aria-pressed={Boolean(v?.paid)}
                  aria-label={`${a.name}: ${v?.paid ? "paga" : "não paga"}`}
                  title={v?.paid ? "Paga — toque para desmarcar" : "Marcar como paga"}
                  className={clsx(
                    "grid size-10 shrink-0 place-items-center rounded-full border transition-colors",
                    v?.paid ? "border-transparent bg-[var(--sec)] text-[var(--surface)]" : "border-line text-transparent hover:text-muted",
                  )}
                >
                  <Check className="size-5" strokeWidth={2.5} />
                </button>
                <span className="min-w-0 flex-1">
                  <span className={clsx("block truncate font-medium", v?.paid && "text-muted line-through decoration-1")}>{a.name}</span>
                  <span className="block text-xs text-muted">
                    {KIND_LABEL[a.kind]}
                    {a.archived && " · removida"}
                  </span>
                </span>
                <MoneyInput
                  hideLabel
                  label={`Valor de ${a.name} em ${monthLabel(month)}`}
                  className="w-36 shrink-0"
                  value={v?.amount}
                  placeholder={fmtPh(prev)}
                  onCommit={(n) => setAmount(a.id, month, n)}
                />
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 flex justify-between border-t border-line pt-3 font-medium">
        <span>Total das contas</span>
        <span className="tabular-nums">{formatBRL(s.bills)}</span>
      </p>
      {accounts.length > 0 && <p className="mt-1 text-xs text-muted">O valor apagado em cada campo é o do mês anterior, para comparar.</p>}
    </VidaCard>
  );
}

function Reserve({ fin, month, s }: { fin: FinData; month: string; s: MonthSummary }) {
  const setField = useVida((st) => st.setMonthField);
  const limited = s.reserveAuto < s.reserveIdeal;
  return (
    <VidaCard>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-semibold">
            <PiggyBank className="size-5 sec-text" aria-hidden /> Guardar este mês
          </h3>
          <p className="mt-0.5 text-sm text-muted">{s.reserveIsManual ? "Valor escolhido por você." : `Automático: ${fin.settings.reservePct.toLocaleString("pt-BR")}% da renda.`}</p>
        </div>
        <p className="text-xl font-semibold tabular-nums">{formatBRL(s.reserve)}</p>
      </div>
      <MoneyInput
        className="mt-3"
        label="Outro valor (opcional)"
        value={fin.months.find((m) => m.month === month)?.reserveManual}
        placeholder={s.reserveAuto.toFixed(2).replace(".", ",")}
        onCommit={(v) => setField(month, "reserveManual", v)}
        hint={
          s.reserveIsManual
            ? `O automático seria ${formatBRL(s.reserveAuto)}.`
            : limited
              ? `O ideal seria ${formatBRL(s.reserveIdeal)}, mas só sobram ${formatBRL(Math.max(0, s.income - s.bills))} depois das contas.`
              : "Deixe vazio para usar o automático."
        }
      />
      {s.reserveIsManual && (
        <button type="button" onClick={() => setField(month, "reserveManual", undefined)} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium sec-text hover:bg-[var(--sec-soft)]">
          <RotateCcw className="size-4" /> Voltar ao automático
        </button>
      )}
    </VidaCard>
  );
}

function PaidBlock({ fin, month, s }: { fin: FinData; month: string; s: MonthSummary }) {
  const setField = useVida((st) => st.setMonthField);
  const m = fin.months.find((x) => x.month === month);
  return (
    <VidaCard>
      <h3 className="font-semibold">Contas pagas</h3>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat label="Já paguei" value={formatBRL(s.paid)} />
        <Stat label="Falta pagar" value={formatBRL(s.toPay)} />
      </div>
      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--sec-soft)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.paidPct * 100)} aria-label="Contas pagas">
        <div className="h-full rounded-full bg-[var(--sec)] transition-[width] duration-500" style={{ width: `${s.paidPct * 100}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted">{s.bills > 0 ? `${pct(s.paidPct)} das contas do mês` : "Sem contas lançadas neste mês."}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <MoneyInput
          label="Quanto já paguei"
          value={m?.paidManual}
          placeholder={s.paidAuto.toFixed(2).replace(".", ",")}
          onCommit={(v) => setField(month, "paidManual", v)}
          hint={s.paidIsManual ? "Valor digitado. Apague para somar as contas marcadas." : "Vazio = soma das contas marcadas."}
        />
        <MoneyInput label="Saldo no banco" allowNegative value={m?.bankBalance} placeholder="opcional" onCommit={(v) => setField(month, "bankBalance", v)} hint="Quanto tem na conta agora." />
      </div>
      {s.bankAfterBills !== undefined && (
        <p
          className={clsx("mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-sm", s.bankAfterBills >= 0 ? "bg-[var(--sec-soft)]" : "bg-[var(--vida-crise-soft)]")}
          role="status"
        >
          {s.bankAfterBills >= 0 ? <Check className="mt-0.5 size-4 shrink-0 sec-text" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--vida-crise)]" aria-hidden />}
          <span>
            {s.bankAfterBills >= 0 ? (
              <>
                O saldo cobre o que falta pagar. <strong className="font-semibold">Sobram {formatBRL(s.bankAfterBills)}</strong> depois das contas.
              </>
            ) : (
              <>
                O saldo não cobre o que falta pagar. <strong className="font-semibold">Faltam {formatBRL(-s.bankAfterBills)}</strong>.
              </>
            )}
          </span>
        </p>
      )}
    </VidaCard>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 px-3 py-2.5">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Saved({ fin, month }: { fin: FinData; month: string }) {
  const saved = savedUntil(fin, month);
  const { savedBase, savedSince } = fin.settings;
  return (
    <VidaCard>
      <h3 className="font-semibold">Dinheiro guardado</h3>
      {saved ? (
        <>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{formatBRL(saved.total)}</p>
          <p className="mt-1 text-sm text-muted">
            {formatBRL(saved.base)} no início de {monthLabel(savedSince!)} + {formatBRL(saved.reserves)} de reservas ({saved.months} {saved.months === 1 ? "mês" : "meses"}).
          </p>
        </>
      ) : savedBase !== undefined && savedSince ? (
        <p className="mt-1 text-sm text-muted">O valor guardado começa a contar em {monthLabel(savedSince)}.</p>
      ) : (
        <p className="mt-1 text-sm text-muted">
          Informe quanto você já tem guardado em{" "}
          <Link href="/vida/financas/ajustes#guardado" className="font-medium underline">
            Ajustes
          </Link>{" "}
          para acompanhar o total com as reservas de cada mês.
        </p>
      )}
    </VidaCard>
  );
}

/** Últimos 12 meses: barras do "livre" (renda − contas − reserva) + tabela com os números. */
function History({ fin, month, onPick }: { fin: FinData; month: string; onPick: (m: string) => void }) {
  const rows = history(fin, month);
  const [hover, setHover] = useState<string | null>(null);
  if (rows.length === 0) return null;
  const maxPos = Math.max(0, ...rows.map((r) => r.free));
  const maxNeg = Math.max(0, ...rows.map((r) => -r.free));
  const span = maxPos + maxNeg || 1;
  const H = 140;
  const posH = (maxPos / span) * H;
  const active = rows.find((r) => r.month === hover);

  return (
    <VidaCard>
      <h3 className="font-semibold">Últimos 12 meses</h3>
      <p className="text-sm text-muted">Quanto ficou livre em cada mês (só meses com dados). Toque em um mês para abri-lo.</p>

      <div className="relative mt-4" onMouseLeave={() => setHover(null)}>
        <div className="relative flex items-stretch gap-1.5" style={{ height: H }}>
          <span aria-hidden className="absolute inset-x-0 border-t border-line" style={{ top: posH }} />
          {rows.map((r) => {
            const h = (Math.abs(r.free) / span) * H;
            const on = r.month === hover || (hover === null && r.month === month);
            return (
              <button
                key={r.month}
                type="button"
                onClick={() => onPick(r.month)}
                onMouseEnter={() => setHover(r.month)}
                onFocus={() => setHover(r.month)}
                onBlur={() => setHover(null)}
                aria-label={`${monthLabel(r.month)}: livre ${formatBRL(r.free)}`}
                className="relative min-w-0 flex-1 rounded-md outline-offset-2"
              >
                <span
                  aria-hidden
                  className={clsx("absolute left-1/2 w-[70%] max-w-12 -translate-x-1/2 transition-opacity", r.free >= 0 ? "rounded-t-[4px]" : "rounded-b-[4px]", on ? "opacity-100" : "opacity-60")}
                  style={{ background: "var(--sec)", height: Math.max(h, r.free === 0 ? 0 : 2), ...(r.free >= 0 ? { bottom: H - posH } : { top: posH }) }}
                />
              </button>
            );
          })}
        </div>
        <div className="mt-1.5 flex gap-1.5">
          {rows.map((r) => (
            <span key={r.month} className={clsx("min-w-0 flex-1 truncate text-center text-[0.7rem]", r.month === month ? "font-semibold" : "text-muted")}>
              {monthLabel(r.month, true)}
            </span>
          ))}
        </div>
        {active && (
          <div className="pointer-events-none absolute top-0 right-0 z-10 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-[var(--shadow)]" role="status">
            <p className="font-semibold">{cap(monthLabel(active.month))}</p>
            <p className="tabular-nums">Renda {formatBRL(active.income)}</p>
            <p className="tabular-nums">Contas {formatBRL(active.bills)}</p>
            <p className="font-medium tabular-nums">Livre {formatBRL(active.free)}</p>
          </div>
        )}
      </div>

      <div className="relative mt-4 overflow-x-auto">
        <table className="w-full min-w-[20rem] text-sm">
          <caption className="sr-only">Histórico mensal</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="py-2 font-medium">Mês</th>
              <th scope="col" className="py-2 text-right font-medium">Renda</th>
              <th scope="col" className="py-2 text-right font-medium">Contas</th>
              <th scope="col" className="py-2 text-right font-medium">Livre</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {[...rows].reverse().map((r) => (
              <tr key={r.month} className={clsx(r.month === month && "font-semibold")}>
                <th scope="row" className="py-2 text-left font-[inherit]">
                  <button type="button" onClick={() => onPick(r.month)} className="min-h-9 hover:underline">
                    {monthLabel(r.month, true)}
                  </button>
                </th>
                <td className="py-2 text-right tabular-nums">{formatBRL(r.income)}</td>
                <td className="py-2 text-right tabular-nums">{formatBRL(r.bills)}</td>
                <td className={clsx("py-2 text-right tabular-nums", r.free < 0 && "text-[var(--vida-crise)]")}>{formatBRL(r.free)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </VidaCard>
  );
}
