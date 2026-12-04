import type { Metadata } from "next";
import { ComingSoon, VidaHeader } from "@/components/vida/vida-ui";

export const metadata: Metadata = { title: "Saúde · StudyMed" };

export default function SaudePage() {
  return (
    <div>
      <VidaHeader section="saude" />
      <ComingSoon
        section="saude"
        items={["Consultas e retornos", "Medicamentos (ativos e encerrados)", "Metas de saúde com progresso", "Pilates: aula com um toque, meta da semana e gráfico", "Bioimpedância: exames, evolução e comparação"]}
      />
    </div>
  );
}
