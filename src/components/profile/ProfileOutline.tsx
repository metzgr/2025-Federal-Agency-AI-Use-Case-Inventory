import { Building2Icon, LandmarkIcon, WrenchIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { targetHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { ProfileNode } from "@/types";

function OutlineBranch({
  nodes,
  profileId,
  selectedNodeId,
  tabId,
  depth,
}: {
  nodes: ProfileNode[];
  profileId: string;
  selectedNodeId?: string;
  tabId?: string;
  depth: number;
}) {
  return (
    <ul className={cn("flex flex-col", depth > 0 && "ml-3 border-l pl-3")}>
      {nodes.map((node, index) => {
        const selected = node.id === selectedNodeId;
        return (
          <li key={node.id} className="relative">
            <Link
              to={targetHref({
                profileId,
                nodeId: node.id,
                articleId: node.articleId,
                tabId,
              })}
              aria-current={selected ? "page" : undefined}
              className={cn(
                "group flex items-start gap-2 rounded-md px-2 py-2 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                selected && "bg-card",
              )}
            >
              {depth === 0 ? (
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted font-cond text-xs font-semibold">
                  {index + 1}
                </span>
              ) : null}
              <span className="min-w-0 flex-1">
                {node.kindLabel ? (
                  <span className="block font-cond text-[10px] font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                    {node.kindLabel}
                  </span>
                ) : null}
                <span className="block text-sm font-medium leading-5 text-foreground underline-offset-4 group-hover:underline">
                  {node.label}
                </span>
                {node.title && node.title !== node.label ? (
                  <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">{node.title}</span>
                ) : null}
              </span>
            </Link>
            {node.children?.length ? (
              <OutlineBranch
                nodes={node.children}
                profileId={profileId}
                selectedNodeId={selectedNodeId}
                tabId={tabId}
                depth={depth + 1}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function GroupedOutlineSection({
  label,
  nodes,
  profileId,
  selectedNodeId,
  tabId,
}: {
  label: string;
  nodes: ProfileNode[];
  profileId: string;
  selectedNodeId?: string;
  tabId?: string;
}) {
  const SectionIcon =
    label === "Bureau or component"
      ? LandmarkIcon
      : label === "Product or service"
        ? WrenchIcon
        : Building2Icon;

  return (
    <section
      data-outline-section={label}
      className="relative border-b pb-5 last:border-b-0"
    >
      <div className="flex gap-1">
        <div className="flex w-7 shrink-0 flex-col">
          <span
            data-outline-icon
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"
          >
            <SectionIcon className="size-3" aria-hidden="true" />
          </span>
          <span
            data-outline-spine
            aria-hidden="true"
            className="ml-[13.5px] w-px flex-1 self-start bg-border"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mt-[3px] rounded-md px-2 py-0.5">
            <h2 className="text-sm font-semibold leading-5 text-foreground">
              {label}
            </h2>
          </div>
        </div>
      </div>
      <div className="relative space-y-0 pl-8 pt-3">
        <span
          data-outline-spine
          aria-hidden="true"
          className="absolute left-[13.5px] top-0 h-3 w-px bg-border"
        />
        {nodes.map((node, index) => {
          const selected = node.id === selectedNodeId;
          const last = index === nodes.length - 1;
          return (
            <div key={node.id} className="relative pb-0">
              {!last ? (
                <span
                  data-outline-spine
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-[18.5px] bottom-0 top-0 w-px bg-border"
                />
              ) : null}
              <span
                data-outline-branch
                aria-hidden="true"
                className="pointer-events-none absolute -left-[18.5px] top-0 h-[19px] w-[20px] rounded-bl-xl border-b border-l border-border"
              />
              <div data-outline-item className="group rounded-sm px-2 py-[5px]">
                <Link
                  to={targetHref({
                    profileId,
                    nodeId: node.id,
                    articleId: node.articleId,
                    tabId,
                  })}
                  aria-current={selected ? "page" : undefined}
                  className="block w-full rounded-sm text-left leading-[1.25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span
                    className={cn(
                      "min-w-0 text-[13px] font-medium leading-[1.25] text-foreground decoration-1 underline-offset-4",
                      selected
                        ? "underline decoration-solid group-hover:decoration-solid group-focus-within:decoration-solid"
                        : "group-hover:underline group-hover:decoration-dotted group-focus-within:underline group-focus-within:decoration-dotted",
                    )}
                  >
                    {node.label}
                  </span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function GroupedOutline({
  nodes,
  profileId,
  selectedNodeId,
  tabId,
}: {
  nodes: ProfileNode[];
  profileId: string;
  selectedNodeId?: string;
  tabId?: string;
}) {
  const groups = new Map<string, ProfileNode[]>();
  for (const node of nodes) {
    const label = node.kindLabel || "Other";
    groups.set(label, [...(groups.get(label) || []), node]);
  }

  return (
    <div className="space-y-5">
      {[...groups.entries()].map(([label, groupedNodes]) => (
        <GroupedOutlineSection
          key={label}
          label={label}
          nodes={groupedNodes}
          profileId={profileId}
          selectedNodeId={selectedNodeId}
          tabId={tabId}
        />
      ))}
    </div>
  );
}

export function ProfileOutline({
  nodes,
  profileId,
  selectedNodeId,
  tabId,
  ariaLabel = "Profile outline",
  grouped = false,
}: {
  nodes: ProfileNode[];
  profileId: string;
  selectedNodeId?: string;
  tabId?: string;
  ariaLabel?: string;
  grouped?: boolean;
}) {
  if (nodes.length === 0) {
    return <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">No outline is available.</p>;
  }
  return (
    <nav aria-label={ariaLabel}>
      {grouped ? (
        <GroupedOutline
          nodes={nodes}
          profileId={profileId}
          selectedNodeId={selectedNodeId}
          tabId={tabId}
        />
      ) : (
        <OutlineBranch
          nodes={nodes}
          profileId={profileId}
          selectedNodeId={selectedNodeId}
          tabId={tabId}
          depth={0}
        />
      )}
    </nav>
  );
}
