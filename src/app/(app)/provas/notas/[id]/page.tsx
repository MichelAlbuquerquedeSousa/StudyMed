import { Suspense } from "react";
import { DisciplineView } from "@/components/performance/discipline-view";

export default function Page({ params }: PageProps<"/provas/notas/[id]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-surface-2" />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<"/provas/notas/[id]">["params"] }) {
  const { id } = await params;
  return <DisciplineView id={id} />;
}
