import { describe, expect, it } from "vitest";

import {
  parseCatalogUrlState,
  setCatalogFilterParam,
  setCatalogPageParam,
  setCatalogPreviewParam,
  setCatalogQueryParam,
} from "./catalog-url-state";

describe("catalog URL state", () => {
  it("parses search, repeated filters, one-based pages, and opaque preview IDs", () => {
    const state = parseCatalogUrlState(
      new URLSearchParams(
        "q=cover+crop&agency=usda&topic=service&topic=mission&page=3&preview=individual%3Ausda%3A061",
      ),
    );

    expect(state).toEqual({
      query: "cover crop",
      filters: {
        agency: "usda",
        topic: ["service", "mission"],
      },
      page: 2,
      previewId: "individual:usda:061",
    });
  });

  it("writes criteria without discarding independent catalog state", () => {
    const params = new URLSearchParams(
      "preview=opaque%3Aid&agency=usda&page=4",
    );

    setCatalogQueryParam(params, "  crop mapping  ");
    setCatalogFilterParam(params, "topic", ["service", "mission"]);
    setCatalogPageParam(params, 1);
    setCatalogPreviewParam(params, "opaque:id");

    expect(params.get("q")).toBe("  crop mapping  ");
    expect(params.get("agency")).toBe("usda");
    expect(params.getAll("topic")).toEqual(["service", "mission"]);
    expect(params.get("page")).toBe("2");
    expect(params.get("preview")).toBe("opaque:id");
  });

  it("drops empty values and clamps malformed pages to the first page", () => {
    const params = new URLSearchParams("q=test&impact=high-impact&page=nope");
    setCatalogQueryParam(params, " ");
    setCatalogFilterParam(params, "impact", undefined);
    setCatalogPageParam(params, 0);
    setCatalogPreviewParam(params, undefined);

    expect(params.toString()).toBe("");
    expect(parseCatalogUrlState(new URLSearchParams("page=-4")).page).toBe(0);
  });
});
