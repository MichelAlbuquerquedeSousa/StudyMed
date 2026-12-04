/**
 * Áreas do StudyMed: ESTUDOS (tudo o que já existia) e VIDA (finanças, psicologia, saúde, emocional).
 * Cada área tem seu menu. Ajustes é compartilhado e mantém a última área usada.
 */
import type { CSSProperties } from "react";

export type Area = "estudos" | "vida";
export const AREA_KEY = "studymed-area";

export const AREA_LABEL: Record<Area, string> = { estudos: "Estudos", vida: "Vida" };
export const AREA_HOME: Record<Area, string> = { estudos: "/", vida: "/vida" };

/** Rotas usadas pelas duas áreas (não trocam a área ao abrir). */
const SHARED = ["/ajustes"];

export function areaOf(pathname: string | null, last: Area = "estudos"): Area {
  if (!pathname) return last;
  if (pathname === "/vida" || pathname.startsWith("/vida/")) return "vida";
  if (SHARED.some((p) => pathname === p || pathname.startsWith(p + "/"))) return last;
  return "estudos";
}

/** Seções da Vida: cada uma tem uma cor suave (variáveis --vida-<key> e --vida-<key>-soft no CSS). */
export type VidaSection = "inicio" | "financas" | "psicologia" | "saude" | "emocional" | "crise";
export const VIDA_SECTIONS: { key: VidaSection; href: string; label: string; description: string }[] = [
  { key: "inicio", href: "/vida", label: "Início", description: "Resumo da sua vida pessoal" },
  { key: "financas", href: "/vida/financas", label: "Finanças", description: "Meu mês livre e planejamento de compras" },
  { key: "psicologia", href: "/vida/psicologia", label: "Psicologia", description: "Sessões, orientações da psicóloga e temas" },
  { key: "saude", href: "/vida/saude", label: "Saúde", description: "Consultas, medicamentos, metas, pilates e bioimpedância" },
  { key: "emocional", href: "/vida/emocional", label: "Emocional", description: "Registro diário de humor, ansiedade, energia e sono" },
  { key: "crise", href: "/vida/crise", label: "Plano de crise", description: "O que fazer numa crise e com quem falar" },
];

export const sectionVar = (key: VidaSection) =>
  ({ "--sec": `var(--vida-${key})`, "--sec-soft": `var(--vida-${key}-soft)` }) as CSSProperties;

/** Parte do script pré-pintura: marca a área no <html> antes da primeira pintura (sem "piscar"). */
export const AREA_PRE_PAINT = `var a=location.pathname;var la=localStorage.getItem("${AREA_KEY}")==="vida"?"vida":"estudos";
r.setAttribute("data-area",(a==="/vida"||a.indexOf("/vida/")===0)?"vida":(a.indexOf("/ajustes")===0?la:"estudos"));`;
