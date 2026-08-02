import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

export interface LoadingSpinnerProps {
  className?: string;
  label?: string;
}

function LoadingSpinner({
  className,
  label = "Loading",
}: LoadingSpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={label}
      className="inline-flex items-center justify-center"
    >
      <Loader2
        aria-hidden="true"
        className={cn("size-4 animate-spin text-muted-foreground", className)}
      />
      <span className="sr-only">{label}</span>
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
