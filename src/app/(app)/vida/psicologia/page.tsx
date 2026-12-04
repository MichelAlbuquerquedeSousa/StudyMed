import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { PsyGate, PsyTabs } from "@/components/vida/psicologia/psy-ui";
import { PsyPainel } from "@/components/vida/psicologia/painel";

export const metadata: Metadata = { title: "Psicologia · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="psicologia" />
      <PsyTabs current="painel" />
      <PsyGate>
        <PsyPainel />
      </PsyGate>
    </div>
  );
}
