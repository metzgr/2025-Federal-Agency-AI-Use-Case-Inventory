import { useMemo, useState } from "react";
import { CheckIcon, ChevronsUpDownIcon, ListFilterIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { CatalogFacet, CatalogFilterValue } from "@/types";

function selectedIds(value: CatalogFilterValue): string[] {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

export function FacetCombobox({
  facet,
  value,
  onChange,
  searchPlaceholder,
  triggerClassName,
}: {
  facet: CatalogFacet;
  value: CatalogFilterValue;
  onChange: (value: CatalogFilterValue) => void;
  searchPlaceholder?: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [optionQuery, setOptionQuery] = useState("");
  const selected = useMemo(() => selectedIds(value), [value]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const optionLabels = useMemo(
    () => new Map(facet.options.map((option) => [option.id, option.label])),
    [facet.options],
  );
  const selectedLabels = selected.map((id) => optionLabels.get(id) ?? id);
  const selectedLabel =
    selectedLabels.length > 1
      ? `${selectedLabels[0]} +${selectedLabels.length - 1}`
      : selectedLabels[0];
  const placeholder = facet.placeholder || `Filter by ${facet.label.toLowerCase()}`;
  const concisePlaceholder = placeholder.replace(/^All\s+/i, "");
  const triggerLabel = `${concisePlaceholder.charAt(0).toUpperCase()}${concisePlaceholder.slice(1)}`;
  const normalizedOptionQuery = optionQuery.trim().toLocaleLowerCase();
  const filteredOptionCount = normalizedOptionQuery
    ? facet.options.filter((option) =>
        `${option.label} ${option.id}`
          .toLocaleLowerCase()
          .includes(normalizedOptionQuery),
      ).length
    : facet.options.length;

  const toggleOption = (optionId: string) => {
    if (facet.selection === "single") {
      onChange(optionId === selected[0] ? undefined : optionId);
      setOpen(false);
      return;
    }
    const next = selectedSet.has(optionId)
      ? selected.filter((id) => id !== optionId)
      : [...selected, optionId];
    onChange(next.length > 0 ? next : undefined);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setOptionQuery("");
      }}
    >
      <div className="flex w-full min-w-0">
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={open}
            className={cn(
              "h-7 min-w-0 flex-1 justify-start gap-1 px-2 text-xs font-normal [&_svg]:size-3",
              selectedLabel && "rounded-r-none border-r-0 pr-1.5",
              !selectedLabel && "text-muted-foreground",
              triggerClassName,
            )}
          >
            <ListFilterIcon
              data-facet-filter-icon
              className="shrink-0"
              aria-hidden="true"
            />
            {selectedLabel ? (
              <span className="flex min-w-0 flex-1">
                <span className="min-w-0 truncate rounded-md bg-taupe-200/70 px-1.5 py-0.5 font-medium text-foreground">
                  {selectedLabel}
                </span>
              </span>
            ) : (
              <span className="min-w-0 flex-1 truncate text-left">{triggerLabel}</span>
            )}
            {!selectedLabel ? (
              <ChevronsUpDownIcon
                className="ml-0.5 size-3 shrink-0 opacity-50"
                aria-hidden="true"
              />
            ) : null}
          </Button>
        </PopoverTrigger>
        {selectedLabel ? (
          <button
            type="button"
            aria-label={`Clear ${triggerLabel.toLowerCase()}`}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-r-md border border-l-0 bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onClick={() => onChange(undefined)}
          >
              <XIcon className="size-3" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <PopoverContent
        className="w-[min(24rem,calc(100vw-2rem))] p-0"
        align="start"
        aria-label={`${facet.label} filter options`}
      >
        <Command
          label={`Search ${facet.label.toLowerCase()} options`}
          className="[&_[cmdk-input-wrapper]]:px-2.5"
        >
          <CommandInput
            className="h-9 py-2 text-xs"
            placeholder={searchPlaceholder || `Search ${facet.label.toLowerCase()}…`}
            aria-label={`Search ${facet.label.toLowerCase()} options`}
            value={optionQuery}
            onValueChange={setOptionQuery}
          />
          <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {filteredOptionCount === 0
              ? `No ${facet.label.toLowerCase()} options found`
              : `${filteredOptionCount.toLocaleString()} ${facet.label.toLowerCase()} ${filteredOptionCount === 1 ? "option" : "options"} available`}
          </p>
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup
              heading={facet.label}
              className="[&_[cmdk-group-heading]]:px-1.5"
            >
              {facet.options.map((option) => {
                const active = selectedSet.has(option.id);
                return (
                  <CommandItem
                    key={option.id}
                    value={`${option.label} ${option.id}`}
                    className="px-1.5 py-1 pr-6 text-xs data-[selected='true']:bg-muted/40 data-[selected='true']:text-foreground [&_svg]:size-3"
                    onSelect={() => toggleOption(option.id)}
                    aria-label={`${option.label}, ${option.count.toLocaleString()} results`}
                    aria-checked={active}
                    data-filter-selected={active ? "" : undefined}
                  >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    <span className="mr-2 shrink-0 tabular-nums text-muted-foreground">
                      {option.count.toLocaleString()}
                    </span>
                    <CheckIcon
                      className={cn("absolute right-1.5", active ? "opacity-100" : "opacity-0")}
                      aria-hidden="true"
                    />
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
