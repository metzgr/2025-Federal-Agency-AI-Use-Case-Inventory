import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/profile-page-loader", () => ({
  loadProfilePage: () => Promise.reject(new Error("profile chunk unavailable")),
}));

import App from "./App";

afterEach(cleanup);

describe("App profile route failure", () => {
  it("keeps the application usable when the lazy profile chunk cannot load", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <MemoryRouter
          initialEntries={["/profiles/example"]}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <App />
        </MemoryRouter>,
      );

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("This profile could not be loaded.");
      expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    } finally {
      consoleError.mockRestore();
    }
  });
});
