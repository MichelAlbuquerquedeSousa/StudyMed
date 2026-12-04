import type { Metadata } from "next";
import { VidaHeader } from "@/components/vida/vida-ui";
import { FinGate } from "@/components/vida/financas/fin-ui";
import { FinTabs } from "@/components/vida/financas/fin-tabs";
import { Compras } from "@/components/vida/financas/compras";

export const metadata: Metadata = { title: "Planejamento de compras · StudyMed" };

export default function ComprasPage() {
  return (
    <div>
      <VidaHeader section="financas" title="Planejamento de compras" subtitle="Quanto falta, quanto separar e quando dá para comprar" />
      <FinTabs current="compras" />
      <FinGate>
        <Compras />
      </FinGate>
    </div>
  );
}
