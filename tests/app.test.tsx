import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { listResponse } from "./fixtures";

afterEach(() => vi.unstubAllGlobals());

it.each(["/", "/chat"])("opens the chat directly at %s", async (path) => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  render(<App path={path} />);
  expect(
    await screen.findByPlaceholderText("Ask a complete question…"),
  ).toBeVisible();
  expect(
    within(screen.getByRole("navigation")).getByRole("link", { name: "Chat" }),
  ).toHaveAttribute("aria-current", "page");
});

it("opens documents directly and identifies the current navigation item", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(listResponse()));
  render(<App path="/admin/documents" />);
  expect(await screen.findByText("HR Policy")).toBeVisible();
  expect(
    within(screen.getByRole("navigation")).getByRole("link", {
      name: "Documents",
    }),
  ).toHaveAttribute("aria-current", "page");
});

it("opens deep-linked citations and handles unknown routes", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 404 })),
  );
  const { rerender } = render(<App path="/sources/retired-id" />);
  expect(
    await screen.findByRole("heading", { name: "Source unavailable" }),
  ).toBeVisible();
  rerender(<App path="/unknown" />);
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
