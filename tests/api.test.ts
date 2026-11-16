import { afterEach, expect, it, vi } from "vitest";
import { api, ApiError, validateFile } from "../src/api";

afterEach(() => vi.unstubAllGlobals());

it("sends list filters to the existing endpoint without secrets", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      Response.json({ items: [], total: 0, page: 2, limit: 20 }),
    );
  vi.stubGlobal("fetch", fetcher);
  expect(
    await api.documents({ page: 2, q: "HR & IT", status: "ready" }),
  ).toEqual({ items: [], total: 0, page: 2, limit: 20 });
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toBe(
    "/api/admin/documents?page=2&limit=20&q=HR+%26+IT&status=ready",
  );
  expect(options.headers.get("X-RAG-Local-Key")).toBeNull();
});

it("rejects malformed successful responses at the API boundary", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ items: null })),
  );
  await expect(api.documents({ page: 1, q: "", status: "" })).rejects.toThrow(
    "Unexpected response",
  );
});

it("keeps authentication failures identifiable", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("Unauthorized", { status: 401 })),
  );
  await expect(
    api.documents({ page: 1, q: "", status: "" }),
  ).rejects.toMatchObject({ status: 401 });
});

it("reports safe API errors and request IDs", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { error: { message: "Document is busy." }, request_id: "42" },
          { status: 409 },
        ),
      ),
  );
  await expect(api.reindex("doc")).rejects.toEqual(
    new ApiError("Document is busy.", 409, "42"),
  );
});

it("uploads one original with metadata and lets the browser set the multipart boundary", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        { document_id: "doc", status: "queued", job_id: "job" },
        { status: 202 },
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  const file = new File(["text"], "policy.md", { type: "text/markdown" });
  await api.upload(file, "Policy", "https://example.com/policy");
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toBe("/api/admin/documents");
  expect(options.method).toBe("POST");
  expect(options.body.get("file")).toBe(file);
  expect(options.body.get("title")).toBe("Policy");
  expect(options.body.get("source_url")).toBe("https://example.com/policy");
  expect(options.headers.has("Content-Type")).toBe(false);
  expect(options.headers.get("X-Requested-With")).toBe("RAG-Frontend");
});

it("rejects empty, unsupported and oversized files before uploading", () => {
  expect(validateFile(new File([], "a.pdf"))).toMatch(/empty/);
  expect(validateFile(new File(["a"], "a.exe"))).toMatch(/PDF/);
  expect(validateFile({ name: "a.pdf", size: 10485761 })).toMatch(/10 MiB/);
  expect(validateFile({ name: "a.PDF", size: 10485760 })).toBeNull();
});
