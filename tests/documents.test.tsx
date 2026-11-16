import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DocumentsPage } from "../src/DocumentsPage";
import { readyDocument, listResponse } from "./fixtures";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("loads registry rows and submits search and status filters", async () => {
  const fetcher = vi
    .fn()
    .mockImplementation(() => Promise.resolve(listResponse()));
  vi.stubGlobal("fetch", fetcher);
  render(<DocumentsPage />);
  expect(await screen.findByText("HR Policy")).toBeVisible();
  expect(within(screen.getByRole("table")).getByText("Ready")).toBeVisible();
  expect(screen.getByText("12")).toBeVisible();
  expect(screen.getByRole("option", { name: "Ready" })).toHaveValue("ready");
  fireEvent.change(screen.getByLabelText("Search documents"), {
    target: { value: "benefits" },
  });
  fireEvent.submit(screen.getByRole("search"));
  await waitFor(() =>
    expect(fetcher.mock.lastCall?.[0]).toContain("q=benefits"),
  );
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "error" },
  });
  await waitFor(() =>
    expect(fetcher.mock.lastCall?.[0]).toContain("status=error"),
  );
});

it("requires confirmation with the document title before deleting", async () => {
  const fetcher = vi
    .fn()
    .mockImplementation((_url, options) =>
      Promise.resolve(
        options.method === "DELETE"
          ? Response.json({
              document_id: "doc-1",
              status: "deleting",
              job_id: "job",
            })
          : listResponse(),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  render(<DocumentsPage />);
  await screen.findByText("HR Policy");
  fireEvent.click(screen.getByRole("button", { name: "Delete HR Policy" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/HR Policy/)).toBeVisible();
  expect(
    fetcher.mock.calls.some(([, options]) => options.method === "DELETE"),
  ).toBe(false);
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Delete document" }),
  );
  await waitFor(() =>
    expect(
      fetcher.mock.calls.some(
        ([url, options]) =>
          url === "/api/admin/documents/doc-1" && options.method === "DELETE",
      ),
    ).toBe(true),
  );
});

it("shows sign-in when the session expires and does not show an empty library", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 401 })),
  );
  render(<DocumentsPage />);
  expect(
    await screen.findByRole("link", { name: "Sign in again" }),
  ).toHaveAttribute("href", "/oauth2/start?rd=%2Fadmin%2Fdocuments");
  expect(screen.queryByText("No documents found.")).not.toBeInTheDocument();
});

it("offers retry after a network failure", async () => {
  const fetcher = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValue(listResponse());
  vi.stubGlobal("fetch", fetcher);
  render(<DocumentsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  expect(await screen.findByText("HR Policy")).toBeVisible();
});

it("paginates and resets to the first page when sorting changes", async () => {
  const fetcher = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(listResponse([readyDocument], 21)),
    );
  vi.stubGlobal("fetch", fetcher);
  render(<DocumentsPage />);
  await screen.findByText("HR Policy");
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 2 of 2", { exact: false });
  expect(fetcher.mock.lastCall?.[0]).toContain("page=2");
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  await screen.findByText("Page 1 of 2", { exact: false });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 2 of 2", { exact: false });
  fireEvent.change(screen.getByLabelText("Sort by"), {
    target: { value: "title:asc" },
  });
  await waitFor(() =>
    expect(fetcher.mock.lastCall?.[0]).toContain(
      "page=1&limit=20&sort=title&order=asc",
    ),
  );
});

it("keeps a document after cancelling deletion and reports action conflicts", async () => {
  const fetcher = vi
    .fn()
    .mockImplementation((_url, options) =>
      Promise.resolve(
        options.method === "POST"
          ? Response.json(
              { error: { message: "Document is busy." } },
              { status: 409 },
            )
          : listResponse(),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  render(<DocumentsPage />);
  await screen.findByText("HR Policy");
  fireEvent.click(screen.getByRole("button", { name: "Delete HR Policy" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute(
    "href",
    "/api/admin/documents/doc-1/download",
  );
  fireEvent.click(screen.getByRole("button", { name: "Reindex HR Policy" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Document is busy.",
  );
  expect(screen.getByText("HR Policy")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Reindex HR Policy" }),
  ).toBeEnabled();
});

it("shows an empty library and never offers a second page for exactly 20 documents", async () => {
  const fetcher = vi
    .fn()
    .mockImplementationOnce(() => Promise.resolve(listResponse([], 0)))
    .mockImplementation(() =>
      Promise.resolve(listResponse([readyDocument], 20)),
    );
  vi.stubGlobal("fetch", fetcher);
  render(<DocumentsPage />);
  expect(await screen.findByText("No documents found.")).toBeVisible();
  expect(screen.getByText("Page 1 of 1", { exact: false })).toBeVisible();
  fireEvent.submit(screen.getByRole("search"));
  await screen.findByText("HR Policy");
  expect(screen.queryByText("No documents found.")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});

it("disables conflicting actions while a document is being deleted", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(
          listResponse([{ ...readyDocument, status: "deleting" }]),
        ),
      ),
  );
  render(<DocumentsPage />);
  await screen.findByText("HR Policy");
  expect(
    screen.getByRole("button", { name: "Reindex HR Policy" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Delete HR Policy" }),
  ).toBeDisabled();
  expect(
    screen.queryByRole("link", { name: "Download" }),
  ).not.toBeInTheDocument();
});
