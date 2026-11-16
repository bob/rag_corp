import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DocumentsPage } from "../src/DocumentsPage";
import { listResponse } from "./fixtures";

afterEach(() => vi.unstubAllGlobals());

async function openUpload() {
  render(<DocumentsPage />);
  await screen.findByText("HR Policy");
  fireEvent.click(screen.getByRole("button", { name: "Upload document" }));
  const input = screen.getByLabelText("File");
  fireEvent.change(input, {
    target: {
      files: [
        new File(["policy text"], "policy.md", { type: "text/markdown" }),
      ],
    },
  });
  // jsdom FormData doesn't include fireEvent's synthetic FileList; use the real form boundary.
  return input.closest("form")!;
}

it("preserves the form after an API error so the upload can be retried", async () => {
  const fetcher = vi
    .fn()
    .mockImplementation((_url, options) =>
      Promise.resolve(
        options.method === "POST"
          ? Response.json(
              { error: { message: "Upload temporarily unavailable." } },
              { status: 503 },
            )
          : listResponse(),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  const form = await openUpload();
  fireEvent.change(screen.getByLabelText(/Title/), {
    target: { value: "Policy title" },
  });
  const native = globalThis.FormData;
  vi.stubGlobal(
    "FormData",
    class extends native {
      constructor(element?: HTMLFormElement) {
        super(element);
        if (element) this.set("file", new File(["text"], "policy.md"));
      }
    },
  );
  fireEvent.submit(form);
  expect(
    await screen.findByText("Upload temporarily unavailable."),
  ).toBeVisible();
  expect(screen.getByLabelText(/Title/)).toHaveValue("Policy title");
  expect(screen.getByRole("button", { name: "Upload" })).toBeEnabled();
});

it("reports duplicate uploads without claiming to create a second document", async () => {
  const fetcher = vi
    .fn()
    .mockImplementation((_url, options) =>
      Promise.resolve(
        options.method === "POST"
          ? Response.json({ document_id: "doc-1", status: "ready" })
          : listResponse(),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  const form = await openUpload();
  const native = globalThis.FormData;
  vi.stubGlobal(
    "FormData",
    class extends native {
      constructor(element?: HTMLFormElement) {
        super(element);
        if (element) this.set("file", new File(["text"], "policy.md"));
      }
    },
  );
  fireEvent.submit(form);
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      "This file already exists",
    ),
  );
  expect(screen.queryByLabelText("File")).not.toBeInTheDocument();
});

it("prevents submitting again while an upload is in flight", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockImplementation((_url, options) =>
        options.method === "POST"
          ? new Promise(() => {})
          : Promise.resolve(listResponse()),
      ),
  );
  const form = await openUpload();
  const native = globalThis.FormData;
  vi.stubGlobal(
    "FormData",
    class extends native {
      constructor(element?: HTMLFormElement) {
        super(element);
        if (element) this.set("file", new File(["text"], "policy.md"));
      }
    },
  );
  fireEvent.submit(form);
  expect(
    await screen.findByRole("button", { name: "Uploading…" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
});
