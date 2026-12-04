import type { Metadata } from "next";
import { ComingSoon, VidaHeader } from "@/components/vida/vida-ui";

export const metadata: Metadata = { title: "Psicologia · StudyMed" };

export default function PsicologiaPage() {
  return (
    <div>
      <VidaHeader section="psicologia" />
      <ComingSoon
        section="psicologia"
        items={[
          "Sessões: pontos para levar, o que conversamos e minhas reflexões",
          "Orientações da psicóloga com status (em andamento, consegui, difícil)",
          "Temas com linha do tempo",
          "Pontos pendentes que aparecem na preparação da próxima sessão",
        ]}
      />
    </div>
  );
}
