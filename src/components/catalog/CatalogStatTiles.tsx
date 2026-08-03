import { useEffect, useState } from "react";
import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { CatalogStatFilter } from "@/types";

const GRID_CLASS = "grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5";
const MANUKA_FONT = '700 3rem "Manuka"';

function useManukaFontReady() {
  const [ready, setReady] = useState(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return true;
    return document.fonts.check(MANUKA_FONT);
  });

  useEffect(() => {
    if (ready || typeof document === "undefined" || !("fonts" in document)) {
      return;
    }

    let active = true;
    void document.fonts
      .load(MANUKA_FONT)
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, [ready]);

  return ready;
}

export function CatalogStatTiles({
  stats,
  activeId,
  onSelect,
}: {
  stats: CatalogStatFilter[];
  activeId: string;
  onSelect: (stat: CatalogStatFilter) => void;
}) {
  const manukaFontReady = useManukaFontReady();

  if (!manukaFontReady) return <CatalogStatTilesSkeleton />;

  return (
    <div
      className={GRID_CLASS}
      role="group"
      aria-label="Development stage filters"
    >
      {stats.map((stat) => (
        <button
          type="button"
          key={stat.id}
          aria-pressed={activeId === stat.id}
          onClick={() => onSelect(stat)}
          className={cn(
            "relative flex min-w-0 flex-col justify-start gap-3 rounded-lg border p-5 text-left transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            activeId === stat.id ? "border-card bg-card" : "hover:border-card hover:bg-card",
          )}
          aria-label={`${stat.label}, ${stat.count.toLocaleString()} ${stat.count === 1 ? "item" : "items"}`}
        >
          <span className="text-xs font-cond font-semibold uppercase tracking-[0.02em] text-muted-foreground">
            {stat.label}
          </span>
          {activeId === stat.id ? (
            <span className="absolute right-4 top-4 inline-flex size-6 items-center justify-center text-foreground">
              <CheckIcon className="size-4" aria-hidden="true" />
            </span>
          ) : null}
          <span className="font-manuka text-5xl font-bold text-foreground">{stat.count.toLocaleString()}</span>
        </button>
      ))}
    </div>
  );
}

export function CatalogStatTilesSkeleton() {
  return (
    <div className={GRID_CLASS} aria-hidden="true" data-catalog-stats-loading="">
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          className="flex min-h-[106px] min-w-0 animate-pulse flex-col gap-3 rounded-lg border p-5 motion-reduce:animate-none"
        >
          <span className="h-3 w-14 rounded-sm bg-muted-foreground/10" />
          <span className="h-12 w-12 rounded-sm bg-muted-foreground/10" />
        </div>
      ))}
    </div>
  );
}
