import type { Metadata } from "next";
import { DatasetsView } from "@/components/views/datasets-view";

export const metadata: Metadata = { title: "Your data" };

export default function DatasetsPage() {
  return <DatasetsView />;
}
