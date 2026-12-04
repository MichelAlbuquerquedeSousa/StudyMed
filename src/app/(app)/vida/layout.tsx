import { Suspense } from "react";
import { VidaOffline } from "@/components/vida/vida-offline";

/** Área Vida: exige login (proxy) e não guarda dados no aparelho (ver store/vida-store.ts). */
export default function VidaLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={children}>
      <VidaOffline>{children}</VidaOffline>
    </Suspense>
  );
}
