import "@testing-library/jest-dom/vitest";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { AppNavigation } from "./AppNavigation";

afterEach(cleanup);

describe("AppNavigation", () => {
  it("marks the active top-level route instead of hard-coding the catalog", () => {
    render(
      <MemoryRouter
        initialEntries={["/api"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppNavigation />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));

    expect(screen.getByRole("link", { name: "API Docs" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Catalog" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
