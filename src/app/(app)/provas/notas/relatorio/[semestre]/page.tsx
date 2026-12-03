import { Suspense } from "react";
import { ReportView } from "@/components/performance/reports";

export default function Page({ params }: PageProps<"/provas/notas/relatorio/[semestre]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface-2" />}>
      <Report params={params} />
    </Suspense>
  );
}

async function Report({ params }: { params: PageProps<"/provas/notas/relatorio/[semestre]">["params"] }) {
  const { semestre } = await params;
  return <ReportView semesterId={semestre} />;
}
