import { useEffect, useRef, useState } from "react";
import { api, ApiError, isPending } from "./api";
import type { DocumentList, Filters, Operation } from "./api";
import { asError } from "./shared";

async function checkPending(
  ids: Set<string>,
  list: DocumentList,
  signal: AbortSignal,
) {
  const tracked = new Set(ids);
  for (const document of list.items) {
    if (isPending(document.status)) tracked.add(document.id);
    else tracked.delete(document.id);
  }
  const visible = new Set(list.items.map((document) => document.id));
  for (const id of tracked) {
    if (visible.has(id)) continue;
    try {
      const result = await api.document(id, signal);
      if (!isPending(result.document.status)) tracked.delete(id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) tracked.delete(id);
      else throw error;
    }
  }
  return tracked;
}

export function useDocuments(filters: Filters) {
  const [data, setData] = useState<DocumentList | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(false);
  const pending = useRef(new Set<string>());

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    setLoading(true);
    setData(null);
    setError(null);
    async function load() {
      try {
        const next = await api.documents(filters, controller.signal);
        const tracked = await checkPending(
          pending.current,
          next,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        pending.current = tracked;
        setData(next);
        if (pending.current.size) timer = setTimeout(load, 2500);
      } catch (cause) {
        if (!controller.signal.aborted) setError(asError(cause));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [filters, refresh]);

  function reload(operation?: Operation) {
    if (operation && isPending(operation.status))
      pending.current.add(operation.document_id);
    setRefresh((value) => !value);
  }
  return { data, error, loading, reload };
}
