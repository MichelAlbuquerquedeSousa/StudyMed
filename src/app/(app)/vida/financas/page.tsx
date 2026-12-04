import type { Metadata } from "next";
import { ComingSoon, VidaHeader } from "@/components/vida/vida-ui";

export const metadata: Metadata = { title: "Finanças · StudyMed" };

export default function FinancasPage() {
  return (
    <div>
      <VidaHeader section="financas" />
      <ComingSoon
        section="financas"
        items={[
          "Meu mês livre: renda, contas, reserva automática e quanto sobra por dia",
          "Contas pagas do mês, saldo do banco e dinheiro guardado",
          "Histórico dos últimos 12 meses",
          "Planejamento de compras com data prevista",
          "Raio-x das contas: o que pesa mais e quanto sobraria reduzindo",
        ]}
      />
    </div>
  );
}
