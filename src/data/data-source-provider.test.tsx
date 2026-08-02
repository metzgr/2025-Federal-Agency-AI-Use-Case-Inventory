import { renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { describe, expect, it, vi } from "vitest";

import type { UiShellDataSource } from "../types";
import {
  UiShellDataProvider,
  useUiShellDataSource,
} from "./data-source-provider";
import { createMockDataSource } from "./mock-data-source";

describe("UiShellDataProvider", () => {
  it("fails closed when no adapter provider is mounted", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => renderHook(() => useUiShellDataSource())).toThrow(
        "useUiShellDataSource must be used within UiShellDataProvider.",
      );
    } finally {
      consoleError.mockRestore();
    }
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
