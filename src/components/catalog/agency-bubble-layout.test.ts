import { describe, expect, it } from "vitest";

import {
  layoutBubbleGroups,
  type BubbleDatum,
} from "@/components/catalog/agency-bubble-layout";

function agency(
  id: string,
  label: string,
  count: number,
  categoryId: BubbleDatum["categoryId"],
): BubbleDatum {
  return { id, label, count, categoryId };
}

describe("layoutAgencyBubbleGroups", () => {
  it("uses the APEX chart inset and ring geometry", () => {
    const layout = layoutBubbleGroups([], [], 460, 380);

    expect(layout.ringRadius).toBe(174);
    expect(layout.first).toEqual([]);
    expect(layout.second).toEqual([]);
  });

  it("uses one population denominator and scale across both chart frames", () => {
    const layout = layoutBubbleGroups(
      [agency("cfo-a", "CFO A", 25, "cfo-act")],
      [
        agency("class-a", "Class A", 75, "classification"),
        agency("class-b", "Class B", 25, "classification"),
      ],
      460,
      380,
    );

    expect(layout.first[0]?.x).toBe(230);
    expect(layout.first[0]?.y).toBe(190);
    expect(layout.first[0]?.radius).toBeCloseTo(
      layout.second.find((bubble) => bubble.id === "class-b")!.radius,
      8,
    );
    expect(
      layout.second.find((bubble) => bubble.id === "class-a")!.radius,
    ).toBeGreaterThan(layout.first[0]!.radius);
  });

  it("makes visible circle area proportional to rounded agency share", () => {
    const layout = layoutBubbleGroups(
      [
        agency("large", "Large", 80, "cfo-act"),
        agency("small", "Small", 20, "cfo-act"),
      ],
      [],
      460,
      380,
    );
    const large = layout.first.find((bubble) => bubble.id === "large");
    const small = layout.first.find((bubble) => bubble.id === "small");

    expect(large).toBeDefined();
    expect(small).toBeDefined();
    expect((large!.radius ** 2) / small!.radius ** 2).toBeCloseTo(4, 8);
  });

  it("is deterministic for opaque string IDs regardless of input order", () => {
    const first = agency("agency:zeta", "Zeta agency", 10, "cfo-act");
    const second = agency("agency:alpha", "Alpha agency", 10, "cfo-act");

    const forward = layoutBubbleGroups([first, second], [], 460, 380).first;
    const reversed = layoutBubbleGroups([second, first], [], 460, 380).first;

    expect(forward).toEqual(reversed);
    expect(forward.map((bubble) => bubble.id)).toEqual([
      "agency:alpha",
      "agency:zeta",
    ]);
  });
});
