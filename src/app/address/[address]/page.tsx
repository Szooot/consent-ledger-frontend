import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { AddressView } from "@/components/views/address-view";

export default function AddressPage({ params }: PageProps<"/address/[address]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-12 sm:px-6">
          <Skeleton className="h-20 w-full max-w-xl" />
          <Skeleton className="h-64 rounded-[20px]" />
        </div>
      }
    >
      <AddressView params={params} />
    </Suspense>
  );
}
