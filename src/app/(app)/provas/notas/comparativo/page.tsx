import type { Metadata } from "next";
import { ComparisonView } from "@/components/performance/reports";

export const metadata: Metadata = { title: "Comparativo entre semestres" };

export default function Page() {
  return <ComparisonView />;
}
