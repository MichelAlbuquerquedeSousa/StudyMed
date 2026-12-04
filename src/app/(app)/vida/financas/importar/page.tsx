import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { VidaHeader } from "@/components/vida/vida-ui";
import { FinGate } from "@/components/vida/financas/fin-ui";
import { FinImportar } from "@/components/vida/financas/fin-importar";

export const metadata: Metadata = { title: "Importar finanças · StudyMed" };

export default function FinImportarPage() {
  return (
    <div>
      <Link href="/vida/financas" className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-3 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" /> Meu mês livre
      </Link>
      <VidaHeader section="financas" title="Importar da ferramenta antiga" subtitle="Cole os dados, confira e confirme" />
      <FinGate>
        <FinImportar />
      </FinGate>
    </div>
  );
}
