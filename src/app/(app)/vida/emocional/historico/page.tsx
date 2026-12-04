import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { EmoGate, EmoTabs } from "@/components/vida/emocional/emo-ui";
import { Historico } from "@/components/vida/emocional/historico";

export const metadata: Metadata = { title: "Histórico · Emocional · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="emocional" title="Histórico" />
      <EmoTabs current="historico" />
      <EmoGate>
        <Historico />
      </EmoGate>
    </div>
  );
}
