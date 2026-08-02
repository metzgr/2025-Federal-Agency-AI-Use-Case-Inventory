import {
  createContext,
  useContext,
  useMemo,
  type PropsWithChildren,
} from "react";

import {
  resolveShellCapabilities,
  shellConfig,
  type ResolvedShellCapabilities,
  type ShellConfig,
} from "../config";
import type { UiShellDataSource } from "../types";

const UiShellDataContext = createContext<UiShellDataSource | null>(null);

export interface UiShellDataProviderProps extends PropsWithChildren {
  dataSource: UiShellDataSource;
}

export function UiShellDataProvider({
  dataSource,
  children,
}: UiShellDataProviderProps) {
  return (
    <UiShellDataContext.Provider value={dataSource}>
      {children}
    </UiShellDataContext.Provider>
  );
}

/** Return the explicitly configured production or test adapter. */
export function useUiShellDataSource(): UiShellDataSource {
  const dataSource = useContext(UiShellDataContext);
  if (!dataSource) {
    throw new Error("useUiShellDataSource must be used within UiShellDataProvider.");
  }
  return dataSource;
}

export function useShellCapabilities(
  config: ShellConfig = shellConfig,
): ResolvedShellCapabilities {
  const dataSource = useUiShellDataSource();
  return useMemo(
    () => resolveShellCapabilities(dataSource, config),
    [config, dataSource],
  );
}
