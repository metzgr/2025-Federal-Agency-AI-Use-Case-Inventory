import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CatalogFacet } from "@/types";

import { FacetCombobox } from "./FacetCombobox";

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, "ResizeObserver", {
  configurable: true,
  writable: true,
  value: ResizeObserverMock,
});

Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
  configurable: true,
  value: vi.fn(),
});

afterEach(cleanup);

const agencyFacet: CatalogFacet = {
  id: "agency",
  label: "Agency",
  placeholder: "All agencies",
  selection: "multiple",
  options: [
    {
      id: "treasury",
      label: "Department of the Treasury",
      count: 145,
    },
    {
      id: "osc",
      label: "Office of Special Counsel",
      count: 7,
    },
  ],
};

describe("FacetCombobox", () => {
  it("uses a native sibling clear control and preserves selected option state", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <FacetCombobox
        facet={agencyFacet}
        value={["treasury", "osc"]}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole("button", {
      name: /Department of the Treasury \+1/,
    });
    const clear = screen.getByRole("button", { name: "Clear agencies" });
    expect(clear.tagName).toBe("BUTTON");
    expect(clear.parentElement).toBe(trigger.parentElement);
    expect(trigger).not.toContainElement(clear);

    await user.click(trigger);
    const popover = screen.getByLabelText("Agency filter options");
    expect(popover).toHaveClass("w-[min(24rem,calc(100vw-2rem))]");

    const selectedOption = screen.getByRole("option", {
      name: "Department of the Treasury, 145 results",
    });
    expect(selectedOption).toHaveAttribute("aria-checked", "true");
    expect(selectedOption).toHaveAttribute("data-filter-selected");

    const optionSearch = screen.getByRole("combobox", {
      name: "Search agency options",
    });
    await user.type(optionSearch, "missing");
    expect(
      screen.getByText("No agency options found").closest('[role="status"]'),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(trigger);
    expect(
      screen.getByRole("combobox", { name: "Search agency options" }),
    ).toHaveValue("");
    expect(
      screen.getByRole("option", {
        name: "Department of the Treasury, 145 results",
      }),
    ).toHaveAttribute("data-filter-selected");

    await user.keyboard("{Escape}");
    await user.click(clear);
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});
