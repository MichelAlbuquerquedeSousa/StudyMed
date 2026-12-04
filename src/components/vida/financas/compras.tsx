"use client";

import { useState } from "react";
import clsx from "clsx";
import { Check, ExternalLink, Pencil, PiggyBank, Plus, RotateCcw, ScanSearch, ShoppingBag, Trash2 } from "lucide-react";
import { cleanLink, CUTS, planPurchases, PRIORITY_LABEL, speedUp, suggestedBudget, xray, type Priority, type Purchase, type PurchasePlan, type XRay } from "@/lib/compras";
import { formatBRL, formatInput, monthLabel, monthOf, parseMoney } from "@/lib/financas";
import { formatShortDate, todayInTZ } from "@/lib/time";
import { sectionVar } from "@/lib/areas";
import { useVida } from "@/store/vida-store";
import { Field, fieldClass, FormError, PrimaryButton, SecondaryButton } from "../../ui/form";
import { Segmented } from "../../ui/segmented";
import { Sheet } from "../../ui/sheet";
import { VidaCard } from "../vida-ui";
import { MoneyInput } from "./fin-ui";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const meses = (n: number) => `${n} ${n === 1 ? "mês" : "meses"}`;

export function Compras() {
  const fin = useVida((s) => s.fin)!;
  const purchases = useVida((s) => s.purchases);
  const [editing, setEditing] = useState<Purchase | "new" | null>(null);
  const today = todayInTZ();

  if (!purchases)
    return (
      <VidaCard>
        <p className="font-semibold">Falta criar a tabela de compras</p>
        <p className="mt-1 text-sm text-muted">
          No Supabase, abra o SQL Editor, cole o arquivo <code>supabase/migrations/0005_compras.sql</code> e clique em Run. Depois volte aqui.
        </p>
      </VidaCard>
    );

  const plans = planPurchases(purchases, fin, today);
  const bought = purchases.filter((p) => p.boughtOn).sort((a, b) => b.boughtOn!.localeCompare(a.boughtOn!));
  const suggestion = suggestedBudget(fin, today);
  const x = xray(fin, monthOf(today));

  return (
    <div className="space-y-4" style={sectionVar("financas")}>
      <VidaCard className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold sec-text">Falta juntar</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{formatBRL(plans.reduce((s, p) => s + p.remaining, 0))}</p>
          <p className="mt-1 max-w-prose text-sm text-muted">
            {suggestion
              ? `Sugestão: ${formatBRL(suggestion.value)} por mês — a média do que ficou livre em ${suggestion.months.map((m) => monthLabel(m, true)).join(", ")}. Itens sem valor próprio dividem essa sugestão.`
              : "Preencha o Mês livre para receber uma sugestão de quanto separar por mês."}
          </p>
        </div>
        <PrimaryButton onClick={() => setEditing("new")} className="inline-flex items-center gap-2">
          <Plus className="size-5" /> Nova compra
        </PrimaryButton>
      </VidaCard>

      {plans.length === 0 ? (
        <VidaCard className="border-dashed text-center">
          <ShoppingBag className="mx-auto size-8 text-muted" aria-hidden />
          <p className="mt-2 font-medium">Nenhuma compra planejada</p>
          <p className="text-sm text-muted">Adicione algo que você quer comprar para ver quando dá para comprar.</p>
        </VidaCard>
      ) : (
        <ul className="space-y-3">
          {plans.map((p) => (
            <PurchaseCard key={p.purchase.id} plan={p} onEdit={() => setEditing(p.purchase)} />
          ))}
        </ul>
      )}

      <XRayCard x={x} plans={plans} />

      {bought.length > 0 && <Bought list={bought} />}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova compra" : "Editar compra"}>
        {editing !== null && <PurchaseForm initial={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function PurchaseCard({ plan, onEdit }: { plan: PurchasePlan; onEdit: () => void }) {
  const save = useVida((s) => s.savePurchase);
  const [adding, setAdding] = useState(false);
  const p = plan.purchase;
  const ready = plan.remaining === 0;
  return (
    <li>
      <VidaCard className="p-4 md:p-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{p.name}</span>
              <span className={clsx("rounded-full px-2 py-0.5 text-[0.7rem] font-semibold", p.priority === "alta" ? "bg-[var(--sec)] text-[var(--surface)]" : p.priority === "media" ? "bg-[var(--sec-soft)] sec-text" : "bg-surface-2 text-muted")}>
                Prioridade {PRIORITY_LABEL[p.priority].toLowerCase()}
              </span>
            </p>
            {p.notes && <p className="mt-0.5 text-sm text-muted">{p.notes}</p>}
          </div>
          <p className="shrink-0 text-lg font-semibold tabular-nums">{formatBRL(p.price)}</p>
        </div>

        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--sec-soft)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(plan.progress * 100)} aria-label={`Juntado para ${p.name}`}>
          <div className="h-full rounded-full bg-[var(--sec)]" style={{ width: `${plan.progress * 100}%` }} />
        </div>
        <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-sm">
          <span>
            Juntei <strong className="font-semibold tabular-nums">{formatBRL(p.saved)}</strong>
          </span>
          {!ready && <span className="text-muted tabular-nums">faltam {formatBRL(plan.remaining)}</span>}
        </p>

        <p className={clsx("mt-3 rounded-2xl px-3 py-2.5 text-sm", ready ? "bg-[var(--sec-soft)] font-medium" : "bg-surface-2")}>
          {ready ? (
            "Já dá para comprar."
          ) : plan.monthsLeft !== undefined ? (
            <>
              Com <strong className="font-semibold tabular-nums">{formatBRL(plan.monthly!)}</strong> por mês {plan.monthlySource === "sugestao" ? "(sugestão)" : "(seu valor)"}: pronto em{" "}
              <strong className="font-semibold">{meses(plan.monthsLeft)}</strong> — previsão: <strong className="font-semibold">{monthLabel(plan.expected!)}</strong>.
            </>
          ) : (
            "Defina quanto separar por mês (em Editar) para ver a data prevista."
          )}
        </p>

        {adding && (
          <MoneyInput
            className="mt-3"
            label={`Quanto juntou agora para ${p.name}?`}
            value={undefined}
            placeholder="0,00"
            onCommit={(v) => {
              if (v && v > 0) save({ ...p, saved: Math.round((p.saved + v) * 100) / 100 });
              setAdding(false);
            }}
            hint="Digite e toque fora do campo (ou Enter) para somar."
          />
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {!adding && (
            <SecondaryButton onClick={() => setAdding(true)}>
              <PiggyBank className="size-4" /> Juntei mais
            </SecondaryButton>
          )}
          <SecondaryButton onClick={() => save({ ...p, boughtOn: todayInTZ() })}>
            <Check className="size-4" /> Comprei
          </SecondaryButton>
          <SecondaryButton onClick={onEdit}>
            <Pencil className="size-4" /> Editar
          </SecondaryButton>
          {p.link && (
            <a href={p.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
              <ExternalLink className="size-4" /> Ver produto
            </a>
          )}
        </div>
      </VidaCard>
    </li>
  );
}

function PurchaseForm({ initial, onDone }: { initial?: Purchase; onDone: () => void }) {
  const save = useVida((s) => s.savePurchase);
  const remove = useVida((s) => s.deletePurchase);
  const [name, setName] = useState(initial?.name ?? "");
  const [price, setPrice] = useState(formatInput(initial?.price));
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? "media");
  const [link, setLink] = useState(initial?.link ?? "");
  const [saved, setSaved] = useState(formatInput(initial?.saved || undefined));
  const [monthly, setMonthly] = useState(formatInput(initial?.monthly));
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      style={sectionVar("financas")}
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const pr = parseMoney(price);
        const sv = parseMoney(saved) ?? 0;
        const mo = parseMoney(monthly);
        const ln = cleanLink(link);
        if (!name.trim()) return setError("Dê um nome para a compra.");
        if (pr === undefined || Number.isNaN(pr) || pr <= 0) return setError("Informe o preço (maior que zero).");
        if (Number.isNaN(sv) || sv < 0) return setError("O valor juntado não foi entendido.");
        if (mo !== undefined && (Number.isNaN(mo) || mo <= 0)) return setError("O valor por mês deve ser maior que zero (ou deixe vazio para usar a sugestão).");
        if (ln === null) return setError("O link deve ser um endereço de site (https://…).");
        save({ id: initial?.id, name: name.trim().slice(0, 120), price: pr, priority, link: ln, saved: sv, monthly: mo, notes: notes.trim().slice(0, 1000) || undefined, boughtOn: initial?.boughtOn });
        onDone();
      }}
    >
      <Field label="O que você quer comprar">
        <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoFocus={!initial} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Preço (R$)">
          <input className={`${fieldClass} text-right tabular-nums`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" />
        </Field>
        <Field label="Já juntei (R$)">
          <input className={`${fieldClass} text-right tabular-nums`} inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0,00" />
        </Field>
      </div>
      <div>
        <p className="mb-1 text-sm font-medium text-muted">Prioridade</p>
        <Segmented
          value={priority}
          onChange={setPriority}
          label="Prioridade"
          options={(["alta", "media", "baixa"] as const).map((v) => ({ value: v, label: PRIORITY_LABEL[v] }))}
        />
      </div>
      <Field label="Separar por mês (R$)" hint="Vazio = usar a sugestão calculada pelo Mês livre.">
        <input className={`${fieldClass} text-right tabular-nums`} inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="sugestão" />
      </Field>
      <Field label="Link do produto (opcional)">
        <input className={fieldClass} inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
      </Field>
      <Field label="Observação (opcional)">
        <textarea className={`${fieldClass} min-h-20 py-2`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
      </Field>
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit">Salvar</PrimaryButton>
        {initial && (
          <SecondaryButton
            onClick={() => {
              if (!confirm(`Apagar “${initial.name}”?`)) return;
              remove(initial.id);
              onDone();
            }}
          >
            <Trash2 className="size-4" /> Apagar
          </SecondaryButton>
        )}
      </div>
    </form>
  );
}

/** Raio-x: só contas, sem IA — o que pesa mais e quanto sobraria reduzindo. */
function XRayCard({ x, plans }: { x: XRay | null; plans: PurchasePlan[] }) {
  const speed = speedUp(plans, x);
  return (
    <VidaCard aria-labelledby="raiox">
      <h2 id="raiox" className="flex items-center gap-2 font-semibold">
        <ScanSearch className="size-5 sec-text" aria-hidden /> Raio-x das contas
      </h2>
      {!x ? (
        <p className="mt-1 text-sm text-muted">Lance os valores das contas no Mês livre para ver o raio-x.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">
            {cap(monthLabel(x.month))}: contas somam {formatBRL(x.bills)}
            {x.income > 0 && ` (${Math.round((x.bills / x.income) * 100)}% da renda)`}. Cálculo simples sobre os valores lançados.
          </p>
          <ul className="mt-4 space-y-4">
            {x.rows.map((r) => (
              <li key={r.account.id}>
                <p className="flex justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{r.account.name}</span>
                  <span className="shrink-0 tabular-nums">
                    {formatBRL(r.amount)} <span className="text-muted">· {Math.round(r.share * 100)}%</span>
                  </span>
                </p>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden>
                  <div className="h-full rounded-full bg-[var(--sec)]" style={{ width: `${r.share * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted">
                  Reduzindo:{" "}
                  {CUTS.map((c, i) => (
                    <span key={c} className="whitespace-nowrap">
                      {i > 0 && " · "}
                      {Math.round(c * 100)}% <span className="font-medium text-fg tabular-nums">+{formatBRL(r.savings[i])}</span>
                    </span>
                  ))}{" "}
                  por mês
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-2xl bg-surface-2 p-3 text-sm">
            <p className="font-medium">Reduzindo todas as contas</p>
            <ul className="mt-1 grid grid-cols-3 gap-2">
              {CUTS.map((c, i) => (
                <li key={c}>
                  <span className="block text-xs text-muted">{Math.round(c * 100)}%</span>
                  <span className="block font-semibold tabular-nums">+{formatBRL(x.totalSavings[i])}</span>
                  {speed && speed.withCut[i] !== undefined && <span className="block text-xs text-muted">{meses(speed.withCut[i]!)}</span>}
                </li>
              ))}
            </ul>
            {speed && (
              <p className="mt-2 text-xs text-muted">
                Se essa economia for para <strong className="font-medium text-fg">{speed.plan.purchase.name}</strong>, que hoje fica pronta em {meses(speed.now)}, o prazo passa para o número de meses indicado em cada coluna.
              </p>
            )}
          </div>
        </>
      )}
    </VidaCard>
  );
}

function Bought({ list }: { list: Purchase[] }) {
  const save = useVida((s) => s.savePurchase);
  const remove = useVida((s) => s.deletePurchase);
  return (
    <VidaCard>
      <h2 className="font-semibold">Comprados</h2>
      <ul className="mt-2 divide-y divide-line">
        {list.map((p) => (
          <li key={p.id} className="flex min-h-12 items-center gap-2 py-1.5">
            <Check className="size-4 shrink-0 sec-text" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{p.name}</span>
              <span className="block text-xs text-muted">
                {formatBRL(p.price)} · {formatShortDate(p.boughtOn!)}
              </span>
            </span>
            <button type="button" onClick={() => save({ ...p, boughtOn: undefined })} aria-label={`Voltar ${p.name} para a lista`} title="Ainda não comprei" className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg">
              <RotateCcw className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => confirm(`Apagar “${p.name}”?`) && remove(p.id)}
              aria-label={`Apagar ${p.name}`}
              className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </VidaCard>
  );
}
