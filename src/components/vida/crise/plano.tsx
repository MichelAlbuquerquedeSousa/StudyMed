"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Phone, Plus, Trash2, WifiOff, X } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { cleanPlan, EMPTY_PLAN, PLAN_SECTIONS, planIsEmpty, telHref, type CrisisPlan, type PlanContact } from "@/lib/emocional";
import { supabase } from "@/lib/supabase/client";
import { crisisCache, useVida, type CrisisCopy } from "@/store/vida-store";
import { fieldClass, PrimaryButton, SecondaryButton } from "../../ui/form";
import { FinError } from "../financas/fin-ui";
import { MissingTables } from "../emocional/emo-ui";
import { VidaCard } from "../vida-ui";

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Plano de crise: vem do servidor; uma cópia SÓ do plano fica no aparelho para abrir sem internet
 * (apagada ao sair da conta). Os registros emocionais nunca são copiados.
 */
export function CrisisPlanView() {
  const load = useVida((s) => s.loadCrisis);
  const status = useVida((s) => s.crisisStatus);
  const plan = useVida((s) => s.crisis);
  const [copy, setCopy] = useState<CrisisPlan | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    void load();
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [load]);

  // Sem servidor: usa a cópia do aparelho, se for da mesma conta (a sessão fica no aparelho, funciona offline).
  useEffect(() => {
    if (status !== "error" || plan) return;
    let alive = true;
    void (async () => {
      const c = crisisCache.read<CrisisCopy>();
      const { data } = await supabase().auth.getSession();
      if (alive && c?.plan && (!data.session || data.session.user.id === c.userId)) setCopy(c.plan);
    })();
    return () => {
      alive = false;
    };
  }, [status, plan]);

  if (status === "missing") return <MissingTables />;
  if (!plan) {
    if (status === "error")
      return copy ? (
        <>
          <p className="flex items-start gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm" role="status">
            <WifiOff className="mt-0.5 size-4 shrink-0" />
            <span>
              Sem conexão. Mostrando a cópia salva neste aparelho{copy.updatedAt ? `, atualizada em ${when(copy.updatedAt)}` : ""}.
            </span>
          </p>
          <PlanRead plan={copy} />
        </>
      ) : (
        <VidaCard role="status">
          <p className="font-semibold">Não foi possível abrir o plano agora</p>
          <p className="mt-1 text-sm text-muted">Sem conexão e sem cópia neste aparelho. Os telefones acima funcionam mesmo assim.</p>
          <button type="button" onClick={() => void load()} className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-2">
            Tentar de novo
          </button>
        </VidaCard>
      );
    return (
      <p className="flex items-center gap-2 py-6 text-muted" role="status">
        <Loader2 className="size-4 animate-spin" /> Carregando seu plano…
      </p>
    );
  }

  if (editing) return <PlanEdit plan={plan} onDone={() => setEditing(false)} />;
  return (
    <>
      <FinError />
      {planIsEmpty(plan) ? (
        <VidaCard>
          <p className="text-lg font-semibold">Seu plano ainda está em branco</p>
          <p className="mt-1 text-muted">Escreva com calma, num momento tranquilo — de preferência junto com sua psicóloga. São 7 partes curtas; pode deixar alguma vazia.</p>
          <PrimaryButton type="button" className="mt-4" onClick={() => setEditing(true)}>
            Escrever meu plano
          </PrimaryButton>
        </VidaCard>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">{plan.updatedAt ? `Atualizado em ${when(plan.updatedAt)}. ` : ""}Uma cópia fica neste aparelho para abrir sem internet.</p>
            <SecondaryButton onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Editar plano
            </SecondaryButton>
          </div>
          <PlanRead plan={plan} />
        </>
      )}
    </>
  );
}

