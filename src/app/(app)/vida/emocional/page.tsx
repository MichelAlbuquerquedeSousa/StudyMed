import type { Metadata } from "next";
import { ComingSoon, VidaHeader } from "@/components/vida/vida-ui";

export const metadata: Metadata = { title: "Emocional · StudyMed" };

export default function EmocionalPage() {
  return (
    <div>
      <VidaHeader section="emocional" />
      <ComingSoon
        section="emocional"
        items={["Registro do dia em menos de 30 segundos", "Humor, ansiedade, energia, sono, pilates, gatilhos e o que ajudou", "Gráficos da semana e do mês", "Padrões calculados (ex.: ansiedade × horas de sono)"]}
      />
    </div>
  );
}
