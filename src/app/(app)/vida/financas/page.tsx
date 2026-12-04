import type { Metadata } from "next";
import Link from "next/link";
import { Settings2 } from "lucide-react";
import { VidaHeader } from "@/components/vida/vida-ui";
import { FinGate } from "@/components/vida/financas/fin-ui";
import { MesLivre } from "@/components/vida/financas/mes-livre";
import { FinTabs } from "@/components/vida/financas/fin-tabs";

export const metadata: Metadata = { title: "Finanças · StudyMed" };

export default function FinancasPage() {
  return (
    <div>
      <VidaHeader
        section="financas"
        title="Meu mês livre"
        subtitle="Renda, contas e quanto sobra para gastar"
        actions={
          <Link href="/vida/financas/ajustes" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium hover:bg-surface-2">
            <Settings2 className="size-4" /> Ajustes
          </Link>
        }
      />
      <FinTabs current="mes" />
      <FinGate>
        <MesLivre />
      </FinGate>
    </div>
  );
}
