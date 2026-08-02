import { shellConfig } from "@/config";
import type { EntityTarget } from "@/types";

export function targetHref(target: EntityTarget): string {
  return shellConfig.routes.profile(target);
}
