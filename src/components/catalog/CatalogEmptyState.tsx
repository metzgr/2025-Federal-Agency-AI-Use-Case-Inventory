import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

export function CatalogEmptyState({
  className,
  message = "No use cases match",
}: {
  className?: string;
  message?: string;
}) {
  return (
    <Empty
      className={cn("min-h-28 border border-dashed", className)}
      role="status"
    >
      <EmptyHeader>
        <EmptyTitle className="font-sans text-sm font-normal text-muted-foreground">
          {message}
        </EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}
