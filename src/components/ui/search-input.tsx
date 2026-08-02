import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface SearchInputProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
}

function SearchInput({
  ariaLabel = "Search",
  autoFocus,
  className,
  inputClassName,
  onValueChange,
  placeholder,
  value,
}: SearchInputProps) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        className={cn("pl-9 pr-9", inputClassName)}
        placeholder={placeholder}
        type="search"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
      />
      {value ? (
        <Button
          aria-label="Clear search"
          className="absolute right-1 top-1/2 size-8 -translate-y-1/2 [&_svg]:size-3"
          size="icon"
          type="button"
          variant="ghost"
          onClick={() => onValueChange("")}
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}

export { SearchInput };
