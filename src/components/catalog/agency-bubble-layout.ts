import * as d3 from "d3";

import type { DistributionGroup } from "@/types";

export type BubbleDatum = DistributionGroup;

export interface PositionedBubble extends BubbleDatum {
  x: number;
  y: number;
  radius: number;
}

interface PackedCircle extends d3.SimulationNodeDatum {
  item: BubbleDatum;
  x: number;
  y: number;
  r: number;
  visibleRadius: number;
}

interface PackedGroup {
  circles: PackedCircle[];
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  enclosingRadius: number;
}

const RAW_HALF_GAP = 0.018;
const RING_PADDING = 6;
const CARD_EDGE_INSET = 16;

function packGroup(
  items: readonly BubbleDatum[],
  total: number,
): PackedGroup {
  const circles = items
    .map((item) => {
      const percentageAtOneDecimal =
        total > 0
          ? Math.round((item.count / total) * 1_000) / 10
          : 0;
      const visibleRadius = Math.sqrt(percentageAtOneDecimal / 100);
      return {
        item,
        r: visibleRadius + RAW_HALF_GAP,
        visibleRadius,
        x: 0,
        y: 0,
      };
    })
    .sort(
      (left, right) =>
        right.item.count - left.item.count ||
        left.item.label.localeCompare(right.item.label),
    );

  d3.packSiblings(circles);
  if (circles.length === 0) {
    return {
      circles,
      width: 0,
      height: 0,
      centerX: 0,
      centerY: 0,
      enclosingRadius: 0,
    };
  }

  const enclosure = d3.packEnclose(circles);
  return {
    circles,
    width: enclosure.r * 2,
    height: enclosure.r * 2,
    centerX: enclosure.x,
    centerY: enclosure.y,
    enclosingRadius: enclosure.r,
  };
}

/**
 * Pack two dimensions into equal chart frames. Both panels share the larger
 * observed population total and one geometric scale, so equal counts remain
 * equal-sized across the two charts without double-counting the same records.
 */
export function layoutBubbleGroups(
  firstItems: readonly BubbleDatum[],
  secondItems: readonly BubbleDatum[],
  width: number,
  height: number,
): {
  first: PositionedBubble[];
  second: PositionedBubble[];
  ringRadius: number;
} {
  const firstTotal = firstItems.reduce((sum, item) => sum + item.count, 0);
  const secondTotal = secondItems.reduce((sum, item) => sum + item.count, 0);
  const sharedTotal = Math.max(firstTotal, secondTotal);
  const first = packGroup(firstItems, sharedTotal);
  const second = packGroup(secondItems, sharedTotal);
  const ringRadius = Math.min(width, height) / 2 - CARD_EDGE_INSET;
  const innerDiameter = (ringRadius - RING_PADDING) * 2;
  const widestGroup = Math.max(first.width, second.width, 1);
  const tallestGroup = Math.max(first.height, second.height, 1);
  const scale = Math.min(
    innerDiameter / widestGroup,
    innerDiameter / tallestGroup,
  );

  const position = (group: PackedGroup): PositionedBubble[] => {
    return group.circles.map((circle) => ({
      ...circle.item,
      x: width / 2 + (circle.x - group.centerX) * scale,
      y: height / 2 + (circle.y - group.centerY) * scale,
      radius: circle.visibleRadius * scale,
    }));
  };

  return {
    first: position(first),
    second: position(second),
    ringRadius,
  };
}
