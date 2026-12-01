import type { Metadata } from "next";
import { AccessView } from "@/components/views/access-view";

export const metadata: Metadata = { title: "Access" };

export default function AccessPage() {
  return <AccessView />;
}
