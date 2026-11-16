import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SourcePage } from "../src/SourcePage";
import { safeSourceUrl } from "../src/api";

afterEach(() => vi.unstubAllGlobals());
const source = {
  chunk_id: "chunk",
  document_id: "doc",
  title: "HR Policy",
  version_id: "v1",
  page: 2,
  source_url: "https://example.com/hr",
  corpus_metadata: { version: "2026-V5" },
  content: "<script>alert(1)</script>\nOriginal policy text.",
};

it("shows the cited text, version and page, escaping HTML", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(source)));
  const { container } = render(<SourcePage id="chunk" />);
  expect(
    await screen.findByRole("heading", { name: "HR Policy" }),
  ).toBeVisible();
  expect(screen.getByText("2026-V5")).toBeVisible();
  expect(screen.getByText("2")).toBeVisible();
  expect(container.querySelector("script")).toBeNull();
  expect(screen.getByText(/<script>alert/)).toBeVisible();
  expect(screen.getByRole("link", { name: /Open original/ })).toHaveAttribute(
    "href",
    "https://example.com/hr",
  );
  expect(screen.queryByText("Loading source…")).not.toBeInTheDocument();
});

it("handles a retired source without showing a blank page", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 404 })),
  );
  render(<SourcePage id="retired" />);
  expect(
    await screen.findByRole("heading", { name: "Source unavailable" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: /Back to chat/ })).toHaveAttribute(
    "href",
    "/chat",
  );
  expect(screen.queryByText("Loading source…")).not.toBeInTheDocument();
});

it("distinguishes a server error from a retired source", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { error: { message: "Please try again later." } },
          { status: 500 },
        ),
      ),
  );
  render(<SourcePage id="chunk" />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Please try again later.",
  );
  expect(
    screen.queryByRole("heading", { name: "Source unavailable" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Loading source…")).not.toBeInTheDocument();
});

it("retries a failed source request and omits unavailable metadata", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValueOnce(new Error("Network unavailable"))
      .mockResolvedValue(
        Response.json({
          ...source,
          page: null,
          corpus_metadata: null,
          source_url: "javascript:alert(1)",
        }),
      ),
  );
  render(<SourcePage id="chunk" />);
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  expect(await screen.findByText("v1")).toBeVisible();
  expect(screen.queryByText("Page")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: /Open original/ }),
  ).not.toBeInTheDocument();
});

it.each([
  undefined,
  null,
  "",
  "not a url",
  "javascript:alert(1)",
  "data:text/html,test",
  "https://user@example.com",
  "https://:pass@example.com",
])("does not make an unsafe source URL clickable: %s", (value) => {
  expect(safeSourceUrl(value)).toBeNull();
});
it.each(["https://example.com/", "http://example.com/"])(
  "allows a public source link: %s",
  (value) => {
    expect(safeSourceUrl(value)).toBe(value);
  },
);
