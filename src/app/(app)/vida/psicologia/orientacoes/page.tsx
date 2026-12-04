import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { PsyGate, PsyTabs } from "@/components/vida/psicologia/psy-ui";
import { PsyOrientacoes } from "@/components/vida/psicologia/orientacoes";

export const metadata: Metadata = { title: "Orientações · Psicologia · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="psicologia" title="Orientações" />
      <PsyTabs current="orientacoes" />
      <PsyGate>
        <PsyOrientacoes />
      </PsyGate>
    </div>
  );
}
