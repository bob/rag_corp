export const readyDocument = {
  id: "doc-1",
  title: "HR Policy",
  original_filename: "policy.pdf",
  mime_type: "application/pdf",
  size_bytes: 1024,
  uploaded_at: "2026-11-01T12:00:00Z",
  indexed_at: "2026-11-01T12:01:00Z",
  updated_at: "2026-11-01T12:01:00Z",
  status: "ready",
  active_version_id: "version-1",
  chunk_count: 12,
  last_error: null,
};
export function listResponse(
  items = [readyDocument],
  total = items.length,
  page = 1,
) {
  return Response.json({ items, total, page, limit: 20 });
}
