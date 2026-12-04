import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { HealthGate, SaudeTabs } from "@/components/vida/saude/saude-ui";
import { Cuidados } from "@/components/vida/saude/cuidados";

export const metadata: Metadata = { title: "Remédios e consultas · Saúde · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="saude" title="Remédios e consultas" />
      <SaudeTabs current="cuidados" />
      <HealthGate>
        <Cuidados />
      </HealthGate>
    </div>
  );
}
