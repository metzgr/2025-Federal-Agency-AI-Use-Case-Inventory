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
import { mockDataSource } from "./mock-data-source";

const UiShellDataContext = createContext<UiShellDataSource>(mockDataSource);

export interface UiShellDataProviderProps extends PropsWithChildren {
  /** Defaults to the demo adapter so the extracted shell runs immediately. */
  dataSource?: UiShellDataSource;
}

export function UiShellDataProvider({
  dataSource = mockDataSource,
  children,
}: UiShellDataProviderProps) {
  return (
    <UiShellDataContext.Provider value={dataSource}>
      {children}
    </UiShellDataContext.Provider>
  );
}

/** The configured adapter; outside a provider this is the demo adapter. */
export function useUiShellDataSource(): UiShellDataSource {
  return useContext(UiShellDataContext);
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

