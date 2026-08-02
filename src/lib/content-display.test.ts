import { describe, expect, it } from "vitest";

import {
  badgeToneClass,
  calloutToneClass,
  displayTopicLabel,
  displayTitle,
  safeContentHref,
} from "./content-display";

describe("content display helpers", () => {
  it("allows HTTP(S) and same-origin absolute paths", () => {
    expect(safeContentHref("https://example.com/source")).toBe("https://example.com/source");
    expect(safeContentHref("/assets/cover.jpg")).toBe("/assets/cover.jpg");
  });

  it("rejects executable, malformed, and empty URLs", () => {
    expect(safeContentHref("javascript:alert(1)")).toBeUndefined();
    expect(safeContentHref("not a URL")).toBeUndefined();
    expect(safeContentHref("  ")).toBeUndefined();
  });

  it("maps the supported accent tone to semantic shell styling", () => {
    expect(badgeToneClass("accent")).toContain("highlight");
    expect(calloutToneClass("accent")).toContain("highlight");
    expect(badgeToneClass("neutral")).toBeUndefined();
  });

  it("hides a single terminal period without changing other punctuation", () => {
    expect(displayTitle("A reported use case.")).toBe("A reported use case");
    expect(displayTitle("A reported use case...")).toBe("A reported use case...");
    expect(displayTitle("A reported use case?")).toBe("A reported use case?");
  });

  it("normalizes compact topic labels without changing source data", () => {
    expect(displayTopicLabel("Topic not reported")).toBe("Topic Not Reported");
    expect(displayTopicLabel("Emergency Management")).toBe("Emergency Mgmt");
    expect(displayTopicLabel("Consolidated COTS (not applicable)")).toBe(
      "Emergency Mgmt",
    );
    expect(displayTopicLabel("Service Delivery")).toBe("Service Delivery");
    expect(displayTopicLabel("Procurement and Finance Mgmt")).toBe(
      "Procurement & Finance Mgmt",
    );
    expect(displayTopicLabel("Energy & Environment")).toBe(
      "Energy & Environment",
    );
  });
});
