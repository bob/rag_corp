import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useDocuments } from "../src/useDocuments";
import { listResponse, readyDocument } from "./fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const filters = { page: 1, q: "", status: "" };
const tick = (ms = 0) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

it("polls pending jobs at 2.5 seconds and stops once ready", async () => {
  vi.useFakeTimers();
  const fetcher = vi
    .fn()
    .mockImplementationOnce(() =>
      Promise.resolve(
        listResponse([{ ...readyDocument, status: "processing" }]),
      ),
    )
    .mockImplementation(() => Promise.resolve(listResponse()));
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() => useDocuments(filters));
  await tick();
  expect(result.current.data?.items[0].status).toBe("processing");
  await tick(2499);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await tick(1);
  expect(result.current.data?.items[0].status).toBe("ready");
  await tick(7500);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("tracks an operation outside the current filters and stops when it disappears", async () => {
  vi.useFakeTimers();
  let removed = false;
  const fetcher = vi
    .fn()
    .mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith("/doc-2")
          ? removed
            ? new Response("", { status: 404 })
            : Response.json({
                document: { ...readyDocument, id: "doc-2", status: "deleting" },
              })
          : listResponse(),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() => useDocuments(filters));
  await tick();
  act(() =>
    result.current.reload({ document_id: "doc-2", status: "deleting" }),
  );
  await tick();
  expect(
    fetcher.mock.calls.some(([url]) => url === "/api/admin/documents/doc-2"),
  ).toBe(true);
  removed = true;
  await tick(2500);
  const calls = fetcher.mock.calls.length;
  await tick(5000);
  expect(fetcher).toHaveBeenCalledTimes(calls);
});

it("cancels in-flight requests when leaving the page", async () => {
  const fetcher = vi.fn().mockImplementation(() => new Promise(() => {}));
  vi.stubGlobal("fetch", fetcher);
  const { unmount } = renderHook(() => useDocuments(filters));
  const signal = fetcher.mock.calls[0][1].signal;
  expect(signal.aborted).toBe(false);
  unmount();
  expect(signal.aborted).toBe(true);
});

it.each([false, true])(
  "ignores a stale response after changing filters (failure=%s)",
  async (fail) => {
    let resolveOld!: (value: Response) => void;
    let rejectOld!: (reason: Error) => void;
    const oldRequest = new Promise<Response>((resolve, reject) => {
      resolveOld = resolve;
      rejectOld = reject;
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockReturnValueOnce(oldRequest)
        .mockImplementation(() =>
          Promise.resolve(
            listResponse([{ ...readyDocument, title: "New result" }]),
          ),
        ),
    );
    const { result, rerender } = renderHook(
      (current) => useDocuments(current),
      { initialProps: filters },
    );
    rerender({ ...filters, q: "New" });
    await waitFor(() =>
      expect(result.current.data?.items[0].title).toBe("New result"),
    );
    await act(async () => {
      if (fail) rejectOld(new Error("Old failure"));
      else resolveOld(listResponse());
    });
    expect(result.current.data?.items[0].title).toBe("New result");
    expect(result.current.error).toBeNull();
  },
);

it.each([false, true])(
  "stops tracking an off-page job after readiness or an API error (failure=%s)",
  async (fail) => {
    vi.useFakeTimers();
    const fetcher = vi
      .fn()
      .mockImplementation((url: string) =>
        Promise.resolve(
          url.endsWith("/doc-2")
            ? fail
              ? Response.json(
                  { error: { message: "Unavailable" } },
                  { status: 500 },
                )
              : Response.json({ document: { ...readyDocument, id: "doc-2" } })
            : listResponse(),
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(() => useDocuments(filters));
    await tick();
    act(() =>
      result.current.reload({ document_id: "doc-2", status: "processing" }),
    );
    expect(result.current.loading).toBe(true);
    await tick();
    expect(Boolean(result.current.error)).toBe(fail);
    const calls = fetcher.mock.calls.length;
    await tick(5000);
    expect(fetcher).toHaveBeenCalledTimes(calls);
  },
);
