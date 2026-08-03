import "@testing-library/jest-dom/vitest";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/pages/CatalogPage", () => ({
  default: () => <div data-testid="catalog-route">Catalog</div>,
}));

vi.mock("@/pages/ProfilePage", () => ({
  default: () => (
    <div data-testid="profile-route" data-plan-profile-scroll="">
      Profile
    </div>
  ),
}));

vi.mock("@/lib/api-docs-page-loader", () => ({
  loadApiDocsPage: () =>
    Promise.resolve({
      default: () => <div data-testid="api-docs-route">API documentation</div>,
    }),
}));

import App from "./App";

afterEach(cleanup);

describe("App profile viewport", () => {
  it("serves the exact API documentation route with the prototype banner", async () => {
    render(
      <MemoryRouter
        initialEntries={["/api"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByTestId("api-docs-route")).toBeVisible();
    expect(
      screen.getByText("A prototype from the U.S. Strategy Data Project"),
    ).toBeVisible();
  });

  it("allocates the remaining viewport and collapses the banner from profile-pane scroll", async () => {
    const { container } = render(
      <MemoryRouter
        initialEntries={["/profiles/example"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>,
    );

    const profileRoute = await screen.findByTestId("profile-route");
    const routeViewport = profileRoute.parentElement;
    const banner = container.querySelector<HTMLElement>("[data-usg-banner]");
    if (!routeViewport || !banner?.parentElement) {
      throw new Error("Profile viewport shell was unavailable");
    }

    expect(banner.parentElement).toHaveClass(
      "xl:flex",
      "xl:h-dvh",
      "xl:overflow-hidden",
    );
    expect(routeViewport).toHaveClass("min-h-0", "xl:flex-1");
    expect(banner).toHaveClass("shrink-0", "max-h-6");

    Object.defineProperty(profileRoute, "scrollTop", {
      configurable: true,
      value: 12,
    });
    fireEvent.scroll(profileRoute);

    await waitFor(() => {
      expect(banner).toHaveAttribute("data-collapsed", "");
      expect(banner).toHaveClass("max-h-0");
    });

    Object.defineProperty(profileRoute, "scrollTop", {
      configurable: true,
      value: 0,
    });
    fireEvent.scroll(profileRoute);

    await waitFor(() => {
      expect(banner).not.toHaveAttribute("data-collapsed");
      expect(banner).toHaveClass("max-h-6");
    });

    Object.defineProperty(window, "scrollY", {
      configurable: true,
      value: 12,
    });
    fireEvent.scroll(window);

    await waitFor(() => {
      expect(banner).toHaveAttribute("data-collapsed", "");
      expect(banner).toHaveClass("max-h-0");
    });

    Object.defineProperty(window, "scrollY", {
      configurable: true,
      value: 0,
    });
    fireEvent.scroll(window);

    await waitFor(() => expect(banner).not.toHaveAttribute("data-collapsed"));
  });
});
