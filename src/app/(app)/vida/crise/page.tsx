import type { Metadata } from "next";
import { Ambulance, Phone } from "lucide-react";
import { sectionVar } from "@/lib/areas";
import { ComingSoon, VidaHeader } from "@/components/vida/vida-ui";

export const metadata: Metadata = { title: "Plano de crise · StudyMed" };

export default function CrisePage() {
  return (
    <div className="space-y-4">
      <VidaHeader section="crise" />
      <div className="grid gap-3 sm:grid-cols-2" style={sectionVar("crise")}>
        <a href="tel:188" className="flex min-h-24 items-center gap-4 rounded-3xl border border-line bg-surface p-5 hover:border-[var(--sec)]">
          <span className="sec-icon grid size-12 shrink-0 place-items-center rounded-2xl">
            <Phone className="size-6" />
          </span>
          <span>
            <span className="block text-lg font-semibold">CVV — ligue 188</span>
            <span className="block text-sm text-muted">Apoio emocional, 24 horas, gratuito. Também por chat em cvv.org.br</span>
          </span>
        </a>
        <a href="tel:192" className="flex min-h-24 items-center gap-4 rounded-3xl border border-line bg-surface p-5 hover:border-[var(--sec)]">
          <span className="sec-icon grid size-12 shrink-0 place-items-center rounded-2xl">
            <Ambulance className="size-6" />
          </span>
          <span>
            <span className="block text-lg font-semibold">SAMU — ligue 192</span>
            <span className="block text-sm text-muted">Emergência médica, 24 horas</span>
          </span>
        </a>
      </div>
      <ComingSoon
          section="crise"
          items={["Meu plano escrito com a psicóloga: sinais de alerta e técnicas que funcionam para mim", "Com quem falar e telefones", "Abre mesmo sem internet"]}
        />
    </div>
  );
}
