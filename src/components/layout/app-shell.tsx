"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  CalendarDays,
  LifeBuoy,
  CloudOff,
  FileUp,
  GraduationCap,
  House,
  ListChecks,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { AREA_HOME, AREA_KEY, AREA_LABEL, areaOf, sectionVar, VIDA_SECTIONS, type Area, type VidaSection } from "@/lib/areas";
import { useApp, useHasDemo } from "@/store/app-store";
import { VIDA_ICONS } from "../vida/icons";
import { useSync } from "@/store/use-sync";
import { useUI } from "@/store/ui-store";
import { EntryDetailSheet } from "../tasks/entry-detail-sheet";
import { ExamFormSheet } from "../exams/exam-form-sheet";
import { QuickAddSheet } from "../tasks/quick-add-sheet";
import { RescheduleSheet } from "../tasks/reschedule-sheet";
import { OfflineBanner, UpdateToast } from "../pwa/pwa";
import { ThemeSwitcher } from "./theme";

type NavItem = { href: string; label: string; Icon: typeof House; section?: VidaSection };

const ESTUDOS_NAV: NavItem[] = [
  { href: "/", label: "Início", Icon: House },
  { href: "/calendario", label: "Agenda", Icon: CalendarDays },
  { href: "/tarefas", label: "Tarefas", Icon: ListChecks },
  { href: "/provas", label: "Provas", Icon: GraduationCap },
  { href: "/importar", label: "Importar", Icon: FileUp },
  { href: "/ajustes", label: "Ajustes", Icon: Settings },
];



const VIDA_NAV: NavItem[] = VIDA_SECTIONS.filter((s) => s.key !== "crise").map((s) => ({ href: s.href, label: s.label, Icon: VIDA_ICONS[s.key], section: s.key }));

const NAV: Record<Area, NavItem[]> = { estudos: ESTUDOS_NAV, vida: VIDA_NAV };

function isActive(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" || href === "/vida" ? pathname === href : pathname.startsWith(href);
}

// Última área usada (para Ajustes, que é compartilhado). Só guarda "estudos"/"vida", nenhum dado pessoal.
const areaListeners = new Set<() => void>();
function readLastArea(): Area {
  try {
    return localStorage.getItem(AREA_KEY) === "vida" ? "vida" : "estudos";
  } catch {
    return "estudos";
  }
}
function useLastArea(): Area {
  return useSyncExternalStore(
    (l) => {
      areaListeners.add(l);
      return () => void areaListeners.delete(l);
    },
    readLastArea,
    () => "estudos",
  );
}

/** Área da rota atual (precisa de <Suspense>: a URL só existe em tempo de execução). */
function useArea(): { area: Area; pathname: string | null } {
  const pathname = usePathname();
  const last = useLastArea();
  return { area: areaOf(pathname, last), pathname };
}

/** Marca a área no <html> (troca o visual) e lembra a última área usada. */
function AreaSync() {
  const { area, pathname } = useArea();
  useEffect(() => {
    document.documentElement.setAttribute("data-area", area);
    if (pathname && areaOf(pathname, area) === area && !pathname.startsWith("/ajustes")) {
      try {
        if (localStorage.getItem(AREA_KEY) !== area) {
          localStorage.setItem(AREA_KEY, area);
          areaListeners.forEach((l) => l());
        }
      } catch {}
    }
  }, [area, pathname]);
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const ready = useApp((s) => s.ready);
  const status = useApp((s) => s.status);
  const demo = useHasDemo();
  const categories = useApp((s) => s.categories);
  const openQuickAdd = useUI((s) => s.openQuickAdd);

  // Carrega os dados (cache local + Supabase) e mantém os aparelhos sincronizados.
  useSync();

  // Aplica as cores personalizadas das categorias como variáveis CSS.
  useEffect(() => {
    for (const c of categories)
      document.documentElement.style.setProperty(`--cat-${c.key}`, c.color);
  }, [categories]);

  return (
    <div className="min-h-dvh md:flex">
      {/* Barra lateral: tablet e desktop */}
      <aside className="sticky top-0 hidden print:!hidden h-dvh shrink-0 flex-col border-r border-line bg-surface/70 px-3 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-5 backdrop-blur md:flex md:w-20 xl:w-64 xl:px-4">
        <Link href="/" className="mb-8 flex items-center gap-2.5 px-2 xl:px-3">
          <Logo />
          <span className="hidden font-display text-xl font-medium tracking-tight xl:inline">
            StudyMed
          </span>
        </Link>
        <Suspense fallback={<SideNav area="estudos" pathname={null} />}>
          <LiveNav Component={SideNav} />
        </Suspense>
        <div className="hidden xl:block">
          <ThemeSwitcher compact />
        </div>
      </aside>

      <div className="min-w-0 flex-1 pt-[env(safe-area-inset-top)]">
        <OfflineBanner />
        {demo && ready && <DemoBanner />}
        {/* Celular: seletor de área sempre no topo */}
        <div className="px-4 pt-3 sm:px-6 md:hidden print:hidden">
          <Suspense fallback={<MobileTop area="estudos" pathname={null} />}>
            <LiveNav Component={MobileTop} />
          </Suspense>
        </div>
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-32 sm:px-6 md:pb-12 lg:px-10 lg:pt-8">
          <Suspense fallback={<Gate area="estudos" ready={ready} status={status}>{children}</Gate>}>
            <LiveGate ready={ready} status={status}>
              {children}
            </LiveGate>
          </Suspense>
        </main>
      </div>

      <Suspense fallback={null}>
        <AreaSync />
        <LiveFab onClick={() => openQuickAdd()} />
      </Suspense>

      {/* Barra inferior: celular */}
      <nav
        aria-label="Principal"
        className="pb-safe print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-lg md:hidden"
      >
        <Suspense fallback={<BottomNav area="estudos" pathname={null} />}>
          <LiveNav Component={BottomNav} />
        </Suspense>
      </nav>

      <SyncNotice />
      <UpdateToast />
      <QuickAddSheet />
      <ExamFormSheet />
      <RescheduleSheet />
      <EntryDetailSheet />
    </div>
  );
}

