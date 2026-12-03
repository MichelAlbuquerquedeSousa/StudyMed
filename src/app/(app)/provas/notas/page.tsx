import type { Metadata } from "next";
import { PerformanceView } from "@/components/performance/performance-view";

export const metadata: Metadata = { title: "Notas" };

export default function Page() {
  return <PerformanceView />;
}