function CallButton({ c }: { c: PlanContact }) {
  const href = telHref(c.phone);
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold">{c.name || c.phone}</span>
        {c.name && c.phone && <span className="block text-muted tabular-nums">{c.phone}</span>}
      </span>
      {href && (
        <span className="sec-icon grid size-12 shrink-0 place-items-center rounded-full">
          <Phone className="size-5" />
        </span>
      )}
    </>
  );
  return href ? (
    <a href={href} aria-label={`Ligar para ${c.name || c.phone}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 hover:border-[var(--sec)]">
      {body}
    </a>
  ) : (
    <div className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2">{body}</div>
  );
}

function PlanRead({ plan }: { plan: CrisisPlan }) {
  return (
    <div className="space-y-3" style={sectionVar("crise")}>
      {PLAN_SECTIONS.filter((s) => plan[s.key].length > 0).map((s) => (
        <VidaCard key={s.key}>
          <h2 className="text-lg font-semibold">{s.title}</h2>
          {s.kind === "contact" ? (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {plan[s.key].map((c, i) => (
                <li key={i}>
                  <CallButton c={c} />
                </li>
              ))}
            </ul>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {plan[s.key].map((t, i) => (
                <li key={i} className="flex gap-3 text-lg leading-snug">
                  <span aria-hidden className="sec-bar mt-2.5 size-2 shrink-0 rounded-full" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          )}
        </VidaCard>
      ))}
    </div>
  );
}

function PlanEdit({ plan, onDone }: { plan: CrisisPlan; onDone: () => void }) {
  const save = useVida((s) => s.savePlan);
  const [text, setText] = useState(() => Object.fromEntries(PLAN_SECTIONS.filter((s) => s.kind === "text").map((s) => [s.key, (plan[s.key] as string[]).join("\n")])) as Record<string, string>);
  const [people, setPeople] = useState<Record<string, PlanContact[]>>({ contacts: plan.contacts.length ? plan.contacts : [{ name: "" }], professionals: plan.professionals.length ? plan.professionals : [{ name: "" }] });
  return (
    <form
      className="space-y-3"
      style={sectionVar("crise")}
      onSubmit={(e) => {
        e.preventDefault();
        const lines = (k: string) => (text[k] ?? "").split("\n");
        const next = cleanPlan({
          ...EMPTY_PLAN,
          updatedAt: plan.updatedAt,
          warningSigns: lines("warningSigns"),
          coping: lines("coping"),
          distractions: lines("distractions"),
          safeSteps: lines("safeSteps"),
          reasons: lines("reasons"),
          contacts: people.contacts,
          professionals: people.professionals,
        });
        save(next);
        onDone();
      }}
    >
      {PLAN_SECTIONS.map((s) => (
        <VidaCard key={s.key}>
          <h2 className="font-semibold">{s.title}</h2>
          <p className="text-sm text-muted">{s.kind === "text" ? `${s.hint} — um por linha.` : s.hint}</p>
          {s.kind === "text" ? (
            <textarea aria-label={s.title} className={`${fieldClass} mt-2 min-h-28 py-2`} value={text[s.key]} onChange={(e) => setText({ ...text, [s.key]: e.target.value })} />
          ) : (
            <div className="mt-2 space-y-2">
              {people[s.key].map((c, i) => {
                const set = (patch: Partial<PlanContact>) => setPeople({ ...people, [s.key]: people[s.key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                    <input aria-label={`Nome ${i + 1}`} placeholder="Nome" className={`${fieldClass} sm:flex-1`} value={c.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
                    <input aria-label={`Telefone ${i + 1}`} placeholder="Telefone" inputMode="tel" className={`${fieldClass} flex-1 sm:w-44 sm:flex-none`} value={c.phone ?? ""} maxLength={40} onChange={(e) => set({ phone: e.target.value })} />
                    <button
                      type="button"
                      aria-label={`Remover ${c.name || `linha ${i + 1}`}`}
                      onClick={() => setPeople({ ...people, [s.key]: people[s.key].filter((_, j) => j !== i) })}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                );
              })}
              {people[s.key].length < 30 && (
                <SecondaryButton onClick={() => setPeople({ ...people, [s.key]: [...people[s.key], { name: "" }] })}>
                  <Plus className="size-4" /> Adicionar
                </SecondaryButton>
              )}
            </div>
          )}
        </VidaCard>
      ))}
      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex w-fit gap-2 rounded-full border border-line bg-surface/95 p-1.5 shadow-soft backdrop-blur md:bottom-4">
        <PrimaryButton type="submit">Salvar plano</PrimaryButton>
        <SecondaryButton onClick={onDone}>
          <X className="size-4" /> Cancelar
        </SecondaryButton>
      </div>
    </form>
  );
}