function DemoBanner() {
  const clearDemo = useApp((s) => s.clearDemo);
  return (
    <div className="print:hidden border-b border-[color-mix(in_oklab,var(--cat-pessoal)_70%,var(--border))] bg-[color-mix(in_oklab,var(--cat-pessoal)_35%,var(--surface))] text-sm dark:bg-[color-mix(in_oklab,var(--cat-pessoal)_12%,var(--surface))]">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 sm:px-6 lg:px-10">
        <Sparkles className="size-4 shrink-0" />
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">Dados de exemplo ativos:</strong>{" "}
          itens fictícios estão misturados à sua agenda.
        </p>
        <button
          type="button"
          onClick={() =>
            confirm(
              "Remover todos os dados fictícios? Seus dados reais não serão afetados.",
            ) && clearDemo()
          }
          className="shrink-0 rounded-full px-2.5 py-1 font-medium underline-offset-2 hover:underline"
        >
          Remover exemplo
        </button>
      </div>
    </div>
  );
}

export function Logo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="12" fill="var(--cat-prova)" />
      <path
        d="M20 29.5s-8.5-5.1-8.5-11a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.4c0 5.9-8.5 11-8.5 11Z"
        fill="#fff"
        fillOpacity=".9"
      />
      <path
        d="M14.5 20h3l1.6-3 2.4 6 1.6-3h2.4"
        fill="none"
        stroke="#b8436f"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShellSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando">
      <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-surface-2" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-64 animate-pulse rounded-3xl bg-surface-2" />
        <div className="h-64 animate-pulse rounded-3xl bg-surface-2" />
      </div>
    </div>
  );
}

type AreaProps = { area: Area; pathname: string | null };

/** Navegação ciente da rota atual; isolada em <Suspense> porque a URL só existe em tempo de execução. */
function LiveNav({ Component }: { Component: (p: AreaProps) => React.ReactNode }) {
  const { area, pathname } = useArea();
  return <Component area={area} pathname={pathname} />;
}

/** Seletor Estudos | Vida (um toque troca de área e de menu). */
function AreaSwitcher({ area, compact = false }: { area: Area; compact?: boolean }) {
  return (
    <nav aria-label="Área" className={clsx("grid grid-cols-2 rounded-full border border-line bg-surface-2 p-1", compact && "max-xl:grid-cols-1 max-xl:rounded-2xl")}>
      {(["estudos", "vida"] as Area[]).map((a) => (
        <Link
          key={a}
          href={AREA_HOME[a]}
          aria-current={area === a ? "true" : undefined}
          className={clsx(
            "flex min-h-9 items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors",
            compact && "max-xl:min-h-8 max-xl:rounded-xl max-xl:px-1 max-xl:text-[0.68rem]",
            area === a ? "bg-surface text-fg shadow-soft ring-1 ring-line" : "text-muted hover:text-fg",
          )}
        >
          {AREA_LABEL[a]}
        </Link>
      ))}
    </nav>
  );
}

function MobileTop({ area }: AreaProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1">
        <AreaSwitcher area={area} />
      </div>
      {area === "vida" && (
        <>
          <Link
            href="/vida/crise"
            aria-label="Plano de crise"
            style={sectionVar("crise")}
            className="sec-icon grid size-11 shrink-0 place-items-center rounded-full"
          >
            <LifeBuoy className="size-5" />
          </Link>
          <Link href="/ajustes" aria-label="Ajustes" className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted">
            <Settings className="size-5" />
          </Link>
        </>
      )}
    </div>
  );
}

