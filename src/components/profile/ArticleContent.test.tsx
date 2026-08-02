import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { richProfileFixture } from "@/data/fixtures";

import { ArticleContent } from "./ArticleContent";

afterEach(cleanup);

describe("ArticleContent entrance choreography", () => {
  it("reveals the first meaningful article in staged motion", () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ArticleContent
          article={richProfileFixture.articles[0]}
          animateEntrance
        />
      </MemoryRouter>,
    );

    const heading = screen.getByRole("heading", {
      name: "Arrive before the lights come on",
      level: 2,
    });
    const article = heading.closest("article");

    expect(heading.querySelector("span")).toHaveClass("title-reveal");
    expect(screen.getByText("Introduction")).toHaveClass(
      "rise-in",
      "[animation-delay:180ms]",
    );
    expect(article?.querySelector(".rule-draw")).toHaveClass(
      "rule-draw",
      "[animation-delay:300ms]",
    );
  });

  it("keeps later article selections immediate", () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ArticleContent
          article={richProfileFixture.articles[1]}
          animateEntrance={false}
        />
      </MemoryRouter>,
    );

    const heading = screen.getByRole("heading", {
      name: "The language of a market",
      level: 2,
    });
    expect(heading.querySelector("span")).not.toHaveClass("title-reveal");
    expect(screen.getByText("Chapter one")).not.toHaveClass("rise-in");
    expect(heading.closest("article")?.querySelector(".rule-draw")).toBeNull();
  });
});
