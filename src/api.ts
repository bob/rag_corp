import { z } from "zod";

export const statuses = [
  "queued",
  "processing",
  "ready",
  "error",
  "deleting",
  "deleted",
] as const;
const statusSchema = z.enum(statuses);
const documentSchema = z.object({
  id: z.string(),
  title: z.string(),
  original_filename: z.string(),
  mime_type: z.string(),
  size_bytes: z.number().nonnegative(),
  uploaded_at: z.string(),
  indexed_at: z.string().nullable(),
  status: statusSchema,
  active_version_id: z.string().nullable(),
  chunk_count: z.number().nonnegative(),
  last_error: z.string().nullable(),
  updated_at: z.string(),
});
const listSchema = z.object({
  items: z.array(documentSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
});
const operationSchema = z.object({
  document_id: z.string(),
  status: statusSchema,
  job_id: z.string().nullish(),
});
const sourceSchema = z.object({
  chunk_id: z.string(),
  document_id: z.string(),
  title: z.string(),
  content: z.string(),
  version_id: z.string(),
  page: z.union([z.number(), z.string()]).nullish(),
  source_url: z.string().nullish(),
  corpus_metadata: z.object({ version: z.string().optional() }).nullish(),
});
export type Document = z.infer<typeof documentSchema>;
export type DocumentList = z.infer<typeof listSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Operation = z.infer<typeof operationSchema>;
export type Filters = {
  page: number;
  q: string;
  status: string;
  sort?: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
    public requestId?: string,
  ) {
    super(message);
  }
}

async function errorFrom(response: Response) {
  const fallback = new ApiError(
    `Request failed (${response.status}). Please try again.`,
    response.status,
  );
  const body: unknown = await response.json().catch(() => null);
  const parsed = z
    .object({
      error: z.object({ message: z.string() }),
      request_id: z.string().optional(),
    })
    .safeParse(body);
  return parsed.success
    ? new ApiError(
        parsed.data.error.message,
        response.status,
        parsed.data.request_id,
      )
    : fallback;
}

async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("X-Requested-With", "RAG-Frontend");
  const timeout = AbortSignal.timeout(60_000);
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeout])
    : timeout;
  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    signal,
    credentials: "same-origin",
  });
  if (!response.ok) throw await errorFrom(response);
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success)
    throw new ApiError(
      "Unexpected response from the server. Please try again.",
    );
  return parsed.data;
}

export function listQuery(filters: Filters) {
  const query = new URLSearchParams({
    page: String(filters.page),
    limit: "20",
  });
  if (filters.q) query.set("q", filters.q);
  if (filters.status) query.set("status", filters.status);
  if (filters.sort) {
    const [sort, order] = filters.sort.split(":");
    query.set("sort", sort);
    query.set("order", order);
  }
  return query;
}

export const api = {
  documents: (filters: Filters, signal?: AbortSignal) =>
    request(`/admin/documents?${listQuery(filters)}`, listSchema, { signal }),
  document: (id: string, signal?: AbortSignal) =>
    request(
      `/admin/documents/${encodeURIComponent(id)}`,
      z.object({ document: documentSchema }),
      { signal },
    ),
  source: (id: string, signal?: AbortSignal) =>
    request(`/sources/${encodeURIComponent(id)}`, sourceSchema, { signal }),
  reindex: (id: string) =>
    request(
      `/admin/documents/${encodeURIComponent(id)}/reindex`,
      operationSchema,
      { method: "POST" },
    ),
  remove: (id: string) =>
    request(`/admin/documents/${encodeURIComponent(id)}`, operationSchema, {
      method: "DELETE",
    }),
  upload: (file: File, title: string, sourceUrl: string) => {
    const body = new FormData();
    body.set("file", file);
    body.set("title", title.trim() || file.name);
    body.set("source_url", sourceUrl.trim());
    return request("/admin/documents", operationSchema, {
      method: "POST",
      body,
    });
  },
};

export function validateFile(file: Pick<File, "name" | "size">) {
  if (file.size === 0) return "The file is empty.";
  if (file.size > 10 * 1024 * 1024) return "Maximum file size is 10 MiB.";
  if (!/\.(pdf|txt|md)$/i.test(file.name))
    return "Choose a PDF, TXT or Markdown file.";
  return null;
}

export function isPending(status: Document["status"]) {
  return ["queued", "processing", "deleting"].includes(status);
}

export function safeSourceUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
