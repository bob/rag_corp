import { useState } from "react";
import type { FormEvent } from "react";
import { api, isPending, statuses } from "./api";
import type { Document, DocumentList, Filters, Operation } from "./api";
import { asError, ErrorNotice, formatDate, formatSize } from "./shared";
import { useDocuments } from "./useDocuments";
import { UploadForm } from "./UploadForm";

const visibleStatuses = statuses.filter((status) => status !== "deleted");

function uploadMessage(operation: Operation) {
  return operation.job_id
    ? "Upload received. Indexing is queued."
    : "This file already exists. Its current status is shown in the library.";
}

function DocumentRow({
  document,
  busy,
  onReindex,
  onDelete,
}: {
  document: Document;
  busy: boolean;
  onReindex: () => void;
  onDelete: () => void;
}) {
  const unavailable = busy || isPending(document.status);
  return (
    <tr>
      <td>
        <strong>{document.title}</strong>
        <small>{document.original_filename}</small>
      </td>
      <td>{formatSize(document.size_bytes)}</td>
      <td>{formatDate(document.uploaded_at)}</td>
      <td>{formatDate(document.indexed_at)}</td>
      <td>
        <span className={`status ${document.status}`}>
          {document.status[0].toUpperCase() + document.status.slice(1)}
        </span>
      </td>
      <td>{document.chunk_count}</td>
      <td className="last-error">{document.last_error || "—"}</td>
      <td>
        <div className="row-actions">
          {document.status !== "deleting" && (
            <a
              href={`/api/admin/documents/${encodeURIComponent(document.id)}/download`}
              download
            >
              Download
            </a>
          )}
          <button
            disabled={unavailable}
            onClick={onReindex}
            aria-label={`Reindex ${document.title}`}
          >
            Reindex
          </button>
          <button
            disabled={unavailable}
            className="danger-link"
            onClick={onDelete}
            aria-label={`Delete ${document.title}`}
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  );
}

function DeleteConfirmation({
  document,
  busy,
  onCancel,
  onConfirm,
}: {
  document: Document;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <section
      className="notice confirmation"
      role="dialog"
      aria-modal="false"
      aria-labelledby="delete-title"
    >
      <h2 id="delete-title">Delete “{document.title}”?</h2>
      <p>
        The document will be removed from search and its original file deleted.
      </p>
      <div className="actions">
        <button
          autoFocus
          className="danger"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Deleting…" : "Delete document"}
        </button>
        <button disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}

function DocumentResults({
  data,
  page,
  busy,
  onPage,
  onReindex,
  onDelete,
}: {
  data: DocumentList;
  page: number;
  busy: boolean;
  onPage: (page: number) => void;
  onReindex: (document: Document) => void;
  onDelete: (document: Document) => void;
}) {
  return (
    <>
      <div
        className="table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Documents table"
      >
        <table>
          <thead>
            <tr>
              {[
                "Document",
                "Size",
                "Uploaded",
                "Indexed",
                "Status",
                "Chunks",
                "Last error",
                "Actions",
              ].map((title) => (
                <th key={title} scope="col">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map((document) => (
              <DocumentRow
                key={document.id}
                document={document}
                busy={busy}
                onReindex={() => onReindex(document)}
                onDelete={() => onDelete(document)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {!data.items.length && <p className="empty">No documents found.</p>}
      <div className="pagination">
        <span>
          {data.total} documents · Page {page} of{" "}
          {Math.max(1, Math.ceil(data.total / data.limit))}
        </span>
        <div className="actions">
          <button disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </button>
          <button
            disabled={page * data.limit >= data.total}
            onClick={() => onPage(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
}

export function DocumentsPage() {
  const [filters, setFilters] = useState<Filters>({
    page: 1,
    q: "",
    status: "",
    sort: "uploaded_at:desc",
  });
  const [search, setSearch] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleting, setDeleting] = useState<Document | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<Error | null>(null);
  const [notice, setNotice] = useState("");
  const { data, error, loading, reload } = useDocuments(filters);

  function updateFilters(values: Partial<Filters>) {
    setFilters((current) => ({ ...current, ...values, page: 1 }));
  }
  function searchDocuments(event: FormEvent) {
    event.preventDefault();
    updateFilters({ q: search.trim() });
  }
  function uploaded(operation: Operation) {
    setUploadOpen(false);
    setNotice(uploadMessage(operation));
    setSearch("");
    updateFilters({ q: "", status: "" });
    reload(operation);
  }
  async function perform(action: () => Promise<Operation>, message: string) {
    setBusy(true);
    setActionError(null);
    setNotice("");
    try {
      const operation = await action();
      setNotice(message);
      setDeleting(null);
      reload(operation);
    } catch (cause) {
      setActionError(asError(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="documents-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Knowledge library</p>
          <h1>Documents</h1>
          <p className="muted">
            Manage the sources available to your assistant.
          </p>
        </div>
        <button
          className="primary"
          onClick={() => setUploadOpen(true)}
          disabled={uploadOpen}
        >
          Upload document
        </button>
      </div>
      {uploadOpen && (
        <UploadForm
          onUploaded={uploaded}
          onCancel={() => setUploadOpen(false)}
        />
      )}
      {notice && (
        <p className="notice success" role="status">
          {notice}
        </p>
      )}
      {actionError && <ErrorNotice error={actionError} />}
      {deleting && (
        <DeleteConfirmation
          document={deleting}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() =>
            void perform(
              () => api.remove(deleting.id),
              "Deletion requested. The document is being removed.",
            )
          }
        />
      )}
      <section className="panel" aria-label="Document library">
        <div className="filters">
          <form role="search" onSubmit={searchDocuments}>
            <label className="sr-only" htmlFor="search">
              Search documents
            </label>
            <input
              id="search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name…"
              maxLength={200}
            />
            <button type="submit">Search</button>
          </form>
          <label>
            Status
            <select
              value={filters.status}
              onChange={(event) =>
                updateFilters({ status: event.target.value })
              }
            >
              <option value="">All statuses</option>
              {visibleStatuses.map((status) => (
                <option key={status} value={status}>
                  {status[0].toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sort by
            <select
              value={filters.sort}
              onChange={(event) => updateFilters({ sort: event.target.value })}
            >
              <option value="uploaded_at:desc">Newest first</option>
              <option value="uploaded_at:asc">Oldest first</option>
              <option value="title:asc">Name A–Z</option>
              <option value="title:desc">Name Z–A</option>
            </select>
          </label>
        </div>
        {error && <ErrorNotice error={error} retry={() => reload()} />}
        {loading && (
          <p className="empty" role="status">
            Loading documents…
          </p>
        )}
        {data && (
          <DocumentResults
            data={data}
            page={filters.page}
            busy={busy}
            onPage={(page) => setFilters((current) => ({ ...current, page }))}
            onReindex={(document) =>
              void perform(
                () => api.reindex(document.id),
                "Reindexing requested. The published version remains available.",
              )
            }
            onDelete={(document) => {
              setActionError(null);
              setDeleting(document);
            }}
          />
        )}
      </section>
      <p className="footnote">
        Dates use your local time zone. Pending jobs update automatically.
      </p>
    </main>
  );
}
