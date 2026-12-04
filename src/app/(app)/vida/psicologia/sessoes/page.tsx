import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { PsyGate, PsyTabs } from "@/components/vida/psicologia/psy-ui";
import { PsySessoes } from "@/components/vida/psicologia/sessoes";

export const metadata: Metadata = { title: "Sessões · Psicologia · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="psicologia" title="Sessões de terapia" />
      <PsyTabs current="sessoes" />
      <PsyGate>
        <PsySessoes />
      </PsyGate>
    </div>
  );
}
