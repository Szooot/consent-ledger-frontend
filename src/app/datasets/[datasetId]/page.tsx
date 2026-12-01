import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { DatasetDetailView } from "@/components/views/dataset-detail-view";

export default function DatasetPage({ params }: PageProps<"/datasets/[datasetId]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <DatasetDetailView params={params} />
    </Suspense>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-12 sm:px-6">
      <Skeleton className="h-24 w-full max-w-lg" />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Skeleton className="h-96 rounded-[20px]" />
        <Skeleton className="h-96 rounded-[20px]" />
      </div>
    </div>
  );
}
