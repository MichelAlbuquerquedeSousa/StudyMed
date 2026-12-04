import Link from "next/link";
import clsx from "clsx";

/** Abas (links) de uma seção da Vida; rolam na horizontal se não couberem no celular. */
export function VidaTabs({ label, tabs, current }: { label: string; tabs: { key: string; href: string; label: string }[]; current: string }) {
  return (
    <div className="relative -mx-4 mb-5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      <nav aria-label={label} className="inline-flex rounded-full border border-line bg-surface-2 p-1 whitespace-nowrap">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={t.key === current ? "page" : undefined}
            className={clsx("inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-medium transition-all sm:px-4", t.key === current ? "bg-surface text-fg shadow-soft" : "text-muted hover:text-fg")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
