import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/profile-page-loader", () => ({
  loadProfilePage: () => new Promise(() => undefined),
}));

import App from "./App";

afterEach(cleanup);

describe("App profile route loading", () => {
  it("shows only a spinner while the profile chunk resolves", () => {
    render(
      <MemoryRouter
        initialEntries={["/profiles/example"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>,
    );

    const status = screen.getByRole("status", { name: "Loading" });
    expect(status).toBeVisible();
    expect(status.textContent).toBe("");
    expect(
      status.querySelector('[data-slot="loading-spinner"] svg'),
    ).toHaveClass("animate-spin");
    expect(screen.queryByText("Loading")).not.toBeInTheDocument();
  });
});
