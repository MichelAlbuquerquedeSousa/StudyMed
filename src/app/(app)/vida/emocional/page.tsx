import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { EmoGate, EmoTabs } from "@/components/vida/emocional/emo-ui";
import { Registrar } from "@/components/vida/emocional/registrar";

export const metadata: Metadata = { title: "Emocional · StudyMed" };

export default function Page() {
  return (
    <div>
      <VidaHeader section="emocional" />
      <EmoTabs current="registrar" />
      <EmoGate>
        <Registrar />
      </EmoGate>
    </div>
  );
}
