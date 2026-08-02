import type { Ref } from "react";
import { SearchIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SearchField({
  value,
  onValueChange,
  placeholder,
  label = "Search",
  className,
  inputRef,
}: {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  label?: string;
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1", className)} role="search">
      <SearchIcon
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        type="text"
        inputMode="search"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 pl-9 pr-9"
      />
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-0 top-0 [&_svg]:size-3"
          onClick={() => onValueChange("")}
          aria-label="Clear search"
        >
          <XIcon />
        </Button>
      ) : null}
    </div>
  );
}
