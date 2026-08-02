import { renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { describe, expect, it } from "vitest";

import type { UiShellDataSource } from "../types";
import {
  UiShellDataProvider,
  useUiShellDataSource,
} from "./data-source-provider";
import {
  createMockDataSource,
  mockDataSource,
} from "./mock-data-source";

describe("UiShellDataProvider", () => {
  it("uses the runnable mock adapter when no provider is mounted", () => {
    const { result } = renderHook(() => useUiShellDataSource());
    expect(result.current).toBe(mockDataSource);
  });

  it("provides a host adapter to shell consumers", () => {
    const customDataSource: UiShellDataSource = createMockDataSource();
    const wrapper = ({ children }: PropsWithChildren) => (
      <UiShellDataProvider dataSource={customDataSource}>
        {children}
      </UiShellDataProvider>
    );
    const { result } = renderHook(() => useUiShellDataSource(), { wrapper });

    expect(result.current).toBe(customDataSource);
  });
});

