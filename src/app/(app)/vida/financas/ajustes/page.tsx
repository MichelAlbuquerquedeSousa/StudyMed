import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { VidaHeader } from "@/components/vida/vida-ui";
import { FinGate } from "@/components/vida/financas/fin-ui";
import { FinAjustes } from "@/components/vida/financas/fin-ajustes";

export const metadata: Metadata = { title: "Ajustes de finanças · StudyMed" };

export default function FinAjustesPage() {
  return (
    <div>
      <Link href="/vida/financas" className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-3 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" /> Meu mês livre
      </Link>
      <VidaHeader section="financas" title="Ajustes de finanças" subtitle="Reserva, dinheiro guardado e contas" />
      <FinGate>
        <FinAjustes />
      </FinGate>
    </div>
  );
}

