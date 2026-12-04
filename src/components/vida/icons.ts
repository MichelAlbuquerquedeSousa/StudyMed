import { Brain, HeartPulse, LayoutGrid, LifeBuoy, Smile, Wallet, type LucideIcon } from "lucide-react";
import type { VidaSection } from "@/lib/areas";

export const VIDA_ICONS: Record<VidaSection, LucideIcon> = {
  inicio: LayoutGrid,
  financas: Wallet,
  psicologia: Brain,
  saude: HeartPulse,
  emocional: Smile,
  crise: LifeBuoy,
};
