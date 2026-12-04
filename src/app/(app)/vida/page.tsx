import type { Metadata } from "next";
import { SectionLink, VidaHeader } from "@/components/vida/vida-ui";

export const metadata: Metadata = { title: "Vida · StudyMed" };

export default function VidaHome() {
  return (
    <div>
      <VidaHeader section="inicio" title="Vida" subtitle="Finanças, psicologia, saúde e emocional — só para você" />
      <div className="grid gap-3 md:grid-cols-2">
        <SectionLink section="financas" badge="em breve" />
        <SectionLink section="psicologia" badge="em breve" />
        <SectionLink section="saude" badge="em breve" />
        <SectionLink section="emocional" badge="em breve" />
      </div>
      <div className="mt-3">
        <SectionLink section="crise" />
      </div>
    </div>
  );
}
