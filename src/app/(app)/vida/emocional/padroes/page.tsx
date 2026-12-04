import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { EmoGate, EmoTabs } from "@/components/vida/emocional/emo-ui";
import { Padroes } from "@/components/vida/emocional/padroes";

export const metadata: Metadata = { title: "Padrões · Emocional · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="emocional" title="Padrões" />
      <EmoTabs current="padroes" />
      <EmoGate>
        <Padroes />
      </EmoGate>
    </div>
  );
}
