import type { Metadata } from "next";
import { CompanyView } from "@/components/views/company-view";

export const metadata: Metadata = { title: "Company profile" };

export default function CompanyPage() {
  return <CompanyView />;
}
