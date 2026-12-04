import Link from "next/link";
import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import { sectionVar, VIDA_SECTIONS, type VidaSection } from "@/lib/areas";
import { VIDA_ICONS } from "./icons";

/** Cabeçalho de seção da Vida: ícone na cor suave da seção, título e descrição. */
export function VidaHeader({ section, title, subtitle, actions }: { section: VidaSection; title?: string; subtitle?: string; actions?: React.ReactNode }) {
  const meta = VIDA_SECTIONS.find((s) => s.key === section)!;
  const Icon = VIDA_ICONS[section];
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3" style={sectionVar(section)}>
      <div className="flex items-center gap-3.5">
        <span className="sec-icon grid size-12 shrink-0 place-items-center rounded-2xl">
          <Icon className="size-6" strokeWidth={1.8} />
        </span>
        <div>
          <h1 className="text-[1.65rem] leading-tight font-semibold tracking-tight md:text-3xl">{title ?? meta.label}</h1>
          <p className="text-muted">{subtitle ?? meta.description}</p>
        </div>
      </div>
      {actions}
    </header>
  );
}

/** Cartão simples da Vida (sem sombra pesada, bastante respiro). */
export function VidaCard({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={clsx("rounded-3xl border border-line bg-surface p-5 md:p-6", className)} {...rest}>
      {children}
    </section>
  );
}

/** Atalho para uma seção (usado no Início da Vida). */
export function SectionLink({ section, badge }: { section: VidaSection; badge?: string }) {
  const meta = VIDA_SECTIONS.find((s) => s.key === section)!;
  const Icon = VIDA_ICONS[section];
  return (
    <Link
      href={meta.href}
      style={sectionVar(section)}
      className="group flex min-h-24 items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-[var(--sec)]"
    >
      <span className="sec-icon grid size-12 shrink-0 place-items-center rounded-2xl">
        <Icon className="size-6" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-semibold">
          {meta.label}
          {badge && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[0.7rem] font-medium text-muted">{badge}</span>}
        </span>
        <span className="block text-sm text-muted">{meta.description}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** Lista do que a seção vai ter (enquanto a etapa não é feita). */
export function ComingSoon({ section, items }: { section: VidaSection; items: string[] }) {
  return (
    <VidaCard style={sectionVar(section)}>
      <p className="mb-3 inline-flex rounded-full bg-[var(--sec-soft)] px-3 py-1 text-xs font-semibold sec-text">Em breve</p>
      <ul className="space-y-2.5">
        {items.map((t) => (
          <li key={t} className="flex gap-3">
            <span aria-hidden className="sec-bar mt-2 size-1.5 shrink-0 rounded-full" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </VidaCard>
  );
}
