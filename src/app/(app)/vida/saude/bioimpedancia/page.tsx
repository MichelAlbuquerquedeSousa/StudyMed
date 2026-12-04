import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { HealthGate, SaudeTabs } from "@/components/vida/saude/saude-ui";
import { Bioimpedancia } from "@/components/vida/saude/bio";

export const metadata: Metadata = { title: "Bioimpedância · Saúde · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="saude" title="Bioimpedância" />
      <SaudeTabs current="bio" />
      <HealthGate>
        <Bioimpedancia />
      </HealthGate>
    </div>
  );
}
