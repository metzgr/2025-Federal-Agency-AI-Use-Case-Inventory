import "@testing-library/jest-dom/vitest";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import ApiDocsPage from "./ApiDocsPage";

const OPEN_API_DOCUMENT = {
  openapi: "3.1.0",
  info: {
    title: "Federal AI Use Case Data API",
    version: "1.0.0",
  },
  servers: [{ url: "/api/v1" }],
  tags: [
    { name: "Use cases", description: "Browse complete reported records." },
    { name: "Semantic", description: "Build a semantic index." },
  ],
  paths: {
    "/use-cases": {
      get: {
        operationId: "listUseCases",
        tags: ["Use cases"],
        summary: "List federal AI use cases",
        description: "Returns a stable, paginated view of the public corpus.",
        parameters: [
          {
            name: "limit",
            in: "query",
            description: "Maximum number of records to return.",
            schema: { type: "integer", default: 200 },
          },
        ],
        responses: { "200": { description: "A page of use cases." } },
      },
    },
    "/semantic/manifest": {
      get: {
        operationId: "semanticManifest",
        tags: ["Semantic"],
        summary: "Read the semantic corpus manifest",
        responses: { "200": { description: "The current corpus version." } },
      },
    },
  },
  components: {
    schemas: {
      UseCase: {
        type: "object",
        description: "One published federal AI use case.",
        required: ["id"],
        properties: {
          id: { type: "string", description: "Opaque stable identity." },
          topic: { type: "string", nullable: true },
        },
      },
    },
  },
};

function response(body: unknown = OPEN_API_DOCUMENT, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 503,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

function renderPage() {
  return render(
    <MemoryRouter
      initialEntries={["/api"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ApiDocsPage />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ApiDocsPage", () => {
  it("loads OpenAPI at runtime and presents the agent-oriented reference", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response());
    vi.stubGlobal("fetch", fetchMock);

    renderPage();

    expect(
      screen.getByRole("status", { name: "Loading API documentation" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Federal AI Use Case Data API",
      }),
    ).toBeVisible();

    expect(document.title).toBe(
      "API Docs • Federal AI Use Case Inventory",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/openapi.json",
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        headers: { Accept: "application/json" },
      }),
    );
    expect(screen.getAllByText("2", { selector: "h3" })).toHaveLength(2);
    expect(screen.getByText("3.1.0 · v1.0.0")).toBeVisible();
    expect(screen.getByText("Match strategic priorities to use cases")).toBeVisible();
    expect(screen.getByText("Untrusted source text")).toBeVisible();
    expect(screen.getByRole("link", { name: "Agent guide" })).toHaveAttribute(
      "href",
      "/api/agent-guide.md",
    );
    expect(screen.getByText("/use-cases")).toBeVisible();
    expect(screen.getByText("UseCase")).toBeVisible();
  });

  it("filters endpoints by method, path, group, description, and parameters", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));
    renderPage();
    await screen.findByText("/use-cases");

    fireEvent.change(screen.getByRole("searchbox", { name: "Search API endpoints" }), {
      target: { value: "semantic corpus" },
    });

    expect(screen.queryByText("/use-cases")).not.toBeInTheDocument();
    expect(screen.getByText("/semantic/manifest")).toBeVisible();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search API endpoints" }), {
      target: { value: "does-not-exist" },
    });
    expect(screen.getByText("No endpoints match")).toBeVisible();
  });

  it("copies the quick-start command with explicit feedback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));
    renderPage();

    const copyButton = await screen.findByRole("button", {
      name: "Copy quick start request",
    });
    fireEvent.click(copyButton);

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain(
      "/api/v1/use-cases?limit=10&offset=0",
    );
    expect(
      screen.getByRole("button", { name: "Copy quick start request copied" }),
    ).toHaveTextContent("Copied");
    expect(screen.getByText("Copied to clipboard.")).toBeInTheDocument();
  });

  it("reports a clipboard failure and leaves the copy action retryable", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));
    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: "Copy quick start request" }),
    );

    expect(
      await screen.findByRole("button", {
        name: "Copy quick start request failed. Try again",
      }),
    ).toHaveTextContent("Try again");
    expect(screen.getByText("Copy failed. Try again.")).toBeInTheDocument();
  });

  it("keeps a route-specific loading state until the specification resolves", async () => {
    let resolveRequest: ((value: Response) => void) | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveRequest = resolve;
          }),
      ),
    );
    renderPage();

    expect(
      screen.getByRole("status", { name: "Loading API documentation" }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Skip to API documentation" }),
    );
    expect(document.getElementById("api-docs-content")).toHaveFocus();

    await act(async () => resolveRequest?.(response()));
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Federal AI Use Case Data API",
      }),
    ).toBeVisible();
  });

  it("fails closed for an unavailable specification and retries", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({}, false))
      .mockResolvedValueOnce(response());
    vi.stubGlobal("fetch", fetchMock);
    renderPage();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent("The API documentation could not be loaded");
    expect(screen.queryByText("/use-cases")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("/use-cases")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
