import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { HealthGate, SaudeTabs } from "@/components/vida/saude/saude-ui";
import { Pilates } from "@/components/vida/saude/pilates";

export const metadata: Metadata = { title: "Pilates · Saúde · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="saude" title="Pilates" />
      <SaudeTabs current="pilates" />
      <HealthGate>
        <Pilates />
      </HealthGate>
    </div>
  );
}
