"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

/**
 * Sem internet na Vida: por segurança os dados não ficam no aparelho, então avisamos em vez de
 * mostrar dados antigos. O Plano de crise é a exceção (abre offline).
 */
export function VidaOffline({ children }: { children: React.ReactNode }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const pathname = usePathname();
  if (online || pathname === "/vida/crise") return <>{children}</>;
  return (
    <div className="mx-auto mt-10 max-w-md rounded-3xl border border-line bg-surface p-6 text-center" role="status">
      <WifiOff className="mx-auto mb-3 size-8 text-muted" />
      <h1 className="text-lg font-semibold">Sem internet</h1>
      <p className="mt-1 text-sm text-muted">
        Por segurança, os dados da área Vida não ficam guardados no aparelho. Assim que a conexão voltar, eles aparecem aqui.
      </p>
      <Link href="/vida/crise" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-fg">
        Abrir Plano de crise
      </Link>
      <p className="mt-3 text-sm">
        CVV{" "}
        <a href="tel:188" className="font-semibold underline">
          188
        </a>{" "}
        · SAMU{" "}
        <a href="tel:192" className="font-semibold underline">
          192
        </a>
      </p>
    </div>
  );
}
