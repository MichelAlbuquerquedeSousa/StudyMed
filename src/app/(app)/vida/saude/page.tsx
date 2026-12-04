import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { HealthGate, SaudeTabs } from "@/components/vida/saude/saude-ui";
import { SaudeResumo } from "@/components/vida/saude/resumo";

export const metadata: Metadata = { title: "Saúde · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="saude" />
      <SaudeTabs current="resumo" />
      <HealthGate>
        <SaudeResumo />
      </HealthGate>
    </div>
  );
}
