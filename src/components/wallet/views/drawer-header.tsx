import { ArrowLeft } from "lucide-react";
import { type ReactNode } from "react";
import { IconButton } from "@/components/ui/button";

export function DrawerHeader({
  title,
  onBack,
  right,
}: {
  title?: ReactNode;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2 px-4">
      {onBack && (
        <IconButton onClick={onBack} aria-label="Back" className="-ml-1.5">
          <ArrowLeft className="size-5" />
        </IconButton>
      )}
      <div className="min-w-0 flex-1 text-base font-semibold">{title}</div>
      {right}
    </div>
  );
}
