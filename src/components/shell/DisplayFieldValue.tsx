import { safeContentHref } from "@/lib/content-display";
import { cn } from "@/lib/utils";
import type { DisplayField } from "@/types";

export function DisplayFieldValue({
  field,
  className,
}: {
  field: DisplayField;
  className?: string;
}) {
  const href = safeContentHref(field.href);
  if (!href) return <span className={className}>{field.value}</span>;

  const external = !href.startsWith("/");
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className={cn("underline decoration-border underline-offset-4 hover:decoration-foreground", className)}
    >
      {field.value}
    </a>
  );
}
