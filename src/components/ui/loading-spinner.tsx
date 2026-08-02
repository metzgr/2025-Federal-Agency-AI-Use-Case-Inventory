import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

export interface LoadingSpinnerProps {
  className?: string;
  decorative?: boolean;
  label?: string;
  showLabel?: boolean;
}

function LoadingSpinner({
  className,
  decorative = false,
  label = "Loading",
  showLabel = false,
}: LoadingSpinnerProps) {
  return (
    <span
      data-slot="loading-spinner"
      role={decorative ? undefined : "status"}
      aria-live={decorative ? undefined : "polite"}
      aria-label={decorative ? undefined : label}
      className={cn(
        "inline-flex items-center justify-center",
        showLabel && "gap-2",
      )}
    >
      <Loader2
        aria-hidden="true"
        className={cn(
          "size-4 animate-spin text-muted-foreground motion-reduce:hidden",
          className,
        )}
      />
      {showLabel ? (
        <span>{label}</span>
      ) : decorative ? null : (
        <span className="sr-only">{label}</span>
      )}
    </span>
  );
}

function PageLoadingSpinner({
  className,
  label = "Loading page",
}: LoadingSpinnerProps) {
  return (
    <div
      className={cn(
        "flex min-h-screen items-center justify-center bg-background",
        className,
      )}
    >
      <LoadingSpinner className="size-6" label={label} />
    </div>
  );
}

function InlineLoadingSpinner({
  className,
  label = "Loading",
}: LoadingSpinnerProps) {
  return <LoadingSpinner className={cn("size-5", className)} label={label} />;
}

export { InlineLoadingSpinner, LoadingSpinner, PageLoadingSpinner };
