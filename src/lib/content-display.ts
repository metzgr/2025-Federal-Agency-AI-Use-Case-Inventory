import type { CalloutBlock, DisplayBadge } from "@/types";

export function displayTitle(value: string): string {
  return value.endsWith(".") && !value.endsWith("..")
    ? value.slice(0, -1)
    : value;
}

export function displayTopicLabel(value: string): string {
  let label: string;
  switch (value) {
    case "Consolidated COTS (not applicable)":
    case "Emergency Management":
      label = "Emergency Mgmt";
      break;
    case "Topic not reported":
      label = "Topic Not Reported";
      break;
    default:
      label = value;
  }
  return label.replace(/\s+and\s+/gi, " & ");
}

export function safeContentHref(value: string | undefined): string | undefined {
  const href = value?.trim();
  if (!href) return undefined;
  if (href.startsWith("/") && !href.startsWith("//")) return href;

  try {
    const parsed = new URL(href);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? href : undefined;
  } catch {
    return undefined;
  }
}

export function badgeToneClass(tone: DisplayBadge["tone"]): string | undefined {
  return tone === "accent" ? "border-highlight/70 bg-highlight/25 text-foreground" : undefined;
}

export function calloutToneClass(tone: CalloutBlock["tone"]): string | undefined {
  return tone === "accent" ? "border-highlight/70 bg-highlight/15" : undefined;
}
