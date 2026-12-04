import Link from "next/link";
import clsx from "clsx";

const TABS = [
  { key: "mes", href: "/vida/financas", label: "Mês livre" },
  { key: "compras", href: "/vida/financas/compras", label: "Compras" },
] as const;

/** Abas de Finanças (links, para cada aba ter seu endereço). */
export function FinTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Finanças" className="mb-5 inline-flex rounded-full border border-line bg-surface-2 p-1">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className={clsx("inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium transition-all", t.key === current ? "bg-surface text-fg shadow-soft" : "text-muted hover:text-fg")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
