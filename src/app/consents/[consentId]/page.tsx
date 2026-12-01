import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { ConsentDetailView } from "@/components/views/consent-detail-view";

export default function ConsentPage({ params }: PageProps<"/consents/[consentId]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-12 sm:px-6">
          <Skeleton className="h-24 w-full max-w-lg" />
          <Skeleton className="h-80 rounded-[20px]" />
        </div>
      }
    >
      <ConsentDetailView params={params} />
    </Suspense>
  );
}