function SideNav({ area, pathname }: AreaProps) {
  return (
    <>
      <div className="mb-5">
        <AreaSwitcher area={area} compact />
      </div>
      <nav className="flex flex-1 flex-col gap-1" aria-label="Principal">
        {NAV[area].map(({ href, label, Icon, section }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              style={section ? sectionVar(section) : undefined}
              className={clsx(
                "flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[0.95rem] font-medium transition-colors max-xl:flex-col max-xl:justify-center max-xl:gap-0.5 max-xl:py-2 max-xl:text-[0.7rem]",
                active
                  ? section
                    ? "bg-[var(--sec-soft)] text-fg"
                    : "bg-accent-soft/55 text-fg dark:bg-accent-soft"
                  : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <Icon className={clsx("size-5 shrink-0", section && "sec-text")} strokeWidth={active ? 2.2 : 1.8} />
              {label}
            </Link>
          );
        })}
        {area === "vida" && (
          <>
            <Link
              href="/vida/crise"
              aria-current={isActive(pathname, "/vida/crise") ? "page" : undefined}
              style={sectionVar("crise")}
              className="mt-3 flex min-h-11 items-center gap-3 rounded-2xl border border-[var(--sec-soft)] px-3 text-[0.95rem] font-medium max-xl:flex-col max-xl:justify-center max-xl:gap-0.5 max-xl:py-2 max-xl:text-[0.7rem] hover:bg-[var(--sec-soft)]"
            >
              <LifeBuoy className="sec-text size-5 shrink-0" />
              <span className="max-xl:text-center">Plano de crise</span>
            </Link>
            <Link
              href="/ajustes"
              className="flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[0.95rem] font-medium text-muted hover:bg-surface-2 hover:text-fg max-xl:flex-col max-xl:justify-center max-xl:gap-0.5 max-xl:py-2 max-xl:text-[0.7rem]"
            >
              <Settings className="size-5 shrink-0" strokeWidth={1.8} />
              Ajustes
            </Link>
          </>
        )}
      </nav>
      {area === "estudos" && <NewActivityButton />}
    </>
  );
}

function NewActivityButton() {
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  return (
    <button
      type="button"
      onClick={() => openQuickAdd()}
      className="mb-4 hidden min-h-12 items-center justify-center gap-2 rounded-full bg-accent font-semibold text-accent-fg shadow-soft transition-transform active:scale-[0.98] xl:flex"
    >
      <Plus className="size-5" /> Nova atividade
    </button>
  );
}

/** Botão + flutuante: só na área Estudos (na Vida, cada seção terá suas ações). */
function LiveFab({ onClick }: { onClick: () => void }) {
  const { area } = useArea();
  if (area !== "estudos") return null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Nova atividade"
      className="print:hidden fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-accent text-accent-fg shadow-[0_10px_30px_-8px_rgb(184_67_111/0.6)] transition-transform active:scale-95 md:bottom-8 md:right-8 xl:hidden"
    >
      <Plus className="size-7" strokeWidth={2.2} />
    </button>
  );
}

/** Estudos espera os dados de estudo carregarem; a Vida tem seus próprios dados e abre direto. */
function Gate({ area, ready, status, children }: { area: Area; ready: boolean; status: string; children: React.ReactNode }) {
  if (area === "vida") return <>{children}</>;
  return (
    <>
      {!ready && (status === "error" ? <LoadError /> : <ShellSkeleton />)}
      <div hidden={!ready}>{children}</div>
    </>
  );
}

function LiveGate({ ready, status, children }: { ready: boolean; status: string; children: React.ReactNode }) {
  const { area } = useArea();
  return (
    <Gate area={area} ready={ready} status={status}>
      {children}
    </Gate>
  );
}

function BottomNav({ area, pathname }: AreaProps) {
  return (
    <ul className="mx-auto flex max-w-lg justify-around px-1">
      {NAV[area].map(({ href, label, Icon, section }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "flex min-h-[3.75rem] flex-col items-center justify-center gap-1 text-[0.7rem] font-medium",
                active ? "text-fg" : "text-muted",
              )}
            >
              <span
                style={section ? sectionVar(section) : undefined}
                className={clsx(
                  "grid h-7 w-11 place-items-center rounded-full transition-colors",
                  active && (section ? "sec-icon" : "bg-accent-soft/60 dark:bg-accent-soft"),
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.2 : 1.8} />
              </span>
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Aviso discreto de sincronização: erro ao salvar (com opção de tentar de novo). */
function SyncNotice() {
  const error = useApp((s) => s.lastError);
  const dismiss = useApp((s) => s.dismissError);
  const refresh = useApp((s) => s.refresh);
  if (!error) return null;
  return (
    <div
      role="alert"
      className="anim-sheet fixed inset-x-4 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-soft md:bottom-8"
    >
      <CloudOff className="size-5 shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-sm">{error}</p>
      <button
        type="button"
        onClick={() => {
          dismiss();
          void refresh();
        }}
        aria-label="Tentar sincronizar de novo"
        className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2"
      >
        <RefreshCw className="size-4" />
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fechar aviso"
        className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

function LoadError() {
  const error = useApp((s) => s.lastError);
  return (
    <div className="mx-auto mt-16 max-w-sm text-center">
      <CloudOff className="mx-auto mb-3 size-8 text-muted" />
      <h1 className="text-lg font-semibold">
        Não foi possível carregar seus dados
      </h1>
      <p className="mt-1 text-sm text-muted">{error}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-5 min-h-11 rounded-full bg-accent px-6 font-medium text-accent-fg"
      >
        Tentar novamente
      </button>
    </div>
  );
}
